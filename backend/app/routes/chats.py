import asyncio
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.dependencies import get_current_user
from app.exceptions import not_found
from app.models import Chat, ChatScope, Document, KnowledgeSpace, Message, User
from app.schemas import ChatCreate, ChatResponse, MessageCreate, MessageResponse
from app.services.rag import DeepSeekService
from app.services.retrieval import RetrievalScope, RetrievalService

router = APIRouter(prefix="/api/v1/chats", tags=["chats"])


def order_messages(messages: list[Message]) -> list[Message]:
    return sorted(
        messages,
        key=lambda message: (
            message.created_at,
            0 if message.role == "user" else 1,
            str(message.id),
        ),
    )


def _retrieve_hits(
    query: str,
    user_id: UUID,
    scope_type: RetrievalScope,
    scope_id: UUID | None,
) -> list[dict]:
    return RetrievalService().retrieve(
        query=query,
        user_id=user_id,
        scope_type=scope_type,
        scope_id=scope_id,
    )


async def retrieve_hits(
    query: str,
    user_id: UUID,
    scope_type: RetrievalScope,
    scope_id: UUID | None,
) -> list[dict]:
    return await asyncio.to_thread(_retrieve_hits, query, user_id, scope_type, scope_id)


async def get_owned_chat(db: AsyncSession, user: User, chat_id: UUID) -> Chat:
    result = await db.execute(
        select(Chat)
        .options(selectinload(Chat.messages))
        .where(Chat.id == chat_id, Chat.user_id == user.id)
    )
    chat = result.scalar_one_or_none()
    if chat is None:
        raise not_found("Chat")
    return chat


async def validate_chat_scope(db: AsyncSession, user: User, payload: ChatCreate) -> UUID | None:
    if payload.scope_type == ChatScope.global_scope:
        if payload.scope_id is not None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Global chats must not have scope_id")
        return None

    if payload.scope_id is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="scope_id is required")

    if payload.scope_type == ChatScope.document:
        result = await db.execute(
            select(Document).where(Document.id == payload.scope_id, Document.user_id == user.id)
        )
    else:
        result = await db.execute(
            select(KnowledgeSpace).where(KnowledgeSpace.id == payload.scope_id, KnowledgeSpace.user_id == user.id)
        )
    if result.scalar_one_or_none() is None:
        raise not_found("Retrieval scope")
    return payload.scope_id


@router.post("", response_model=ChatResponse, status_code=status.HTTP_201_CREATED)
async def create_chat(
    payload: ChatCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    scope_id = await validate_chat_scope(db, user, payload)
    chat = Chat(
        user_id=user.id,
        title=payload.title.strip(),
        scope_type=payload.scope_type,
        scope_id=scope_id,
    )
    db.add(chat)
    await db.commit()
    await db.refresh(chat)
    return chat


@router.get("", response_model=list[ChatResponse])
async def list_chats(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Chat).where(Chat.user_id == user.id).order_by(Chat.updated_at.desc())
    )
    return result.scalars().all()


@router.get("/{chat_id}", response_model=ChatResponse)
async def get_chat(
    chat_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await get_owned_chat(db, user, chat_id)


@router.get("/{chat_id}/messages", response_model=list[MessageResponse])
async def get_messages(
    chat_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    chat = await get_owned_chat(db, user, chat_id)
    return order_messages(chat.messages)


@router.post("/{chat_id}/messages", response_model=MessageResponse)
async def send_message(
    chat_id: UUID,
    payload: MessageCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    chat = await get_owned_chat(db, user, chat_id)
    question = payload.content.strip()

    user_message = Message(chat_id=chat.id, role="user", content=question)
    db.add(user_message)
    await db.flush()

    if chat.scope_type == ChatScope.document:
        scope_type = RetrievalScope.document
    elif chat.scope_type == ChatScope.knowledge_space:
        scope_type = RetrievalScope.knowledge_space
    else:
        scope_type = RetrievalScope.global_scope

    hits = await retrieve_hits(
        question,
        user.id,
        scope_type,
        chat.scope_id,
    )

    space_ids = {hit["knowledge_space_id"] for hit in hits}
    if space_ids:
        result = await db.execute(
            select(KnowledgeSpace).where(
                KnowledgeSpace.id.in_(space_ids),
                KnowledgeSpace.user_id == user.id,
            )
        )
        space_names = {str(space.id): space.name for space in result.scalars().all()}
        for hit in hits:
            hit["knowledge_space_name"] = space_names.get(hit["knowledge_space_id"], "Unknown")

    history = [
        {"role": message.role, "content": message.content}
        for message in order_messages(chat.messages)
        if message.id != user_message.id
    ]
    history.append({"role": "user", "content": question})

    try:
        rag_result = await DeepSeekService().answer(question, history[:-1], hits)
    except RuntimeError as exc:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    assistant_message = Message(
        chat_id=chat.id,
        role="assistant",
        content=rag_result["answer"],
        citations={"sources": rag_result["citations"], "retrieval_count": rag_result["retrieval_count"]},
        latency_ms=rag_result["latency_ms"],
    )
    db.add(assistant_message)
    await db.commit()
    await db.refresh(assistant_message)
    return assistant_message
