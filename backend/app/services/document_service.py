from io import BytesIO

from pypdf import PdfReader
from docx import Document as DocxDocument


def extract_text(file_bytes: bytes, file_type: str) -> str:

    if file_type == "pdf":

        reader = PdfReader(BytesIO(file_bytes))

        text = "\n".join(
            page.extract_text() or ""
            for page in reader.pages
        )

    elif file_type == "docx":

        document = DocxDocument(BytesIO(file_bytes))

        text = "\n".join(
            paragraph.text
            for paragraph in document.paragraphs
        )

    elif file_type == "txt":

        text = file_bytes.decode("utf-8")

    else:
        raise ValueError("Unsupported file type")

    text = text.strip()

    if not text:
        raise ValueError("No readable text found in document")

    return text


def split_text(
    text: str,
    chunk_size: int = 1000,
    overlap: int = 200
):

    chunks = []

    start = 0

    while start < len(text):

        end = start + chunk_size

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        start += chunk_size - overlap

    return chunks