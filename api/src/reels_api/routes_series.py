"""The series catalog's screen ("Series", docs/decisions/2026-12-14-series-complete.md): the series with their next
episode, what a member may change on one (on or off, first episode number, survey, caption template, hashtags, weekdays)
and its "Câu hỏi chờ". The video side is MCP (mcp_server.py); nothing here posts or answers anything."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from . import routes_videos, script_text, series, series_look, series_questions
from .db import get_db
from .errors import ApiError
from .models import KnowledgeTopic, Session
from .sessions import current_member
from .storage import DirectoryStorage, get_storage

router = APIRouter(prefix="/api/series")

MAX_TEXT = 500


class SeriesPatch(BaseModel):
    active: bool | None = None
    episode_start: int | None = None
    survey_default: str | None = None
    caption_template: str | None = None
    hashtags: list[str] | None = None
    weekdays: list[int] | None = None


class PromoteBody(BaseModel):
    knowledge_topic_id: int
    day: int | None = None


@router.get("")
def list_series(me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    rows = series.listing(db)
    for item in rows:
        if not item.get("external"):
            spec = series.definition(series.row_of(db, item["code"]))
            item |= {
                "survey_default": spec["survey_default"],
                "caption_template": spec["caption_template"],
                "hashtags": spec["hashtags"],
                "title_example": spec["title_example"],
                "comment_harvest": spec["comment_harvest"],
                "episode_start": series.row_of(db, item["code"]).episode_start,
            }
    topics = [
        {"id": topic.id, "name": topic.name}
        for topic in db.scalars(select(KnowledgeTopic).order_by(KnowledgeTopic.name))
    ]
    return {"series": rows, "week": series.schedule(), "topics": topics}


@router.patch("/{code}")
def patch_series(
    code: str, body: SeriesPatch, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    row = series.row_of(db, code)
    fields = body.model_fields_set
    if "active" in fields and body.active is not None:
        row.active = body.active
    if "episode_start" in fields and body.episode_start is not None:
        if not 1 <= body.episode_start <= 9999:
            raise series.invalid("Số tập đầu phải từ 1 đến 9999")
        row.episode_start = body.episode_start
    changes = {}
    for name in ("survey_default", "caption_template"):
        value = getattr(body, name)
        if name in fields and value is not None:
            if not value.strip() or len(value) > MAX_TEXT:
                raise series.invalid(f"“{name}” không được để trống và tối đa {MAX_TEXT} ký tự")
            changes[name] = value.strip()
    if "hashtags" in fields and body.hashtags is not None:
        tags = [tag.strip() for tag in body.hashtags if tag.strip()]
        if not tags or any(not tag.startswith("#") or len(tag) > 50 for tag in tags):
            raise series.invalid("Hashtag phải bắt đầu bằng # và không dài quá 50 ký tự")
        changes["hashtags"] = tags
    if "weekdays" in fields and body.weekdays is not None:
        if any(day not in range(1, 8) for day in body.weekdays):
            raise series.invalid("Thứ phải từ 1 (thứ 2) đến 7 (chủ nhật)")
        changes["weekdays"] = sorted(set(body.weekdays))
    row.overrides = {**(row.overrides or {}), **changes}
    db.commit()
    return series.summary(db, row)


@router.get("/{code}/questions")
def questions(code: str, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    series.row_of(db, code)
    return {"questions": [series_questions.payload(q) for q in series_questions.pending(db, code)]}


@router.post("/{code}/questions/harvest")
def harvest(code: str, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    found = series_questions.gather(db, code)
    db.commit()
    return {"questions": [series_questions.payload(q) for q in found]}


@router.post("/questions/{question_id}/promote")
def promote(
    question_id: int, body: PromoteBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    question, idea = series_questions.promote(db, me, question_id, body.knowledge_topic_id, body.day)
    db.commit()
    return {"question": series_questions.payload(question), "idea": idea}


class NewSeriesVideoBody(BaseModel):
    knowledge_topic_id: int | None = None
    series_data: dict
    script: str
    source_note: str = ""


@router.get("/{code}")
def get_series(code: str, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    """One series whole (frame, data schema, writing guide) for the "Tạo video" form, with the groups to pick from."""
    if code in series.EXTERNAL:
        raise ApiError(404, "series_not_found", "Loại video này tạo ở màn hình riêng")
    return {
        **series.full(db, code),
        "topics": [{"id": t.id, "name": t.name} for t in db.scalars(select(KnowledgeTopic))],
    }


@router.post("/{code}/videos", status_code=201)
def create_series_video(
    code: str,
    body: NewSeriesVideoBody,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    """A new video of the series from its data and a "Tự viết" script (the first block is the title), as MCP's
    `create_video_from_series` makes it; the data is checked first, so a wrong one makes nothing."""
    row = series.row_of(db, code)
    group = db.get(KnowledgeTopic, body.knowledge_topic_id or row.knowledge_topic_id or 0)
    if group is None:
        raise ApiError(422, "invalid_value", "Hãy chọn nhóm chủ đề")
    blocks = script_text.parse_script(script_text.normalise(body.script).strip())
    if not blocks:
        raise ApiError(
            422, "invalid_value", "Hãy nhập kịch bản: khối đầu là tiêu đề, mỗi cảnh cách nhau một dòng trống"
        )
    title, content = blocks[0], blocks[1:]
    if problem := script_text.too_many(len(content)):
        raise ApiError(422, "invalid_value", problem)
    video, warnings = series.make(
        db, storage, me, row, group, body.series_data, (title, content), None, body.source_note, "", ""
    )
    return {**routes_videos._saved(db, video), "episode_no": video.episode_no, "series_warnings": warnings}


@router.post("/videos/{video_id}/look")
def apply_look(
    video_id: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    """Gives the video its moving look (the same as MCP's `apply_series_look`): one "Cảnh động" per scene, queued one
    after another by the worker."""
    made = series_look.apply(db, storage, me, video_id)
    return {**routes_videos._saved(db, routes_videos.lock_video(db, video_id)), **made}
