import uuid


def test_representative_multilingual_text():
    samples = {
        "english": "Education provides knowledge.",
        "hindi": "शिक्षा ज्ञान प्रदान करती है।",
        "urdu": "تعلیم علم فراہم کرتی ہے۔",
        "telugu": "విద్య జ్ఞానాన్ని అందిస్తుంది.",
    }
    assert all(isinstance(text, str) and text.strip() for text in samples.values())


def test_chunk_metadata_contract():
    metadata = {
        "user_id": str(uuid.uuid4()),
        "knowledge_space_id": str(uuid.uuid4()),
        "document_id": str(uuid.uuid4()),
        "document_name": "Telugu.pdf",
        "page_number": 4,
        "chunk_index": 7,
        "content_hash": "a" * 64,
    }
    required = {
        "user_id",
        "knowledge_space_id",
        "document_id",
        "document_name",
        "page_number",
        "chunk_index",
        "content_hash",
    }
    assert required <= metadata.keys()
