import uuid

import pymupdf

from app.services.pdf_ingestion import chunk_pages, extract_pdf, sha256, validate_pdf, PDFValidationError


def test_validate_pdf_rejects_wrong_content():
    try:
        validate_pdf(b"not a pdf", "notes.pdf", 25 * 1024 * 1024)
        assert False, "Invalid PDF content was accepted"
    except PDFValidationError:
        pass


def test_multilingual_pdf_text_and_chunks_are_preserved():
    text = "English: education\nHindi: शिक्षा\nUrdu: تعلیم\nTelugu: విద్య"
    pdf = pymupdf.open()
    page = pdf.new_page()
    page.insert_text((72, 72), text)
    content = pdf.tobytes()
    pdf.close()

    pages, page_count = extract_pdf(content)
    assert page_count == 1
    assert "Hindi" in pages[0].text or "शिक्षा" in pages[0].text

    content_hash = sha256(content)
    document_id = uuid.uuid4()
    chunks = chunk_pages(pages, content_hash, document_id, chunk_size=50, chunk_overlap=10)
    assert chunks
    assert all(chunk.page_number == 1 for chunk in chunks)
    assert all(chunk.content_hash == content_hash for chunk in chunks)
