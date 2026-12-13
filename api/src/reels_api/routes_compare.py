"""The "So sánh 2 sản phẩm" tab of the video page (compare.py, docs/decisions/2026-12-14-compare-video.md)."""

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session as DbSession

from . import compare_ops
from .db import get_db
from .errors import ApiError
from .models import Scene, Session
from .routes_videos import IMAGE_TYPES, _inline
from .sessions import current_member
from .storage import DirectoryStorage, get_storage
from .uploads import MAX_IMAGE_BYTES, UploadRejected, image_extension, read_limited
from .videos import ensure_unlocked, lock_scene, lock_video, video_payload

router = APIRouter(prefix="/api")


class CompareBody(BaseModel):
    # Only the fields sent change; a product's own fields merge into it.
    compare: dict


@router.put("/videos/{video_id}/compare")
def save_compare(
    video_id: int, body: CompareBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    """Changes the compare data; the generated text of the title, split and verdict scenes follows (text a member
    typed is kept)."""
    video = lock_video(db, video_id)
    ensure_unlocked(db, video)
    compare_ops.set_compare(db, video, body.compare)
    db.commit()
    return video_payload(db, video)


@router.post("/videos/{video_id}/compare/swap")
def swap_sides(video_id: int, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    """ "Đổi A ↔ B"."""
    video = lock_video(db, video_id)
    ensure_unlocked(db, video)
    compare_ops.swap(db, video)
    db.commit()
    return video_payload(db, video)


@router.post("/scenes/{scene_id}/image-b")
def upload_image_b(
    scene_id: int,
    file: UploadFile = File(...),
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    data = read_limited(file, MAX_IMAGE_BYTES, "Ảnh quá 15 MB, hãy chọn ảnh nhỏ hơn")
    try:
        extension = image_extension(data)
    except UploadRejected as err:
        raise ApiError(415, "invalid_image", str(err)) from None
    video, scene = lock_scene(db, scene_id)
    ensure_unlocked(db, video)
    compare_ops.set_image_b(db, storage, scene, data, extension)
    db.commit()
    return video_payload(db, video)


@router.get("/scenes/{scene_id}/image-b")
def scene_image_b(
    scene_id: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    scene = db.get(Scene, scene_id)
    if scene is None:
        raise ApiError(404, "scene_deleted", "Cảnh này đã bị xóa")
    extension = (scene.image_b_key or "").rsplit(".", 1)[-1]
    return _inline(storage, scene.image_b_key, IMAGE_TYPES.get(extension, "application/octet-stream"))
