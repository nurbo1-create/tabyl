"""Validate an uploaded image and rebuild it without metadata (BE-07, master plan 2.3, 6.3, 11.2).

* The type is decided by the real bytes (Pillow), never by the file name or the
  Content-Type header the browser sent.
* Only JPEG, PNG and WebP are accepted; size is capped before decoding.
* The image is re-encoded from pixels into a new file, so EXIF (GPS position,
  camera, owner name), XMP, ICC comments and anything appended to the file are
  dropped. The EXIF orientation is applied first, so photos stay upright.
"""

import io
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

# Pixel cap against decompression bombs (a tiny file that expands to gigabytes).
MAX_PIXELS = 40_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS

ALLOWED_FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}
CONTENT_TYPES = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}


class ImageTooLarge(Exception):
    pass


class UnsupportedImage(Exception):
    pass


@dataclass(frozen=True)
class CleanImage:
    data: bytes
    extension: str  # "jpg" | "png" | "webp"


def clean_image(raw: bytes, max_bytes: int) -> CleanImage:
    if len(raw) > max_bytes:
        raise ImageTooLarge
    if not raw:
        raise UnsupportedImage

    try:
        with Image.open(io.BytesIO(raw)) as probe:
            fmt = probe.format
            probe.verify()  # structural check without decoding all pixels
        if fmt not in ALLOWED_FORMATS:
            raise UnsupportedImage
        with Image.open(io.BytesIO(raw)) as source:
            if source.width * source.height > MAX_PIXELS:
                raise UnsupportedImage
            if getattr(source, "n_frames", 1) > 1:  # animated WebP/PNG: keep the first frame
                source.seek(0)
            image = ImageOps.exif_transpose(source)
            image.load()
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError) as exc:
        raise UnsupportedImage from exc

    extension = ALLOWED_FORMATS[fmt]
    return CleanImage(data=_encode(image, fmt), extension=extension)


def _encode(image: Image.Image, fmt: str) -> bytes:
    """Write pixels only. No exif=, no icc_profile=, no info: nothing but the picture."""
    out = io.BytesIO()
    if fmt == "JPEG":
        if image.mode not in ("RGB", "L"):
            image = image.convert("RGB")
        image.save(out, format="JPEG", quality=88, optimize=True)
    elif fmt == "PNG":
        if image.mode not in ("RGB", "RGBA", "L", "LA", "P"):
            image = image.convert("RGBA")
        image.save(out, format="PNG", optimize=True)
    else:  # WEBP
        if image.mode not in ("RGB", "RGBA"):
            image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
        image.save(out, format="WEBP", quality=85)
    return out.getvalue()
