""" "Video mẫu" › "Mặt cắt 2D" (mat_cat.py, mat_cat_ops.py, docs/decisions/2026-12-17-template-video-mat-cat-2d.md).

Long steps (the AI's script, stills, draft, voice matching, final) are jobs for the worker: they answer 202 with the job's id
and the page polls GET /api/template-videos/{id}."""

from pathlib import Path

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import FileResponse, PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session as DbSession

from . import huyen_thoai_3d, mat_cat, mat_cat_ops, template_kinds
from .db import get_db
from .errors import ApiError
from .models import Session
from .sessions import current_member
from .storage import DirectoryStorage, get_storage
from .uploads import read_limited

router = APIRouter(prefix="/api/template-videos")


class NewBody(BaseModel):
    template_key: str = mat_cat.TEMPLATE_KEY
    topic_id: int
    idea: str = Field(default="", max_length=mat_cat_ops.MAX_IDEA)
    plan_item_id: int | None = None
    script_json: dict | None = None
    voice_id: str | None = Field(default=None, max_length=200)
    voice_speed: float | None = None
    auto: bool = False  # "Tự động": from the idea to Chờ duyệt in one go
    build_mode: str = Field(default="ai", pattern="^(ai|code)$")  # see template_kinds.build_modes


class ScriptBody(BaseModel):
    script_json: dict


class StillsBody(BaseModel):
    times: list[float] | None = None


class TimingBody(BaseModel):
    timing: list[list[float]]


class ImageBody(BaseModel):
    media_id: int


class PublishBody(BaseModel):
    title: str = Field(default="", max_length=300)
    caption: str = Field(default="", max_length=6000)
    hashtags: list[str] = Field(default_factory=list, max_length=60)
    pinned_comment_text: str = Field(default="", max_length=3000)


def accepted(job) -> dict:
    return {"job_run_id": job.id, "status": "queued"}


