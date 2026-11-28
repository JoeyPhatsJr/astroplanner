"""Final-picture decoding and metadata-free previews.

Decoders: JPEG/PNG via Pillow, TIFF via ``tifffile`` (8/16-bit and float; RGB or mono), FITS via
Astropy (first image HDU; 3 planes -> RGB). 16-bit and float data are auto-stretched with a
per-channel percentile clip (0.5-99.8) followed by asinh -- for recognition, not science.

Privacy: output JPEGs are re-encoded from a fresh pixel buffer (``exif=b""``, no ICC/XMP/comment),
so no EXIF/GPS/FITS header content can reach a preview or thumbnail.

``suggest_stack_id`` (here, used by Task 6's target page) picks the stack to pre-link a final image to.
"""

from __future__ import annotations

import io
from pathlib import PurePosixPath

import numpy as np
from PIL import Image, ImageOps
from sqlalchemy import select
from sqlalchemy.orm import Session

from .headers import parse_stack_filename
from .models import Stack

PREVIEW_EDGE = 1600
THUMB_EDGE = 400
MAX_PIXELS = 100_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS * 2  # bounded once at import; our own guard is stricter

PILLOW_EXT = {".jpg", ".jpeg", ".png"}
TIFF_EXT = {".tif", ".tiff"}
FITS_EXT = {".fit", ".fits", ".fts"}
SUPPORTED_EXT = PILLOW_EXT | TIFF_EXT | FITS_EXT


class UnsupportedImage(Exception):
    pass


class ImageTooLarge(Exception):
    pass


def format_of(filename: str) -> str:
    return PurePosixPath(filename.replace("\\", "/")).suffix.lower().lstrip(".")


def _stretch(a: np.ndarray) -> np.ndarray:
    """(H,W,C) float -> uint8; per-channel 0.5-99.8 percentile clip then asinh."""
    a = np.nan_to_num(a.astype(np.float32), nan=0.0, posinf=0.0, neginf=0.0)
    out = np.empty(a.shape, dtype=np.uint8)
    k = 10.0
    for c in range(a.shape[2]):
        ch = a[..., c]
        lo, hi = np.percentile(ch, [0.5, 99.8])
        if hi <= lo:
            hi = lo + 1.0
        x = np.clip((ch - lo) / (hi - lo), 0.0, 1.0)
        out[..., c] = np.round(np.arcsinh(x * k) / np.arcsinh(k) * 255).astype(np.uint8)
    return out


def _to_hwc(a: np.ndarray, fits_order: bool) -> np.ndarray:
    a = np.squeeze(a)
    if a.ndim == 2:
        a = a[..., None]
    elif a.ndim == 3 and a.shape[0] in (3, 4) and a.shape[-1] not in (3, 4):
        a = np.moveaxis(a, 0, -1)
    if a.ndim != 3 or a.shape[2] not in (1, 3, 4):
        raise UnsupportedImage("Unsupported image layout (expected mono or RGB).")
    if fits_order:
        a = a[::-1]  # FITS row 0 is the bottom of the image
    return a[..., :3] if a.shape[2] == 4 else a


def _array_to_rgb8(a: np.ndarray) -> np.ndarray:
    if a.dtype == np.uint8:
        rgb = a
    else:
        rgb = _stretch(a)
    return np.repeat(rgb, 3, axis=2) if rgb.shape[2] == 1 else rgb


def _check_pixels(w: int, h: int, max_pixels: int) -> None:
    if w * h > max_pixels:
        raise ImageTooLarge(f"Image has too many pixels to process; this server takes up to {max_pixels / 1e6:g} megapixels.")


