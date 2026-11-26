from enum import Enum
from uuid import UUID

from app.services.vector_store import get_embedding_provider, get_vector_store


class RetrievalScope(str, Enum):
    document = "document"
    knowledge_space = "knowledge_space"
    global_scope = "global"


class RetrievalService:
    def __init__(self):
        self.embeddings = get_embedding_provider()
        self.vector_store = get_vector_store()

    def build_filter(
        self,
        user_id: UUID,
        scope_type: RetrievalScope,
        scope_id: UUID | None = None,
    ) -> dict:
        base = {"user_id": str(user_id)}

        if scope_type == RetrievalScope.document:
            if scope_id is None:
                raise ValueError("Document retrieval requires scope_id")
            return {"$and": [base, {"document_id": str(scope_id)}]}

        if scope_type == RetrievalScope.knowledge_space:
            if scope_id is None:
                raise ValueError("Knowledge-space retrieval requires scope_id")
            return {"$and": [base, {"knowledge_space_id": str(scope_id)}]}

        if scope_type == RetrievalScope.global_scope:
            return base

        raise ValueError("Unsupported retrieval scope")

    def retrieve(
        self,
        query: str,
        user_id: UUID,
        scope_type: RetrievalScope,
        scope_id: UUID | None = None,
        limit: int = 8,
    ) -> list[dict]:
        query_embedding = self.embeddings.embed([query])[0]
        where = self.build_filter(user_id, scope_type, scope_id)
        hits = self.vector_store.retrieve(query_embedding, where, limit)

        return [
            {
                "text": hit["text"],
                "document_id": hit["metadata"]["document_id"],
                "document_name": hit["metadata"]["document_name"],
                "knowledge_space_id": hit["metadata"]["knowledge_space_id"],
                "page_number": hit["metadata"]["page_number"],
                "chunk_index": hit["metadata"]["chunk_index"],
                "distance": hit["distance"],
            }
            for hit in hits
        ]
