from functools import lru_cache
from pathlib import Path
from typing import Iterable
from uuid import UUID

from app.config import get_settings
from app.services.pdf_ingestion import Chunk


class EmbeddingProvider:
    def __init__(self, model_name: str):
        from sentence_transformers import SentenceTransformer

        self.model = SentenceTransformer(model_name)

    def embed(self, texts: list[str]) -> list[list[float]]:
        embeddings = self.model.encode(texts, normalize_embeddings=True)
        return embeddings.tolist()


@lru_cache
def get_embedding_provider() -> EmbeddingProvider:
    settings = get_settings()
    return EmbeddingProvider(settings.embedding_model)


def embed_texts(texts: list[str]) -> list[list[float]]:
    return get_embedding_provider().embed(texts)


class VectorStore:
    def __init__(self, persist_dir: str):
        import chromadb

        Path(persist_dir).mkdir(parents=True, exist_ok=True)
        self.client = chromadb.PersistentClient(path=persist_dir)
        self.collection = self.client.get_or_create_collection(
            name="askmydocs_chunks",
            metadata={"hnsw:space": "cosine"},
        )

    def add_document_chunks(
        self,
        chunks: Iterable[Chunk],
        embeddings: list[list[float]],
        user_id: UUID,
        knowledge_space_id: UUID,
        document_id: UUID,
        document_name: str,
    ) -> int:
        chunks = list(chunks)
        if not chunks:
            return 0

        self.collection.add(
            ids=[chunk.id for chunk in chunks],
            embeddings=embeddings,
            documents=[chunk.text for chunk in chunks],
            metadatas=[
                {
                    "user_id": str(user_id),
                    "knowledge_space_id": str(knowledge_space_id),
                    "document_id": str(document_id),
                    "document_name": document_name,
                    "page_number": chunk.page_number,
                    "chunk_index": chunk.chunk_index,
                    "content_hash": chunk.content_hash,
                }
                for chunk in chunks
            ],
        )
        return len(chunks)

    def delete_document(self, document_id: UUID) -> None:
        self.collection.delete(where={"document_id": str(document_id)})

    def retrieve(
        self,
        query_embedding: list[float],
        where: dict,
        limit: int = 8,
    ) -> list[dict]:
        result = self.collection.query(
            query_embeddings=[query_embedding],
            where=where,
            n_results=limit,
            include=["documents", "metadatas", "distances"],
        )
        documents = result.get("documents", [[]])[0]
        metadatas = result.get("metadatas", [[]])[0]
        distances = result.get("distances", [[]])[0]
        return [
            {
                "text": document,
                "metadata": metadata,
                "distance": distance,
            }
            for document, metadata, distance in zip(documents, metadatas, distances)
        ]


@lru_cache
def get_vector_store() -> VectorStore:
    return VectorStore(get_settings().chroma_persist_dir)


def add_document_chunks(
    chunks: Iterable[Chunk],
    embeddings: list[list[float]],
    user_id: UUID,
    knowledge_space_id: UUID,
    document_id: UUID,
    document_name: str,
) -> int:
    return get_vector_store().add_document_chunks(
        chunks,
        embeddings,
        user_id,
        knowledge_space_id,
        document_id,
        document_name,
    )


def delete_document_chunks(document_id: UUID) -> None:
    get_vector_store().delete_document(document_id)
