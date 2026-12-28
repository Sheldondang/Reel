"""What a member (the page) or Claude (MCP) does with a "Mặt cắt 2D" video: one place, so both ask the same checks
(mat_cat.py, docs/decisions/2026-12-17-template-video-mat-cat-2d.md)."""

import re
import tempfile
from pathlib import Path
from types import ModuleType

from sqlalchemy import select, update
from sqlalchemy.orm import Session as DbSession

from . import config, huyen_thoai_3d, llm, mat_cat, music_claims, series_kinds, template_kinds, template_qc
from .errors import ApiError
from .models import (
    Job,
    KnowledgeTopic,
    MusicTrack,
    Session,
    TemplateVideoJob,
    TemplateVideoRender,
    TopicPlanItem,
    User,
    Video,
)
from .ownership import ensure_owner
from .storage import DirectoryStorage
from .video_options import OptionError, clean_speed, clean_voice_id

MAX_IDEA = 2000
LIBRARY_PHOTO = re.compile(r"^media:(\d{1,18})$")  # a photo of Kho tư liệu, by its id, in data sent without the page
SCRIPT_STEPS_NEED = {"stills": "ảnh tĩnh", "draft": "bản nháp", "final": "bản cuối"}


def invalid(message: str) -> ApiError:
    return ApiError(422, "invalid_value", message)


def get(db: DbSession, tv_id: int, lock: bool = False) -> TemplateVideoJob:
    tv = db.get(TemplateVideoJob, tv_id, with_for_update=lock)
    if tv is None:
        raise ApiError(404, "template_video_not_found", "Không tìm thấy video mẫu này")
    return tv


def create(
    db: DbSession,
    me: Session,
    topic_id: int,
    idea: str,
    plan_item_id: int | None = None,
    script_json: dict | None = None,
    template_key: str = mat_cat.TEMPLATE_KEY,
    voice: dict | None = None,
    auto: bool = False,
    build_mode: str = "ai",
    storage: DirectoryStorage | None = None,
) -> TemplateVideoJob:
    """Step 1 (spec section 2): the idea, group, plan idea and voice. `auto` ("Tự động") starts the whole run at once,
    from the AI script (or the stills, when a script is given) to Chờ duyệt; see advance. A voice or speed not given
    is the template's own default, as is its music (`storage` keeps the copy)."""
    kind = template_kinds.get(template_key)  # 422 for a template that does not exist
    if build_mode not in template_kinds.build_modes(kind):
        raise invalid("Mẫu này chưa có cách dựng đã chọn")
    topic = db.get(KnowledgeTopic, topic_id)
    if topic is None:
        raise invalid("Hãy chọn nhóm chủ đề")
    idea = (idea or "").strip()
    if not idea and script_json is None:
        raise invalid("Hãy nhập ý tưởng cho video")
    if len(idea) > MAX_IDEA:
        raise invalid(f"Ý tưởng dài quá {MAX_IDEA} ký tự")
    if auto and not idea:
        raise invalid("Chế độ Tự động cần ý tưởng để AI viết kịch bản")
    if plan_item_id is not None:
        item = db.get(TopicPlanItem, plan_item_id)
        if item is None or item.knowledge_topic_id != topic_id:
            raise invalid("Ý tưởng của kế hoạch phải thuộc nhóm chủ đề đã chọn")
    tv = TemplateVideoJob(
        template_key=template_key,
        topic_id=topic_id,
        plan_item_id=plan_item_id,
        idea=idea,
        build_mode=build_mode,
        created_by_id=me.user_id,
    )
    db.add(tv)
    db.flush()
    if script_json is not None:
        save_script(db, tv, script_json, storage)
    set_voice(tv, {**getattr(kind, "DEFAULT_VOICE", {}), **(voice or {})})
    if storage is not None:
        _default_music(db, storage, kind, tv)
    if auto:
        mat_cat.enqueue(db, tv, me.user_id, "script" if script_json is None else "stills", auto=True)
    db.commit()
    return tv


def _default_music(db: DbSession, storage: DirectoryStorage, kind: ModuleType, tv: TemplateVideoJob) -> None:
    """The template's usual track (DEFAULT_MUSIC, by name; the newest of that name). A library without it, or with it
    claimed on YouTube, leaves the episode without music, as before: nothing else is ever picked for the member."""
    name = getattr(kind, "DEFAULT_MUSIC", None)
    if not name:
        return
    named = select(MusicTrack).where(MusicTrack.name == name, MusicTrack.claimed_on_youtube.is_(False))
    track = db.scalar(named.order_by(MusicTrack.id.desc()).limit(1))
    if track is not None and storage.exists(track.storage_key):
        kind.set_music(db, storage, tv, track)


