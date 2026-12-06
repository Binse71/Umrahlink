from __future__ import annotations

import hashlib
import io
import os
import re

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import InMemoryUploadedFile
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".webp", ".mp4", ".txt", ".docx"}
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_PROOF_VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm"}
MAX_PRIVATE_FILE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_PROOF_VIDEO_BYTES = 150 * 1024 * 1024  # 150 MB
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


def validate_and_optimize_image(uploaded_file, *, max_bytes: int = MAX_IMAGE_FILE_BYTES, max_dimension: int = 1600):
    """Validate image extension + magic bytes, strip EXIF, resize, and compress to WebP."""
    if not uploaded_file:
        raise ValidationError("An image file is required.")
    size = int(getattr(uploaded_file, "size", 0) or 0)
    if size <= 0:
        raise ValidationError("Uploaded image is empty.")
    if size > max_bytes:
        raise ValidationError(f"Image exceeds the {max_bytes // (1024 * 1024)} MB limit.")

    raw_name = _sanitize_filename(str(getattr(uploaded_file, "name", "") or "image.webp"))
    ext = os.path.splitext(raw_name)[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError("Unsupported image format. Allowed: JPG, PNG, WebP.")

    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    header = uploaded_file.read(512) if hasattr(uploaded_file, "read") else b""
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    _validate_magic_bytes(ext, header)

    try:
        from PIL import Image, ImageOps

        img = Image.open(uploaded_file)
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        img.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)

        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=82, method=4)
        buf.seek(0)
        stem = os.path.splitext(raw_name)[0] or "image"
        return InMemoryUploadedFile(
            file=buf,
            field_name=getattr(uploaded_file, "field_name", "profile_photo"),
            name=f"{stem}.webp",
            content_type="image/webp",
            size=buf.getbuffer().nbytes,
            charset=None,
        )
    except Exception:
        if hasattr(uploaded_file, "seek"):
            uploaded_file.seek(0)
        return uploaded_file


def validate_proof_video_upload(uploaded_file, *, max_bytes: int = MAX_PROOF_VIDEO_BYTES) -> tuple[str, int]:
    """Validate Umrah Badal proof video type, magic header, and size."""
    if not uploaded_file:
        raise ValidationError("A proof video file is required.")
    size = int(getattr(uploaded_file, "size", 0) or 0)
    if size <= 0:
        raise ValidationError("Uploaded proof video is empty.")
    if size > max_bytes:
        raise ValidationError(f"Proof video exceeds the {max_bytes // (1024 * 1024)} MB limit.")

    raw_str = str(getattr(uploaded_file, "name", "") or "")
    if "\x00" in raw_str or ".." in raw_str.replace("\\", "/").split("/"):
        raise ValidationError("Unsafe filename detected.")

    raw_name = _sanitize_filename(raw_str)
    ext = os.path.splitext(raw_name)[1].lower()
    if ext not in ALLOWED_PROOF_VIDEO_EXTENSIONS:
        raise ValidationError("Unsupported video format. Allowed: MP4, MOV, WebM.")

    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    header = uploaded_file.read(32) if hasattr(uploaded_file, "read") else b""
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)

    if ext in {".mp4", ".mov"}:
        if len(header) < 12 or header[4:8] != b"ftyp":
            raise ValidationError("Invalid MP4/MOV video signature.")
    elif ext == ".webm":
        if not header.startswith(b"\x1a\x45\xdf\xa3"):
            raise ValidationError("Invalid WebM video signature.")
    return raw_name[:255], size


def delete_storage_file_safely(file_field) -> bool:
    """Safely remove a file from its configured storage backend without raising."""
    if not file_field or not getattr(file_field, "name", None):
        return False
    try:
        storage = file_field.storage
        name = file_field.name
        if storage.exists(name):
            storage.delete(name)
            return True
    except Exception:
        return False
    return False


def get_r2_boto_client():
    import boto3
    from botocore.config import Config

    return boto3.client(
        "s3",
        endpoint_url=settings.R2_ENDPOINT_URL,
        aws_access_key_id=settings.R2_ACCESS_KEY_ID,
        aws_secret_access_key=settings.R2_SECRET_ACCESS_KEY,
        region_name=getattr(settings, "R2_REGION", "auto") or "auto",
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


def generate_r2_presigned_put(*, bucket_name: str, key: str, content_type: str, expires_in: int = 300) -> str:
    client = get_r2_boto_client()
    return client.generate_presigned_url(
        "put_object",
        Params={"Bucket": bucket_name, "Key": key, "ContentType": content_type},
        ExpiresIn=expires_in,
    )


def generate_r2_presigned_get(
    *,
    bucket_name: str,
    key: str,
    expires_in: int = DEFAULT_SIGNED_URL_TTL_SECONDS,
    download_filename: str | None = None,
) -> str:
    client = get_r2_boto_client()
    params = {"Bucket": bucket_name, "Key": key}
    if download_filename:
        safe_name = safe_download_filename(download_filename)
        params["ResponseContentDisposition"] = f'attachment; filename="{safe_name}"'
    return client.generate_presigned_url("get_object", Params=params, ExpiresIn=expires_in)


def verify_r2_object_exists(*, bucket_name: str, key: str) -> dict | None:
    try:
        client = get_r2_boto_client()
        return client.head_object(Bucket=bucket_name, Key=key)
    except Exception:
        return None
