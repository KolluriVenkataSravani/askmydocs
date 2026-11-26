from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.models import Message
from app.routes.chats import order_messages


def test_user_question_precedes_assistant_reply_when_timestamps_match():
    chat_id = uuid4()
    earlier = datetime(2026, 1, 1, tzinfo=timezone.utc)
    tied = earlier + timedelta(seconds=1)
    messages = [
        Message(id=uuid4(), chat_id=chat_id, role="assistant", content="reply", created_at=tied),
        Message(id=uuid4(), chat_id=chat_id, role="user", content="follow-up", created_at=tied),
        Message(id=uuid4(), chat_id=chat_id, role="assistant", content="earlier reply", created_at=earlier),
    ]

    ordered = order_messages(messages)

    assert [message.content for message in ordered] == ["earlier reply", "follow-up", "reply"]