# "Tự động" (spec section 2): each step done queues the next; the draft is skipped and the final render is sent to Chờ
# duyệt. A failed step stops the run where it is (never retried), as does an AI script that fails the checks.
AUTO_NEXT = {"script": "stills", "stills": "voice", "voice": "final"}
AUTO_STEP_NAMES = {"script": "kịch bản", "stills": "ảnh tĩnh", "voice": "giọng đọc", "final": "gửi duyệt"}


def advance(db: DbSession, storage: DirectoryStorage, job: Job) -> None:
    """After a step of an automatic run is done: the next step, or the send to Chờ duyệt after the final render."""
    if not (job.params or {}).get("auto"):
        return
    step = job.params["step"]
    tv = db.get(TemplateVideoJob, job.params["tv"], with_for_update=True)
    if tv is None:
        return
    try:
        kind = template_kinds.get(tv.template_key)
        if step == "script":
            report = kind.validate(tv.script_json, mat_cat.banned_of(db, tv))
            if report["errors"]:
                raise invalid("kịch bản AI viết chưa qua kiểm tra: " + mat_cat.check_message(report))
        if step in AUTO_NEXT:
            mat_cat.enqueue(db, tv, job.created_by_id, AUTO_NEXT[step], auto=True)
            db.commit()
        elif step == "final":
            if template_qc.publish_problem(kind, tv):
                return  # a template with QC rounds waits, finished, for a member to watch it and confirm round 2
            publish(
                db,
                storage,
                Session(user_id=job.created_by_id),
                tv.id,
                "",
                kind.caption_of(tv.script_json or {}),
                [],
                "",
            )
    except ApiError as err:
        db.rollback()
        db.execute(
            update(TemplateVideoJob)
            .where(TemplateVideoJob.id == job.params["tv"])
            .values(status="failed", error=f"Chế độ Tự động dừng ở bước {AUTO_STEP_NAMES[step]}: {err.message}")
        )
        db.commit()


def _with_library_photos(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, script: object) -> object:
    """The data with each "media:<id>" replaced by the copy kept for this video, sized and checked as the page's picker
    does. A template without photos keeps its data as it is."""
    keep = getattr(template_kinds.get(tv.template_key), "keep_image", None)
    if keep is None:
        return script

    def walk(value: object) -> object:
        if isinstance(value, dict):
            return {key: walk(one) for key, one in value.items()}
        if isinstance(value, list):
            return [walk(one) for one in value]
        named = LIBRARY_PHOTO.match(value) if isinstance(value, str) else None
        if named is None:
            return value
        try:
            return keep(db, storage, tv, int(named[1]))
        except huyen_thoai_3d.ImageError as err:
            raise ApiError(err.status, "bad_image", f"{value}: {err}") from None

    return walk(script)


def save_script(db: DbSession, tv: TemplateVideoJob, script: object, storage: DirectoryStorage | None = None) -> dict:
    """Saves a script that passes the checks (else 422 naming the sentence and word); returns the report. With `storage`,
    photos may be named as "media:<id>" of Kho tư liệu."""
    if tv.status in mat_cat.BUSY:
        raise ApiError(409, "template_video_busy", "Video này đang được dựng, hãy đợi xong rồi sửa kịch bản")
    if storage is not None:
        script = _with_library_photos(db, storage, tv, script)
    kind = template_kinds.get(tv.template_key)
    report = kind.validate(script, mat_cat.banned_of(db, tv))
    if report["errors"]:
        raise ApiError(422, "script_invalid", mat_cat.check_message(report))
    tv.script_json = script
    tv.title = (kind.title_of(script) or tv.title or tv.idea)[:300]
    mat_cat.keep_script_version(tv)
    tv.timing_json = None  # a script of other sentences has other times
    return report


def _need_script(db: DbSession, tv: TemplateVideoJob, what: str) -> None:
    if not tv.script_json:
        raise ApiError(409, "no_script", f"Hãy viết kịch bản trước khi dựng {what}")
    report = template_kinds.get(tv.template_key).validate(tv.script_json, mat_cat.banned_of(db, tv))
    if report["errors"]:
        raise ApiError(422, "script_invalid", mat_cat.check_message(report))


