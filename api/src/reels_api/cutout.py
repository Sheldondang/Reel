"""A product picture with its background taken away (docs/decisions/2026-12-15-visual-layer-phase-a.md, spec section 4).

The cut itself is rembg (an ONNX model on the CPU), which only the worker image installs, like LaMa in image_edit.py:
a `cutout` job on the queue runs it, so a handler never waits for it. The result is a transparent PNG trimmed to the
product with 4% around it, stored once per product picture (`cutouts.product_id` + the picture's hash). The check that
follows warns, and never blocks: a cut that covers very little or nearly all of the picture, or two or more separate
pieces, is probably wrong and a person looks at it."""

import hashlib
import io
import logging

from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from reels_render.studio import alpha_share, blobs, trimmed

from .errors import ApiError
from .models import AffiliateProduct, Cutout, Job, User
from .storage import DirectoryStorage
from .uploads import UploadRejected, image_extension

log = logging.getLogger("reels_api.cutout")

JOB_KIND = "cutout"
MODEL = "isnet-general-use"
MIN_SHARE = 0.15
MAX_SHARE = 0.95
MAX_SIDE = 2000  # the picture is shrunk to this before the model: the studio never shows more than 860 px of it


class CutoutUnavailable(Exception):
    """rembg is not installed on this machine (only the worker image has it)."""


_session = None


def remove_background(data: bytes) -> bytes:
    """`data` with the background removed, as PNG bytes. The model is loaded once per process."""
    global _session
    try:
        from rembg import new_session, remove
    except ImportError:
        raise CutoutUnavailable("Máy này chưa cài rembg để tách nền") from None
    if _session is None:
        _session = new_session(MODEL)
    return remove(data, session=_session, alpha_matting=True, force_return_bytes=True)


def source_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def warnings_of(picture: Image.Image) -> list[dict]:
    """The checks of spec section 4.1 that need no OCR: the share of the picture the product covers, and its pieces."""
    found = []
    share = alpha_share(picture)
    if share < MIN_SHARE or share > MAX_SHARE:
        found.append(
            {
                "code": "visual_cutout_suspect",
                "message": "Tách nền có thể sai: sản phẩm chiếm quá ít hoặc gần hết khung",
            }
        )
    if blobs(picture) > 1:
        found.append(
            {
                "code": "visual_cutout_pieces",
                "message": "Ảnh ghép nhiều món (nhiều mảnh rời): kiểm tra xem có đúng một sản phẩm không",
            }
        )
    return found


def text_marks(picture: Image.Image) -> list[dict]:
    """The writing found on the product itself (a shop's name or a logo with letters stuck on it), as a warning each time
    some of it lies on the product's own pixels. The text detector (image_edit.find_marks) is only on the worker; a machine
    or a picture it cannot read gives no warning, since the check is an extra."""
    from . import image_edit

    flat = Image.new("RGB", picture.size, "white")
    flat.paste(picture, mask=picture.getchannel("A"))
    out = io.BytesIO()
    flat.save(out, "PNG")
    try:
        boxes = image_edit.find_marks(out.getvalue())
    except Exception:  # noqa: BLE001 - no detector model or an unreadable picture: this check is skipped, not the cut
        return []
    alpha = picture.getchannel("A")
    for x, y, width, height in boxes:
        cx = min(picture.width - 1, max(0, round((x + width / 2) * picture.width)))
        cy = min(picture.height - 1, max(0, round((y + height / 2) * picture.height)))
        if alpha.getpixel((cx, cy)) > 127:
            return [
                {
                    "code": "visual_cutout_text",
                    "message": "Còn chữ hoặc logo (tên shop) dính trên sản phẩm: xoá bằng “Sửa ảnh” rồi tách lại",
                }
            ]
    return []


def request(
    db: DbSession, storage: DirectoryStorage, user: User, data: bytes, product: AffiliateProduct | None
) -> Cutout:
    """The cut-out of `data`, existing or queued. A picture already cut for the product is returned as it is."""
    try:
        extension = image_extension(data)
    except UploadRejected as err:
        raise ApiError(422, "invalid_image", str(err)) from None
    digest = source_hash(data)
    product_id = product.id if product is not None else None
    found = (
        db.scalar(select(Cutout).where(Cutout.product_id == product_id, Cutout.source_hash == digest))
        if product_id
        else None
    )
    if found is not None and found.status != "failed":
        return found
    source_key = f"cutouts/{digest[:24]}-src.{extension}"
    storage.save_bytes(source_key, data)
    if found is None:
        found = Cutout(product_id=product_id, source_hash=digest, source_key=source_key, created_by_id=user.id)
        db.add(found)
    else:  # a failed cut is tried again
        found.status, found.error, found.source_key = "queued", None, source_key
    db.flush()
    db.add(Job(kind=JOB_KIND, status="queued", created_by_id=user.id, params={"cutout_id": found.id}))
    db.flush()
    return found


def run_job(db: DbSession, job: Job, storage: DirectoryStorage) -> None:
    """The worker's side: cuts the picture, trims it, checks it and stores the PNG. A failure is kept on the row."""
    cutout = db.get(Cutout, (job.params or {}).get("cutout_id"))
    if cutout is None:
        raise ApiError(404, "cutout_gone", "Ảnh tách nền không còn")
    try:
        source = storage.path(cutout.source_key).read_bytes()
        with Image.open(io.BytesIO(source)) as raw:
            raw.thumbnail((MAX_SIDE, MAX_SIDE))
            small = io.BytesIO()
            raw.convert("RGB").save(small, "PNG")
        cut = Image.open(io.BytesIO(remove_background(small.getvalue()))).convert("RGBA")
        found = warnings_of(cut)  # judged on the whole frame, before the trim and its margin change the share
        cut = trimmed(cut)
        out = io.BytesIO()
        cut.save(out, "PNG")
        key = f"cutouts/{cutout.id}-{cutout.source_hash[:8]}.png"
        storage.save_bytes(key, out.getvalue())
        cutout.key, cutout.status, cutout.error = key, "done", None
        cutout.warnings = found + text_marks(cut)
    except CutoutUnavailable as err:
        cutout.status, cutout.error = "failed", str(err)
    except Exception as err:  # noqa: BLE001 - any failure of the model or the picture is kept for the member to read
        log.exception("Cutout %s failed", cutout.id)
        cutout.status, cutout.error = "failed", f"Không tách được nền: {err}"[:300]
    db.commit()


def payload(cutout: Cutout) -> dict:
    return {
        "asset_id": cutout.id,
        "product_id": cutout.product_id,
        "status": cutout.status,
        "warnings": cutout.warnings or [],
        "error": cutout.error,
        "preview_url": f"/api/cutouts/{cutout.id}/image" if cutout.key else None,
    }