@router.get("")
def list_template_videos(
    topic_id: int | None = None, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    return {"items": mat_cat_ops.listing(db, topic_id)}


@router.get("/templates")
def templates(me: Session = Depends(current_member)) -> dict:
    """The templates of "Video mẫu" for the picker: name, description, tags, and the sample video and poster if any."""
    return {"items": template_kinds.catalog()}


@router.get("/templates/{key}/schema")
def template_schema(key: str, me: Session = Depends(current_member)) -> dict:
    """The data's limits (a JSON Schema) of a template that keeps its data as fields, for the page's data editor."""
    kind = template_kinds.get(key)
    if not hasattr(kind, "schema"):
        raise ApiError(404, "no_schema", "Mẫu này không có sơ đồ dữ liệu")
    return kind.schema()


@router.get("/templates/{key}/episodes/{episode}")
def template_episode(key: str, episode: str, me: Session = Depends(current_member)) -> dict:
    """The script a video of a drawn subject starts with, for a template that has them (template_kinds: `episodes`)."""
    kind = template_kinds.get(key)
    script = kind.episode_script(episode) if hasattr(kind, "episode_script") else None
    if script is None:
        raise ApiError(404, "no_scene", "Chủ đề này chưa có cảnh 3D")
    return script


@router.get("/templates/{key}/{name}")
def template_sample(key: str, name: str, me: Session = Depends(current_member)) -> FileResponse:
    """The sample video (sample.mp4) or poster (poster.jpg) of a template."""
    types = {template_kinds.SAMPLE_VIDEO: "video/mp4", template_kinds.SAMPLE_POSTER: "image/jpeg"}
    file = template_kinds.get(key).sample_file(name) if name in types else None
    if file is None:
        raise ApiError(404, "file_not_found", "Chưa có file này")
    return FileResponse(file, media_type=types[name], headers={"Cache-Control": "private, max-age=300"})


@router.get("/lists")
def engine_lists(me: Session = Depends(current_member)) -> dict:
    """The `type`, `pose` and `tool` the engine can draw, for the script editor (read from the engine, not fixed)."""
    return {"template_key": mat_cat.TEMPLATE_KEY, "name": mat_cat.TEMPLATE_NAME, **mat_cat.engine_lists()}


@router.post("", status_code=201)
def create_template_video(
    body: NewBody,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    voice = body.model_dump(include={"voice_id", "voice_speed"}, exclude_unset=True)
    tv = mat_cat_ops.create(
        db,
        me,
        body.topic_id,
        body.idea,
        body.plan_item_id,
        body.script_json,
        body.template_key,
        voice,
        body.auto,
        body.build_mode,
        storage,
    )
    return mat_cat_ops.payload(db, tv)


@router.get("/{tv_id}")
def get_template_video(tv_id: int, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    return mat_cat_ops.payload(db, mat_cat_ops.get(db, tv_id))


@router.delete("/{tv_id}", status_code=204)
def delete_template_video(
    tv_id: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> None:
    mat_cat_ops.delete(db, storage, me, tv_id)


@router.post("/{tv_id}/generate-script", status_code=202)
def generate_script(tv_id: int, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    return accepted(mat_cat_ops.queue(db, me, tv_id, "script"))


@router.put("/{tv_id}/script")
def save_script(
    tv_id: int, body: ScriptBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    tv = mat_cat_ops.get(db, tv_id, lock=True)
    mat_cat_ops.save_script(db, tv, body.script_json)
    db.commit()
    return mat_cat_ops.payload(db, tv)


@router.post("/{tv_id}/check")
def check_script(
    tv_id: int, body: ScriptBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    """The page's "Kiểm tra": the checks of a script that is not saved yet."""
    return mat_cat_ops.check(db, mat_cat_ops.get(db, tv_id), body.script_json)


@router.post("/{tv_id}/stills", status_code=202)
def make_stills(
    tv_id: int, body: StillsBody | None = None, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    return accepted(mat_cat_ops.queue(db, me, tv_id, "stills", body.times if body else None))


@router.post("/{tv_id}/render", status_code=202)
def render_draft(tv_id: int, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    return accepted(mat_cat_ops.queue(db, me, tv_id, "draft"))


@router.get("/{tv_id}/voice-script.txt")
def voice_script(
    tv_id: int, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> PlainTextResponse:
    text = mat_cat_ops.voice_text(mat_cat_ops.get(db, tv_id))
    return PlainTextResponse(text, headers={"Content-Disposition": f'attachment; filename="loi-doc-{tv_id}.txt"'})


@router.post("/{tv_id}/voice", status_code=202)
def upload_voice(
    tv_id: int,
    file: UploadFile = File(...),
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    extension = Path(file.filename or "").suffix.lower().lstrip(".")
    data = read_limited(file, mat_cat.MAX_VOICE_BYTES, "File giọng quá 50 MB")
    return accepted(mat_cat_ops.attach_voice(db, storage, me, tv_id, data, extension))


class VoiceBody(BaseModel):
    voice_id: str | None = Field(default=None, max_length=200)
    voice_speed: float | None = None


@router.get("/{tv_id}/cost")
def cost(
    tv_id: int,
    voice_id: str | None = Query(default=None, max_length=200),
    voice_speed: float | None = None,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    """What the AI script and the voice would cost, for the confirm boxes; `voice_id`/`voice_speed` are the ones picked
    on the page and not yet kept. Calls nothing."""
    return mat_cat_ops.cost(db, storage, tv_id, {"voice_id": voice_id, "voice_speed": voice_speed})


@router.post("/{tv_id}/generate-voice", status_code=202)
def generate_voice(
    tv_id: int,
    body: VoiceBody | None = None,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
) -> dict:
    """Reads the sentences with the chosen voice and speed (kept on the video; empty: the group's voice), only those
    not read before by that voice, and matches the times. Real TTS calls, one per new sentence."""
    voice = body.model_dump(exclude_unset=True) if body else {}
    return accepted(mat_cat_ops.queue(db, me, tv_id, "voice", voice=voice))


@router.put("/{tv_id}/timing")
def save_timing(
    tv_id: int, body: TimingBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    return mat_cat_ops.payload(db, mat_cat_ops.save_timing(db, tv_id, body.timing))


@router.post("/{tv_id}/render-final", status_code=202)
def render_final(tv_id: int, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    return accepted(mat_cat_ops.queue(db, me, tv_id, "final"))


class QcBody(BaseModel):
    round: int


@router.post("/{tv_id}/qc")
def confirm_qc(
    tv_id: int, body: QcBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    """A member confirms the part of a QC round a machine cannot judge (template_qc.py); only from the page."""
    return mat_cat_ops.payload(db, mat_cat_ops.confirm_qc(db, me, tv_id, body.round))


@router.post("/{tv_id}/publish")
def publish(
    tv_id: int,
    body: PublishBody,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    video, again = mat_cat_ops.publish(
        db, storage, me, tv_id, body.title, body.caption, body.hashtags, body.pinned_comment_text
    )
    return {
        "video_id": video.id,
        "already_sent": again,
        "template_video": mat_cat_ops.payload(db, mat_cat_ops.get(db, tv_id)),
    }


def _file(storage: DirectoryStorage, key: str | None, media_type: str) -> FileResponse:
    if not key or not storage.exists(key):
        raise ApiError(404, "file_not_found", "Chưa có file này")
    return FileResponse(storage.path(key), media_type=media_type, headers={"Cache-Control": "private, max-age=300"})


@router.post("/{tv_id}/images")
def keep_image(
    tv_id: int,
    body: ImageBody,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    """Huyền thoại 3D and Tier list: a cut-out photo of Kho tư liệu copied for the video; the page puts the returned `ref`
    in the data (hero_image, spec_image.src, an item's image) and saves it with the rest. Ráp PC takes any photo (the
    game's pictures, game.images), Giải đáp both (products cut out, games whole);
    Đại chiến VS centres and sizes the cut-out (teams.a|b.front, .back)."""
    tv = mat_cat_ops.get(db, tv_id)
    keep = getattr(template_kinds.get(tv.template_key), "keep_image", None)
    if keep is None:
        raise ApiError(400, "no_images", "Mẫu này không dùng ảnh sản phẩm")
    try:
        return {"ref": keep(db, storage, tv, body.media_id)}
    except huyen_thoai_3d.ImageError as err:
        raise ApiError(err.status, "bad_image", str(err)) from None


@router.get("/{tv_id}/image")
def image(
    tv_id: int,
    ref: str = Query(max_length=300),
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    """A photo the data names (kept for this video, or a sample of the template), for the page's preview."""
    tv = mat_cat_ops.get(db, tv_id)
    named = getattr(template_kinds.get(tv.template_key), "image_file", huyen_thoai_3d.image_file)
    file = named(storage, tv, ref)
    if file is None:
        raise ApiError(404, "file_not_found", "Chưa có file này")
    media_type = {".jpg": "image/jpeg", ".webp": "image/webp"}.get(file.suffix, "image/png")
    return FileResponse(file, media_type=media_type, headers={"Cache-Control": "private, max-age=300"})


@router.get("/{tv_id}/stills/{n}")
def still(
    tv_id: int,
    n: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    stills = mat_cat_ops.get(db, tv_id).stills or []
    return _file(storage, stills[n]["key"] if 0 <= n < len(stills) else None, "image/jpeg")


@router.get("/{tv_id}/draft.mp4")
def draft_video(
    tv_id: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    return _file(storage, mat_cat_ops.get(db, tv_id).draft_key, "video/mp4")


@router.get("/{tv_id}/final.mp4")
def final_video(
    tv_id: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    return _file(storage, mat_cat_ops.get(db, tv_id).final_key, "video/mp4")


class MusicBody(BaseModel):
    track_id: int | None = None  # a Thư viện nhạc track; None: the template's own music


@router.put("/{tv_id}/music")
def set_music(
    tv_id: int,
    body: MusicBody,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    """The episode's background music; a made draft or final gets its sound mixed again (`job_id`), not its frames."""
    tv, job = mat_cat_ops.set_music(db, storage, me, tv_id, body.track_id)
    return {**mat_cat_ops.payload(db, tv), "job_id": job.id if job else None}


@router.get("/{tv_id}/music")
def music_file(
    tv_id: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    return _file(storage, mat_cat_ops.get(db, tv_id).music_key, "audio/mpeg")


@router.get("/{tv_id}/voice")
def voice_file(
    tv_id: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    key = mat_cat_ops.get(db, tv_id).voice_key
    return _file(storage, key, mat_cat.VOICE_TYPES.get((key or "").rsplit(".", 1)[-1], "application/octet-stream"))
