import hashlib
import os
import re

from django.core.exceptions import ValidationError
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".webp", ".mp4", ".txt", ".docx"}
MAX_PRIVATE_FILE_BYTES = 10 * 1024 * 1024  # 10 MB
DEFAULT_SIGNED_URL_TTL_SECONDS = 300


def _sanitize_filename(raw_name: str) -> str:
    cleaned = str(raw_name or "document").replace("\x00", "")
    cleaned = cleaned.replace("\\", "/").split("/")[-1]
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", cleaned).strip("._")
    return (cleaned or "document")[:255]


def _validate_magic_bytes(ext: str, header: bytes) -> None:
    if not header:
        raise ValidationError("Uploaded file is empty or unreadable.")
    if ext == ".pdf":
        if not header.startswith(b"%PDF-"):
            raise ValidationError("Invalid PDF file signature.")
    elif ext in {".jpg", ".jpeg"}:
        if not header.startswith(b"\xff\xd8\xff"):
            raise ValidationError("Invalid JPEG file signature.")
    elif ext == ".png":
        if not header.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValidationError("Invalid PNG file signature.")
    elif ext == ".webp":
        if len(header) < 12 or header[:4] != b"RIFF" or header[8:12] != b"WEBP":
            raise ValidationError("Invalid WebP file signature.")
    elif ext == ".mp4":
        if len(header) < 12 or header[4:8] != b"ftyp":
            raise ValidationError("Invalid MP4 file signature.")
    elif ext == ".docx":
        if not header.startswith(b"PK\x03\x04"):
            raise ValidationError("Invalid DOCX archive signature.")
    elif ext == ".txt":
        if b"\x00" in header:
            raise ValidationError("Binary content is not allowed in text files.")
        try:
            header.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise ValidationError("Text file must be valid UTF-8.") from exc


def validate_private_upload(uploaded_file) -> tuple[str, int, str]:
    if not uploaded_file:
        raise ValidationError("A file is required.")
    size = int(getattr(uploaded_file, "size", 0) or 0)
    if size <= 0:
        raise ValidationError("Uploaded file is empty.")
    if size > MAX_PRIVATE_FILE_BYTES:
        raise ValidationError("Uploaded file exceeds the 10 MB limit.")

    raw_str = str(getattr(uploaded_file, "name", "") or "")
    if "\x00" in raw_str or ".." in raw_str.replace("\\", "/").split("/"):
        raise ValidationError("Unsafe filename detected.")

    raw_name = _sanitize_filename(raw_str)
    ext = os.path.splitext(raw_name)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValidationError(f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}.")

    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    header = uploaded_file.read(512) if hasattr(uploaded_file, "read") else b""
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    _validate_magic_bytes(ext, header)

    hasher = hashlib.sha256()
    for chunk in uploaded_file.chunks():
        hasher.update(chunk)
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    return raw_name[:255], size, hasher.hexdigest()


def safe_download_filename(filename: str) -> str:
    return _sanitize_filename(filename)


def sign_document_download_token(*, document_id: str, user_id: int) -> str:
    signer = TimestampSigner(salt="umrah-link-private-doc-v2")
    return signer.sign(f"{document_id}:{user_id}")


def verify_document_download_token(
    *,
    token: str,
    document_id: str,
    user_id: int,
    max_age: int = DEFAULT_SIGNED_URL_TTL_SECONDS,
) -> bool:
    signer = TimestampSigner(salt="umrah-link-private-doc-v2")
    try:
        value = signer.unsign(token, max_age=max_age)
    except (BadSignature, SignatureExpired):
        return False
    return value == f"{document_id}:{user_id}"