def check(db: DbSession, tv: TemplateVideoJob, script: object) -> dict:
    """The page's "Kiểm tra": the checks of a script that is not saved yet, by the video's own template."""
    return template_kinds.get(tv.template_key).validate(script, mat_cat.banned_of(db, tv))


def _automatic_final(db: DbSession, tv: TemplateVideoJob) -> bool:
    """Whether an automatic run of the script as it is now reached the final."""
    run = {"tv": tv.id, "step": "final", "version": tv.script_version, "auto": True}
    found = select(Job.id).where(Job.kind == mat_cat.JOB_KIND, Job.params.contains(run)).limit(1)
    return db.scalar(found) is not None


def queue(
    db: DbSession, me: Session, tv_id: int, step: str, times: list[float] | None = None, voice: dict | None = None
) -> Job:
    """Starts one step; `voice` (voice_id, voice_speed) is what the "voice" step reads with, kept on the video."""
    tv = get(db, tv_id, lock=True)
    if step == "script":
        if not tv.idea:
            raise invalid("Video chưa có ý tưởng để AI viết kịch bản")
    elif step in SCRIPT_STEPS_NEED:
        _need_script(db, tv, SCRIPT_STEPS_NEED[step])
    if step == "voice":
        _need_script(db, tv, "giọng đọc")
        if mat_cat.active_job(db, tv.id) is None:
            set_voice(tv, voice or {})
    if step == "final" and not tv.voice_key:
        how = "tải file giọng đọc lên" if template_kinds.get(tv.template_key).UPLOAD_VOICE else "tạo giọng đọc"
        raise ApiError(409, "no_voice", f"Hãy {how} trước khi dựng bản cuối")
    template_qc.ensure_step(template_kinds.get(tv.template_key), tv, step, _automatic_final(db, tv))
    extra = {}
    if times is not None:
        last = getattr(template_kinds.get(tv.template_key), "PUBLISH_SECONDS", 120)
        if not times or len(times) > 40 or any(not isinstance(t, int | float) or t < 0 or t > last for t in times):
            raise invalid(f"Điểm lấy ảnh phải là các số giây từ 0 đến {last} (tối đa 40 ảnh)")
        extra["times"] = [round(float(t), 2) for t in times]
    job = mat_cat.enqueue(db, tv, me.user_id, step, **extra)
    db.commit()
    return job


def confirm_qc(
    db: DbSession, me: Session, tv_id: int, number: int, report: list[dict] | None = None
) -> TemplateVideoJob:
    """`report`: the round was reviewed by an AI at the member's request (template_qc.confirm)."""
    tv = get(db, tv_id, lock=True)
    if tv.status in mat_cat.BUSY or mat_cat.active_job(db, tv.id) is not None:
        raise ApiError(409, "template_video_busy", "Video này đang được dựng, hãy đợi xong rồi xác nhận")
    template_qc.confirm(template_kinds.get(tv.template_key), tv, number, db.get(User, me.user_id), report)
    db.commit()
    return tv


def set_music(
    db: DbSession, storage: DirectoryStorage, me: Session, tv_id: int, track_id: int | None
) -> tuple[TemplateVideoJob, Job | None]:
    """The episode's background music from Thư viện nhạc (None: the template's own). A video that already has a draft
    or a final gets its sound mixed again at once (the `music` step), its frames kept. Refused while a step runs, and
    once the video is sent to Chờ duyệt (that copy would keep the old sound)."""
    tv = get(db, tv_id, lock=True)
    kind = template_kinds.get(tv.template_key)
    if not getattr(kind, "MUSIC", False):
        raise ApiError(400, "no_music", "Mẫu này chưa chọn được nhạc nền")
    if tv.status in mat_cat.BUSY or mat_cat.active_job(db, tv.id) is not None:
        raise ApiError(409, "template_video_busy", "Video này đang được dựng, hãy đợi xong rồi đổi nhạc")
    if tv.status == "published":
        raise ApiError(
            409, "template_video_published", "Video đã gửi duyệt: đổi nhạc ở màn Video, hoặc sửa dữ liệu rồi dựng lại"
        )
    # A worker still on the code before music would fail the remix and render the template's own music.
    mat_cat.ensure_worker_runs(db, tv, "music")
    track = None
    if track_id is not None:
        track = db.get(MusicTrack, track_id)
        if track is None or not storage.exists(track.storage_key):
            raise ApiError(404, "track_not_found", "Không tìm thấy bài nhạc (có thể đã bị xóa)")
        music_claims.ensure_usable(track)
    kind.set_music(db, storage, tv, track)
    job = None
    if (tv.draft_key and storage.exists(tv.draft_key)) or (tv.final_key and storage.exists(tv.final_key)):
        job = mat_cat.enqueue(db, tv, me.user_id, "music")
    db.commit()
    return tv, job


