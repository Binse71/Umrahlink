import base64
import hashlib
import hmac
import os
import struct
import time
from typing import Optional


def generate_totp_secret(length_bytes: int = 20) -> str:
    return base64.b32encode(os.urandom(length_bytes)).decode("ascii").rstrip("=")


def _normalize_b32(secret: str) -> bytes:
    cleaned = secret.strip().replace(" ", "").upper()
    padding = (-len(cleaned)) % 8
    return base64.b32decode(cleaned + ("=" * padding), casefold=True)


def compute_totp(secret: str, for_time: int = None, interval: int = 30, digits: int = 6) -> str:
    key = _normalize_b32(secret)
    ts = int(time.time() if for_time is None else for_time)
    counter = ts // interval
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = (struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF) % (10**digits)
    return str(code_int).zfill(digits)


def verify_totp_with_step(
    secret: str,
    code: str,
    window: int = 1,
    interval: int = 30,
    last_verified_step: Optional[int] = None,
) -> Optional[int]:
    normalized = "".join(ch for ch in str(code or "") if ch.isdigit())
    if len(normalized) != 6:
        return None
    now = int(time.time())
    current_step = now // interval
    for offset in range(-window, window + 1):
        candidate_step = current_step + offset
        if last_verified_step is not None and candidate_step <= last_verified_step:
            continue
        expected = compute_totp(secret, for_time=candidate_step * interval, interval=interval)
        if hmac.compare_digest(expected, normalized):
            return candidate_step
    return None


def verify_totp(secret: str, code: str, window: int = 1, interval: int = 30) -> bool:
    return verify_totp_with_step(secret, code, window=window, interval=interval) is not None
