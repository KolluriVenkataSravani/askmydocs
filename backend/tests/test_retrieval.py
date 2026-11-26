from uuid import uuid4

from app.services.retrieval import RetrievalScope, RetrievalService


def retrieval_service() -> RetrievalService:
    return RetrievalService.__new__(RetrievalService)


def test_document_filter_always_includes_owner():
    user_id = uuid4()
    document_id = uuid4()

    result = retrieval_service().build_filter(
        user_id,
        RetrievalScope.document,
        document_id,
    )

    assert result == {
        "$and": [
            {"user_id": str(user_id)},
            {"document_id": str(document_id)},
        ]
    }


def test_knowledge_space_filter_is_isolated():
    user_id = uuid4()
    space_id = uuid4()

    result = retrieval_service().build_filter(
        user_id,
        RetrievalScope.knowledge_space,
        space_id,
    )

    assert result["$and"][0]["user_id"] == str(user_id)
    assert result["$and"][1] == {"knowledge_space_id": str(space_id)}


def test_global_filter_is_limited_to_owner():
    user_id = uuid4()

    result = retrieval_service().build_filter(
        user_id,
        RetrievalScope.global_scope,
    )

    assert result == {"user_id": str(user_id)}


def test_missing_document_scope_is_rejected():
    try:
        retrieval_service().build_filter(uuid4(), RetrievalScope.document)
        assert False
    except ValueError as exc:
        assert "scope_id" in str(exc)