def set_voice(tv: TemplateVideoJob, fields: dict) -> None:
    """The voice and speed chosen for the video (spec section 2, step 5): only the fields given change; an empty voice
    goes back to the group's voice and a speed of 1 to normal. Refused while a step runs."""
    if not fields:
        return
    if tv.status in mat_cat.BUSY:
        raise ApiError(409, "template_video_busy", "Video này đang được dựng, hãy đợi xong rồi đổi giọng")
    try:
        if "voice_id" in fields:
            tv.voice_id = clean_voice_id(fields["voice_id"] or "") or None
        if "voice_speed" in fields:
            speed = clean_speed(1.0 if fields["voice_speed"] is None else fields["voice_speed"])
            tv.voice_speed = None if speed == 1.0 else speed
    except OptionError as err:
        raise invalid(str(err)) from None


def cost(db: DbSession, storage: DirectoryStorage, tv_id: int, fields: dict) -> dict:
    """What "AI viết kịch bản" and "Tạo giọng" would cost, asked before either is pressed (spec section 9). `fields`
    (voice_id, voice_speed) is the voice picked on the page, checked like set_voice but not kept."""
    tv = get(db, tv_id)
    try:
        voice_id = None if fields.get("voice_id") is None else clean_voice_id(fields["voice_id"])
        speed = None if fields.get("voice_speed") is None else clean_speed(fields["voice_speed"])
    except OptionError as err:
        raise invalid(str(err)) from None
    target = llm.active_target(db)
    return {
        "script": {
            "ai": llm.label(target.provider, target.model),
            "free": not llm.BY_ID[target.provider].needs_key,
            "local": target.kind == llm.LOCAL,
        },
        "voice": mat_cat.voice_cost(db, storage, tv, voice_id, speed) if tv.script_json else None,
    }


def voice_text(tv: TemplateVideoJob) -> str:
    if not tv.script_json:
        raise ApiError(409, "no_script", "Video chưa có kịch bản")
    return "\n".join(template_kinds.get(tv.template_key).voice_lines(tv.script_json)) + "\n"


def attach_voice(db: DbSession, storage: DirectoryStorage, me: Session, tv_id: int, data: bytes, extension: str) -> Job:
    """Keeps the uploaded voice and queues the step that finds where each sentence is in it (the same matching as
    the final render, so what the page shows is what the render will use)."""
    tv = get(db, tv_id, lock=True)
    _no_upload_for(tv)
    _need_script(db, tv, "bản cuối")
    if extension not in mat_cat.VOICE_TYPES:
        raise ApiError(415, "invalid_voice", "Chỉ nhận file giọng .wav hoặc .mp3")
    if not data:
        raise ApiError(422, "invalid_voice", "File giọng đọc rỗng")
    if len(data) > mat_cat.MAX_VOICE_BYTES:
        raise ApiError(413, "file_too_large", "File giọng quá 50 MB")
    if mat_cat.active_job(db, tv.id) is not None:
        raise ApiError(409, "template_video_busy", "Video này đang được dựng, hãy đợi xong rồi thử lại")
    old = tv.voice_key
    key = f"template-videos/{tv.id}/voice-{tv.script_version}-{len(data)}.{extension}"
    storage.save_bytes(key, data)
    if old and old != key:
        storage.delete(old)
    tv.voice_key, tv.timing_json, tv.final_key = key, None, None
    job = mat_cat.enqueue(db, tv, me.user_id, "timing")
    db.commit()
    return job


def _no_upload_for(tv: TemplateVideoJob) -> None:
    """A template that reads one line per scene cannot take one voice file for the whole video."""
    if not template_kinds.get(tv.template_key).UPLOAD_VOICE:
        raise ApiError(
            409,
            "voice_not_uploadable",
            "Mẫu này đọc giọng từng cảnh bằng giọng của Studio, không nhận file giọng tải lên: hãy bấm Tạo giọng",
        )


