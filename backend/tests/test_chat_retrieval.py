import asyncio
from threading import get_ident
from uuid import uuid4

from app.routes import chats
from app.services.retrieval import RetrievalScope


def test_chat_retrieval_runs_outside_event_loop_thread(monkeypatch):
    event_loop_thread = get_ident()
    retrieval_thread = None

    class FakeRetrievalService:
        def retrieve(self, **kwargs):
            nonlocal retrieval_thread
            retrieval_thread = get_ident()
            return []

    monkeypatch.setattr(chats, "RetrievalService", FakeRetrievalService)

    asyncio.run(
        chats.retrieve_hits(
            "question",
            uuid4(),
            RetrievalScope.global_scope,
            None,
        )
    )

    assert retrieval_thread != event_loop_thread
