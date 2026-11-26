import asyncio
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.dependencies import get_current_user
from app.exceptions import not_found
from app.models import Document, DocumentStatus, KnowledgeSpace, User
from app.routes.knowledge_spaces import get_owned_space
from app.schemas import DocumentResponse
from app.services.pdf_ingestion import (
    PDFValidationError,
    chunk_pages,
    extract_pdf,
    safe_storage_path,
    sha256,
    validate_pdf,
)
from app.services.vector_store import (
    add_document_chunks,
    delete_document_chunks,
    embed_texts,
)

router = APIRouter(tags=["documents"])


async def get_owned_document(db: AsyncSession, user: User, document_id: UUID) -> Document:
    result = await db.execute(
        select(Document).where(Document.id == document_id, Document.user_id == user.id)
    )
    document = result.scalar_one_or_none()
    if document is None:
        raise not_found("Document")
    return document


@router.post("/api/v1/knowledge-spaces/{space_id}/documents", response_model=DocumentResponse)
async def upload_document(
    space_id: UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    await get_owned_space(db, user, space_id)
    settings = get_settings()

    content = await file.read()
    try:
        validate_pdf(content, file.filename or "", settings.max_pdf_size_mb * 1024 * 1024)
    except PDFValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    content_hash = sha256(content)
    duplicate = await db.execute(
        select(Document).where(
            Document.user_id == user.id,
            Document.knowledge_space_id == space_id,
            Document.content_hash == content_hash,
        )
    )
    if duplicate.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This PDF has already been uploaded")

    document_id = uuid4()
    storage_path = safe_storage_path(Path(settings.pdf_storage_dir), document_id, file.filename or "document.pdf")
    storage_path.write_bytes(content)

    document = Document(
        id=document_id,
        user_id=user.id,
        knowledge_space_id=space_id,
        name=file.filename or "document.pdf",
        storage_path=str(storage_path),
        content_hash=content_hash,
        mime_type="application/pdf",
        size_bytes=len(content),
        status=DocumentStatus.processing,
    )
    db.add(document)
    await db.commit()
    await db.refresh(document)

    try:
        pages, page_count = await asyncio.to_thread(extract_pdf, content)
        document.page_count = page_count
        if not pages or not any(page.text for page in pages):
            document.status = DocumentStatus.scanned
            document.error_message = "No extractable text was found. OCR is required before this scanned PDF can be indexed."
            await db.commit()
            await db.refresh(document)
            return document

        chunks = await asyncio.to_thread(chunk_pages, pages, content_hash, document_id)
        embeddings = await asyncio.to_thread(embed_texts, [chunk.text for chunk in chunks])
        await asyncio.to_thread(
            add_document_chunks,
            chunks,
            embeddings,
            user.id,
            space_id,
            document_id,
            document.name,
        )
        document.status = DocumentStatus.ready
        document.error_message = None
    except Exception as exc:
        document.status = DocumentStatus.failed
        document.error_message = str(exc)
        await db.commit()
        await db.refresh(document)
        return document

    await db.commit()
    await db.refresh(document)
    return document


@router.get("/api/v1/knowledge-spaces/{space_id}/documents", response_model=list[DocumentResponse])
async def list_documents(
    space_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    await get_owned_space(db, user, space_id)
    result = await db.execute(
        select(Document).where(
            Document.user_id == user.id,
            Document.knowledge_space_id == space_id,
        ).order_by(Document.created_at.desc())
    )
    return result.scalars().all()


@router.get("/api/v1/documents/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await get_owned_document(db, user, document_id)


@router.delete("/api/v1/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    document = await get_owned_document(db, user, document_id)
    await asyncio.to_thread(delete_document_chunks, document_id)
    await db.delete(document)
    await db.commit()
    try:
        Path(document.storage_path).unlink(missing_ok=True)
    except OSError:
        pass