def save_timing(db: DbSession, tv_id: int, timing: object) -> TemplateVideoJob:
    tv = get(db, tv_id, lock=True)
    _no_upload_for(tv)
    if tv.status in mat_cat.BUSY:
        raise ApiError(409, "template_video_busy", "Video này đang được dựng, hãy đợi xong rồi sửa")
    count = mat_cat.item_count(tv.script_json or {})
    if not isinstance(timing, list) or len(timing) != count:
        raise invalid(f"Cần đúng {count} cặp thời gian, mỗi câu một cặp [bắt đầu, kết thúc]")
    previous_end = 0.0
    clean = []
    for n, pair in enumerate(timing, start=1):
        if not (isinstance(pair, list) and len(pair) == 2 and all(isinstance(x, int | float) for x in pair)):
            raise invalid(f"Câu {n}: thời gian phải là [bắt đầu, kết thúc] tính bằng giây")
        start, end = float(pair[0]), float(pair[1])
        if start < 0 or end <= start or end > 600:
            raise invalid(f"Câu {n}: kết thúc phải sau bắt đầu (0 đến 600 giây)")
        if start < previous_end - 0.001:
            raise invalid(f"Câu {n}: bắt đầu trước khi câu trước kết thúc")
        previous_end = end
        clean.append([round(start, 3), round(end, 3)])
    tv.timing_json, tv.final_key = clean, None
    tv.status = mat_cat.settled(tv)
    db.commit()
    return tv


def publish(
    db: DbSession,
    storage: DirectoryStorage,
    me: Session,
    tv_id: int,
    title: str,
    caption: str,
    hashtags: list[str],
    pinned_comment_text: str,
) -> tuple[Video, bool]:
    """The "MP4 tải lên" video of the final render, waiting in Chờ duyệt; `True` when it was made by an earlier call.
    The key is the video's id and the script's version: asking again for the same one never makes a second video."""
    tv = get(db, tv_id, lock=True)
    if tv.video_id is not None and tv.published_version == tv.script_version:
        video = db.get(Video, tv.video_id)
        if video is not None:
            return video, True
    if not tv.final_key or not storage.exists(tv.final_key) or tv.status not in ("final_ready", "published"):
        raise ApiError(409, "no_final", "Hãy dựng bản cuối trước khi gửi duyệt")
    if problem := template_qc.publish_problem(template_kinds.get(tv.template_key), tv):
        raise ApiError(409, "qc_not_passed", problem)
    from .routes_video_upload import UploadFields, create_from_path

    cover_at = template_kinds.cover_second(template_kinds.get(tv.template_key), tv.timeline_json)
    left = template_qc.unchecked(tv)
    note = f"Video mẫu {template_kinds.get(tv.template_key).TEMPLATE_NAME} #{tv.id}"

    fields = UploadFields(
        knowledge_topic_id=tv.topic_id,
        plan_item_id=tv.plan_item_id,
        title=(title or tv.title or tv.idea)[:300] or None,
        caption=caption,
        hashtags=hashtags,
        pinned_comment_text=pinned_comment_text,
        upload_note=note + (f". AI QC, người duyệt cần kiểm: {'; '.join(left)}" if left else ""),
        idempotency_key=f"{series_kinds.TEMPLATE_UPLOAD_KEY}{tv.id}-v{tv.script_version}",
        **({"thumbnail_at_s": cover_at} if cover_at is not None else {}),
    )
    with tempfile.TemporaryDirectory(prefix="matcat_publish_") as folder:
        copy = Path(folder) / "upload.mp4"
        storage.copy_to(tv.final_key, copy)
        try:
            longest = getattr(template_kinds.get(tv.template_key), "PUBLISH_SECONDS", None)
            video = create_from_path(db, storage, me, copy, fields, via="", max_seconds=longest)
        except ApiError:
            db.rollback()
            raise
    tv = get(db, tv_id, lock=True)
    if cover_at is not None:
        video.source_mp4 = {
            **(video.source_mp4 or {}),
            "cover_at": cover_at,
        }  # what the platforms get (videos.motion_cover_second)
    tv.video_id, tv.published_version, tv.status = video.id, tv.script_version, "published"
    db.commit()
    return video, False


def delete(db: DbSession, storage: DirectoryStorage, me: Session, tv_id: int) -> None:
    """Only its maker deletes it, with its script, voice and renders. The video it was sent as stays (it has its own
    copy of the MP4)."""
    tv = get(db, tv_id, lock=True)
    ensure_owner(tv.created_by_id, me.user_id, "video mẫu này")
    if tv.status in mat_cat.BUSY or mat_cat.active_job(db, tv.id) is not None:
        raise ApiError(409, "template_video_busy", "Video này đang được dựng, hãy đợi xong rồi xoá")
    db.delete(tv)
    db.commit()
    storage.delete_prefix(f"template-videos/{tv_id}")


