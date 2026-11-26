from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models import ChatScope, DocumentStatus


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class KnowledgeSpaceCreate(APIModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)


class KnowledgeSpaceUpdate(APIModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)


class KnowledgeSpaceResponse(APIModel):
    id: UUID
    name: str
    description: str | None
    created_at: datetime
    updated_at: datetime


class DocumentResponse(APIModel):
    id: UUID
    knowledge_space_id: UUID
    name: str
    content_hash: str
    mime_type: str
    size_bytes: int
    status: DocumentStatus
    page_count: int | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime


class ChatCreate(APIModel):
    title: str = Field(min_length=1, max_length=200)
    scope_type: ChatScope
    scope_id: UUID | None = None

    @model_validator(mode="after")
    def validate_scope(self):
        if self.scope_type == ChatScope.global_scope and self.scope_id is not None:
            raise ValueError("Global chats must not have scope_id")
        if self.scope_type != ChatScope.global_scope and self.scope_id is None:
            raise ValueError("scope_id is required")
        return self


class ChatResponse(APIModel):
    id: UUID
    title: str
    scope_type: ChatScope
    scope_id: UUID | None
    created_at: datetime
    updated_at: datetime


class MessageResponse(APIModel):
    id: UUID
    role: str
    content: str
    citations: dict | None = None
    latency_ms: int | None = None
    created_at: datetime


class MessageCreate(APIModel):
    content: str = Field(min_length=1, max_length=20_000)
