import hashlib
import re
import uuid
from dataclasses import dataclass
from pathlib import Path

import pymupdf


@dataclass(frozen=True)
class ExtractedPage:
    page_number: int
    text: str


@dataclass(frozen=True)
class Chunk:
    id: str
    text: str
    page_number: int
    chunk_index: int
    content_hash: str


class PDFValidationError(ValueError):
    pass


def validate_pdf(content: bytes, filename: str, max_bytes: int) -> None:
    if not filename.lower().endswith(".pdf"):
        raise PDFValidationError("Only PDF files are accepted")
    if len(content) > max_bytes:
        raise PDFValidationError(f"PDF exceeds the {max_bytes // (1024 * 1024)} MB limit")
    if not content.startswith(b"%PDF-"):
        raise PDFValidationError("File content is not a valid PDF")


def sha256(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def safe_storage_path(storage_dir: Path, document_id: uuid.UUID, filename: str) -> Path:
    storage_dir.mkdir(parents=True, exist_ok=True)
    stem = re.sub(r"[^A-Za-z0-9._-]", "_", Path(filename).name).strip("._") or "document"
    if not stem.lower().endswith(".pdf"):
        stem += ".pdf"
    return storage_dir / f"{document_id}_{stem}"


def extract_pdf(content: bytes) -> tuple[list[ExtractedPage], int]:
    try:
        with pymupdf.open(stream=content, filetype="pdf") as pdf:
            pages = [
                ExtractedPage(page_number=index + 1, text=page.get_text("text").strip())
                for index, page in enumerate(pdf)
            ]
            return pages, pdf.page_count
    except pymupdf.FileDataError as exc:
        raise PDFValidationError("PDF could not be parsed") from exc


def chunk_pages(
    pages: list[ExtractedPage],
    content_hash: str,
    document_id: uuid.UUID,
    chunk_size: int = 900,
    chunk_overlap: int = 150,
) -> list[Chunk]:
    chunks: list[Chunk] = []
    chunk_index = 0

    for page in pages:
        if not page.text:
            continue
        normalized = re.sub(r"\s+", " ", page.text).strip()
        start = 0
        while start < len(normalized):
            end = min(start + chunk_size, len(normalized))
            text = normalized[start:end].strip()
            if text:
                identity = f"{document_id}:{content_hash}:{page.page_number}:{chunk_index}"
                chunks.append(
                    Chunk(
                        id=hashlib.sha256(identity.encode("utf-8")).hexdigest(),
                        text=text,
                        page_number=page.page_number,
                        chunk_index=chunk_index,
                        content_hash=content_hash,
                    )
                )
                chunk_index += 1
            if end == len(normalized):
                break
            start = max(0, end - chunk_overlap)

    return chunks