# ---------- what the page and MCP read ----------


def _url(tv: TemplateVideoJob, what: str) -> str:
    return f"/api/template-videos/{tv.id}/{what}"


def payload(db: DbSession, tv: TemplateVideoJob, detail: bool = True) -> dict:
    topic = db.get(KnowledgeTopic, tv.topic_id)
    active = mat_cat.active_job(db, tv.id)
    kind = template_kinds.get(tv.template_key)
    out = {
        "id": tv.id,
        "template_key": tv.template_key,
        "template_name": kind.TEMPLATE_NAME,
        "upload_voice": kind.UPLOAD_VOICE,
        "topic_id": tv.topic_id,
        "topic_name": topic.name if topic else "",
        "plan_item_id": tv.plan_item_id,
        "idea": tv.idea,
        "build_mode": tv.build_mode,
        "title": tv.title,
        "status": tv.status,
        "error": tv.error,
        "script_version": tv.script_version,
        "has_script": bool(tv.script_json),
        "has_voice": bool(tv.voice_key),
        "video_id": tv.video_id,
        "created_by_id": tv.created_by_id,
        "created_at": tv.created_at.isoformat(),
        "updated_at": tv.updated_at.isoformat(),
        "job_run_id": active.id if active else None,
        "auto": bool(active and (active.params or {}).get("auto")),
        "step": active.params.get("step") if active else None,
        "progress": (active.params or {}).get("progress") if active and active.status == "running" else None,
        # "ready": packed, waiting for a render machine; "taken": a machine is rendering it (render_nodes.py).
        "node_stage": active.node_stage if active and active.status == "running" else None,
        "stills": [
            {"t": s["t"], "url": _url(tv, f"stills/{n}") + f"?v={tv.script_version}"}
            for n, s in enumerate(tv.stills or [])
        ],
        # `v` is the file's own name: a sound mixed again with new music is a new file, never the cached one.
        "draft_url": _url(tv, "draft.mp4") + f"?v={tv.draft_key.rsplit('/', 1)[-1]}" if tv.draft_key else None,
        "final_url": _url(tv, "final.mp4") + f"?v={tv.final_key.rsplit('/', 1)[-1]}" if tv.final_key else None,
        "voice_url": _url(tv, "voice") if tv.voice_key else None,
        # The episode's background music (a template with MUSIC): None plays the template's own.
        "music_choice": getattr(kind, "MUSIC", False),
        "own_music": getattr(kind, "OWN_MUSIC", False),
        "music": {"name": tv.music_name, "url": _url(tv, "music") + f"?k={tv.music_key.rsplit('/', 1)[-1]}"}
        if tv.music_key
        else None,
        "voice_id": tv.voice_id,
        "voice_speed": tv.voice_speed or 1.0,
        "voice_used": mat_cat.job_voice(db, tv)[0] or config.voice_id(),
        # One voice file matched to the sentences: [[start, end], ...]; a template that reads a line per scene keeps what
        # each line read instead: [{scene, seconds}, ...].
        "timing": tv.timing_json if kind.UPLOAD_VOICE else None,
        "scene_voice": None
        if kind.UPLOAD_VOICE
        else [{"scene": line["scene"], "seconds": line["seconds"]} for line in tv.timing_json or []],
        "timeline": tv.timeline_json,
        "sentence_count": kind.item_count(tv.script_json or {}),
    }
    if detail:
        out["script_json"] = tv.script_json
        out["qc"] = template_qc.state(kind, tv)
        out["checks"] = kind.validate(tv.script_json, mat_cat.banned_of(db, tv)) if tv.script_json else None
        renders = db.scalars(
            select(TemplateVideoRender)
            .where(TemplateVideoRender.job_id == tv.id)
            .order_by(TemplateVideoRender.id.desc())
            .limit(10)
        ).all()
        out["renders"] = [
            {
                "id": r.id,
                "kind": r.kind,
                "script_version": r.script_version,
                "started_at": r.started_at.isoformat(),
                "duration_s": r.duration_s,
                "ok": r.ok,
                "log": r.log if r.ok is False else "",
            }
            for r in renders
        ]
    return out


def listing(db: DbSession, topic_id: int | None = None, limit: int = 50) -> list[dict]:
    query = select(TemplateVideoJob).order_by(TemplateVideoJob.id.desc()).limit(limit)
    if topic_id is not None:
        query = query.where(TemplateVideoJob.topic_id == topic_id)
    return [payload(db, tv, detail=False) for tv in db.scalars(query)]
