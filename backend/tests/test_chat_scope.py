from uuid import uuid4

from app.models import ChatScope
from app.schemas import ChatCreate
from pydantic import ValidationError


def test_global_chat_requires_null_scope():
    payload = ChatCreate(title="Global", scope_type=ChatScope.global_scope)
    assert payload.scope_id is None


def test_document_and_space_chat_require_scope_id():
    for scope in (ChatScope.document, ChatScope.knowledge_space):
        try:
            ChatCreate(title="Scoped", scope_type=scope)
            assert False
        except ValidationError:
            pass
