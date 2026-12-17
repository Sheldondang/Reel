"""The "So sánh 2 sản phẩm" tab of the video page (compare.py, docs/decisions/2026-12-14-compare-video.md)."""

import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session as DbSession

from . import compare_ops, remote_media
from .db import get_db
from .errors import ApiError
from .models import KnowledgeTopic, Scene, Session
from .routes_videos import IMAGE_TYPES, _inline, _saved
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


class NewCompareBody(BaseModel):
    knowledge_topic_id: int
    compare: dict
    # {text, read, keywords, keywords_b, layout, side, criterion_key}: what the data can write is filled in.
    title_scene: dict
    scenes: list[dict]
    source_note: str = ""
    apply_preset: bool = True


@router.post("/compare-videos", status_code=201)
def create_compare_video(
    body: NewCompareBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    """A new "So sánh 2 sản phẩm" video written by hand from its data, as MCP's `create_compare_video` makes it."""
    group = db.get(KnowledgeTopic, body.knowledge_topic_id)
    if group is None:
        raise compare_ops.invalid("Hãy chọn nhóm chủ đề")
    video, _, _ = compare_ops.make(
        db, me, group, body.compare, body.title_scene, body.scenes, body.source_note, body.apply_preset
    )
    return _saved(db, video)


class SimpleCompareBody(BaseModel):
    knowledge_topic_id: int
    compare: dict
    keywords_a: list[str] = []
    keywords_b: list[str] = []


@router.post("/compare-videos/simple", status_code=201)
def create_simple_compare_video(
    body: SimpleCompareBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    """A "So sánh" video from the two products and the rounds alone (the "Tạo video" form): its scenes are written from the
    data, the photos' keywords from the two lists."""
    group = db.get(KnowledgeTopic, body.knowledge_topic_id)
    if group is None:
        raise compare_ops.invalid("Hãy chọn nhóm chủ đề")
    title, scenes = compare_ops.scaffold(body.compare, body.keywords_a, body.keywords_b)
    video, _, _ = compare_ops.make(db, me, group, body.compare, title, scenes)
    video.series_code = (
        "so_sanh"  # the video page's "Dựng video series" and the series' own colour and counting follow it
    )
    db.commit()
    return _saved(db, video)


class ImageBLinkBody(BaseModel):
    url: str


@router.post("/scenes/{scene_id}/image-b/from-url")
def image_b_from_url(
    scene_id: int,
    body: ImageBLinkBody,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    """The right half's photo taken from a link (a shop's product photo, any image link), like "Dán link" on a scene."""
    video, _ = lock_scene(db, scene_id)
    ensure_unlocked(db, video)
    db.rollback()  # no row lock is held while the other site answers
    with tempfile.TemporaryDirectory(prefix="reels_link_") as folder:
        try:
            media = remote_media.download(body.url, Path(folder))
        except remote_media.RemoteMediaError as err:
            raise compare_ops.invalid(str(err)) from None
    if media.photo is None:
        raise compare_ops.invalid("Link này không phải ảnh")
    data, extension = media.photo
    video, scene = lock_scene(db, scene_id)
    compare_ops.set_image_b(db, storage, scene, data, extension)
    db.commit()
    return video_payload(db, video)