# Pixel data a picture may decode to (all channels, at its sample size). The pixel limit alone isn't enough: a small
# compressed TIFF, FITS or PNG can decode to hundreds of MB. Checked from the header, before any pixels are read.
MAX_DECODE_BYTES = 4 * 1024**3
_MODE_BYTES = {"1": 1, "L": 1, "P": 1, "LA": 2, "PA": 2, "La": 2, "RGB": 3, "YCbCr": 3, "LAB": 3, "HSV": 3,
               "RGBA": 4, "RGBa": 4, "RGBX": 4, "CMYK": 4, "I;16": 2, "I;16B": 2, "I;16L": 2, "I;16N": 2,
               "I": 4, "F": 4}


def _check_bytes(n_bytes: float, max_bytes: int) -> None:
    if n_bytes > max_bytes:
        mb = 1024 * 1024
        raise ImageTooLarge(
            f"This picture is too big for this server to process: it needs about {n_bytes / mb:,.0f} MB of memory "
            f"and the limit is {max_bytes / mb:,.0f} MB. Export a smaller copy (for example a JPEG) and try again."
        )


def _shrink_for_preview(a: np.ndarray) -> np.ndarray:
    """(H,W,C) array cut by an integer stride so its longest edge stays at least PREVIEW_EDGE.

    A preview is at most PREVIEW_EDGE on its longest side, so the full-resolution stretch was wasted work: it held
    several float32 copies of every pixel (tens of bytes each), which a small host can't afford for a big picture.
    The stride is a view, so only the smaller array is ever converted. Percentile stretch on the subsample is
    the same recognition stretch (this is a preview, not science).
    """
    step = max(1, max(a.shape[0], a.shape[1]) // PREVIEW_EDGE)
    return a[::step, ::step] if step > 1 else a


def _decode(data: bytes, ext: str, max_pixels: int, max_bytes: int = MAX_DECODE_BYTES) -> tuple[np.ndarray, str, int, int]:
    """Return ((h,w,3) uint8 array no larger than needed for the preview, format from the content, source width,
    source height). ``max_pixels`` bounds the pixels actually decoded; ``max_bytes`` bounds the pixel data they
    decode to, worked out from the header before decoding."""
    try:
        if ext in PILLOW_EXT:
            im = Image.open(io.BytesIO(data), formats=("JPEG", "PNG"))
            if {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG"}[ext] != im.format:
                raise UnsupportedImage("File content does not match its extension.")
            fmt = im.format
            src_w, src_h = im.size
            if fmt == "JPEG":
                # The JPEG decoder can scale by 1/2, 1/4 or 1/8 while decoding: ask for at least the preview size,
                # so a 50-megapixel photo is decoded at a few megapixels instead of in full.
                scale = PREVIEW_EDGE / max(src_w, src_h)
                if scale < 1:
                    im.draft("RGB", (max(1, round(src_w * scale)), max(1, round(src_h * scale))))
            _check_pixels(im.width, im.height, max_pixels)  # the size actually decoded, after draft
            # Decoded in full at this size, plus one full-size conversion for modes that aren't RGB or L.
            converts = im.mode not in ("RGB", "L", "I;16", "I;16B", "I;16L", "I;16N", "I", "F")
            _check_bytes(im.width * im.height * (_MODE_BYTES.get(im.mode, 4) + (4 if converts else 0)), max_bytes)
            if fmt == "JPEG":
                im = ImageOps.exif_transpose(im)
                # EXIF orientation may swap the axes; report the source size the way the picture is shown.
                if im.width < im.height and src_w > src_h or im.width > im.height and src_w < src_h:
                    src_w, src_h = src_h, src_w
            if im.mode in ("I;16", "I;16B", "I;16L", "I", "F"):
                return _array_to_rgb8(_shrink_for_preview(_to_hwc(np.asarray(im), False))), fmt, src_w, src_h
            # 8-bit: shrink to the preview size while still a Pillow image (in place), then convert. Converting the
            # full image first made several full-size copies; a big PNG (which can't decode at a reduced size)
            # needed about 14 bytes per pixel.
            if im.mode not in ("RGB", "L"):
                im = im.convert("RGBA" if "A" in im.mode or im.mode == "P" else "RGB")
            im.thumbnail((PREVIEW_EDGE, PREVIEW_EDGE), Image.Resampling.LANCZOS)
            return np.asarray(im.convert("RGB")), fmt, src_w, src_h
        if ext in TIFF_EXT:
            import tifffile
            with tifffile.TiffFile(io.BytesIO(data)) as tf:
                series = tf.series[0]
                shape = series.shape
                dims = [d for d in shape if d > 4] or [1]
                _check_pixels(int(np.prod(dims)), 1, max_pixels)
                _check_bytes(float(np.prod(shape, dtype=np.float64)) * series.dtype.itemsize, max_bytes)
                a = _to_hwc(series.asarray(), False)
                return _array_to_rgb8(_shrink_for_preview(a)), "TIFF", a.shape[1], a.shape[0]
        from astropy.io import fits
        with fits.open(io.BytesIO(data), memmap=False) as hdul:
            for hdu in hdul:
                if getattr(hdu, "is_image", False) and hdu.header.get("NAXIS", 0) >= 2:
                    dims = [d for d in hdu.shape if d > 4] or [1]
                    _check_pixels(int(np.prod(dims)), 1, max_pixels)
                    # The header gives the decoded shape even for a tile-compressed HDU. Integer data with
                    # BSCALE/BZERO is scaled into a float copy as well.
                    n = float(np.prod(hdu.shape, dtype=np.float64))
                    item = abs(int(hdu.header.get("BITPIX", 32))) // 8
                    scaled = "BSCALE" in hdu.header or "BZERO" in hdu.header
                    _check_bytes(n * item + (n * max(4, item) if scaled else 0), max_bytes)
                    a = _to_hwc(np.asarray(hdu.data), True)
                    return _array_to_rgb8(_shrink_for_preview(a)), "FITS", a.shape[1], a.shape[0]
        raise UnsupportedImage("No image data found in the FITS file.")
    except (UnsupportedImage, ImageTooLarge):
        raise
    except (MemoryError, Image.DecompressionBombError) as exc:
        raise ImageTooLarge("Image too large to preview.") from exc
    except Exception as exc:  # corrupt/truncated input of any decoder
        raise UnsupportedImage("Could not read this image; it may be corrupt.") from exc


def _jpeg(rgb: np.ndarray, edge: int) -> bytes:
    im = Image.fromarray(np.ascontiguousarray(rgb), "RGB")
    im.thumbnail((edge, edge), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88, optimize=True, exif=b"")
    return buf.getvalue()


def make_previews(data: bytes, filename: str, max_pixels: int = MAX_PIXELS,
                  max_bytes: int = MAX_DECODE_BYTES) -> tuple[bytes, bytes, int, int, str]:
    """(preview JPEG, thumbnail JPEG, source width, source height, format from content);
    no metadata in outputs."""
    ext = "." + format_of(filename)
    if ext not in SUPPORTED_EXT:
        raise UnsupportedImage("Unsupported file type. Use JPEG, PNG, TIFF or FITS.")
    rgb, fmt, w, h = _decode(data, ext, max_pixels, max_bytes)
    return _jpeg(rgb, PREVIEW_EDGE), _jpeg(rgb, THUMB_EDGE), w, h, fmt


def suggest_stack_id(db: Session, library_target_id: str, final_filename: str) -> str | None:
    """Stack of this target whose frame count matches the one in the final image's filename
    (``<N>x<T>sec``). A filename count that contradicts every stack suggests nothing; a filename
    without a count suggests the most recently imported stack. None when the target has no stack."""
    stacks = list(db.scalars(select(Stack).where(Stack.library_target_id == library_target_id)
                             .order_by(Stack.imported_at.desc(), Stack.id)))
    if not stacks:
        return None
    parsed = parse_stack_filename(final_filename)
    if parsed:
        for s in stacks:
            sp = parse_stack_filename(s.source_filename)
            if (sp[0] if sp else s.stack_count) == parsed[0]:
                return s.id
        return None
    return stacks[0].id
