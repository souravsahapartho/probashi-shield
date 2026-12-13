import base64
import binascii
import re

MAX_BYTES = 2 * 1024 * 1024
DATA_URL = re.compile(r"^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$")
MAGIC = {
    "image/jpeg": lambda b: b[:3] == b"\xff\xd8\xff",
    "image/png": lambda b: b[:8] == b"\x89PNG\r\n\x1a\n",
    "image/webp": lambda b: b[:4] == b"RIFF" and b[8:12] == b"WEBP",
}


class ImageError(ValueError):
    pass


def decode_photo(data_url: str) -> tuple[str, bytes]:
    if len(data_url) > MAX_BYTES * 4 // 3 + 200:
        raise ImageError("Each photo must be 2 MB or smaller.")
    m = DATA_URL.match(data_url.strip())
    if not m:
        raise ImageError("Photos must be JPEG, PNG or WebP images.")
    kind = m.group(1)
    try:
        raw = base64.b64decode(re.sub(r"\s", "", m.group(2)), validate=True)
    except (binascii.Error, ValueError) as e:
        raise ImageError("The photo could not be read.") from e
    if len(raw) > MAX_BYTES:
        raise ImageError("Each photo must be 2 MB or smaller.")
    if not raw or not MAGIC[kind](raw):
        raise ImageError("Photos must be JPEG, PNG or WebP images.")
    return kind, raw


DOC_URL = re.compile(r"^data:(image/(?:jpeg|png|webp)|application/pdf);base64,([A-Za-z0-9+/=\s]+)$")
MAGIC["application/pdf"] = lambda b: b[:5] == b"%PDF-"


def decode_document(data_url: str) -> tuple[str, bytes]:
    if len(data_url) > MAX_BYTES * 4 // 3 + 200:
        raise ImageError("Each file must be 2 MB or smaller.")
    m = DOC_URL.match(data_url.strip())
    if not m:
        raise ImageError("Files must be PDF, JPEG, PNG or WebP.")
    kind = m.group(1)
    try:
        raw = base64.b64decode(re.sub(r"\s", "", m.group(2)), validate=True)
    except (binascii.Error, ValueError) as e:
        raise ImageError("The file could not be read.") from e
    if len(raw) > MAX_BYTES:
        raise ImageError("Each file must be 2 MB or smaller.")
    if not raw or not MAGIC[kind](raw):
        raise ImageError("Files must be PDF, JPEG, PNG or WebP.")
    return kind, raw
