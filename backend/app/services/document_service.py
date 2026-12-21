from io import BytesIO

from pypdf import PdfReader
from docx import Document as DocxDocument


UNREADABLE_FILE = (
    "The file could not be read. "
    "It may be corrupted or password-protected."
)


def extract_text(file_bytes: bytes, file_type: str) -> str:

    if file_type == "pdf":

        try:
            reader = PdfReader(BytesIO(file_bytes))

            text = "\n".join(
                page.extract_text() or ""
                for page in reader.pages
            )
        except Exception as error:
            raise ValueError(UNREADABLE_FILE) from error

    elif file_type == "docx":

        try:
            document = DocxDocument(BytesIO(file_bytes))
        except Exception as error:
            raise ValueError(UNREADABLE_FILE) from error

        text = "\n".join(
            paragraph.text
            for paragraph in document.paragraphs
        )

    elif file_type == "txt":

        try:
            text = file_bytes.decode("utf-8")
        except UnicodeDecodeError as error:
            raise ValueError(
                "The text file must be UTF-8 encoded"
            ) from error

    else:
        raise ValueError("Unsupported file type")

    # PostgreSQL text columns cannot store NUL characters
    text = text.replace("\x00", "").strip()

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
