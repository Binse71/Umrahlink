from __future__ import annotations

from django.conf import settings
from django.core.files.storage import FileSystemStorage, default_storage


def _build_r2_storage(bucket_name: str, expire_seconds: int = 300, attachment: bool = False):
    from storages.backends.s3boto3 import S3Boto3Storage

    class _R2BucketStorage(S3Boto3Storage):
        access_key = settings.R2_ACCESS_KEY_ID
        secret_key = settings.R2_SECRET_ACCESS_KEY
        endpoint_url = settings.R2_ENDPOINT_URL
        region_name = getattr(settings, "R2_REGION", "auto") or "auto"
        signature_version = "s3v4"
        addressing_style = "path"
        default_acl = None
        querystring_auth = True
        querystring_expire = expire_seconds
        file_overwrite = False

    _R2BucketStorage.bucket_name = bucket_name
    if attachment:
        _R2BucketStorage.object_parameters = {"ContentDisposition": "attachment"}
    return _R2BucketStorage()


def get_media_storage():
    if getattr(settings, "USE_R2_STORAGE", False):
        return _build_r2_storage(settings.R2_MEDIA_BUCKET, expire_seconds=900)
    return default_storage


def get_private_storage():
    if getattr(settings, "USE_R2_STORAGE", False):
        return _build_r2_storage(settings.R2_PRIVATE_BUCKET, expire_seconds=300, attachment=True)
    return default_storage


def get_proof_storage():
    if getattr(settings, "USE_R2_STORAGE", False):
        return _build_r2_storage(settings.R2_PROOF_BUCKET, expire_seconds=300, attachment=True)
    return default_storage


class R2MediaStorage:
    """Lazy wrapper for STORAGES['default'] when USE_R2_STORAGE is active."""

    def __new__(cls):
        if getattr(settings, "USE_R2_STORAGE", False):
            return get_media_storage()
        return FileSystemStorage(location=getattr(settings, "MEDIA_ROOT", None), base_url=settings.MEDIA_URL)
