""" "Đăng lên N nền tảng": one press posts a video to several platforms (docs/decisions/2026-12-25-post-round-on-server.md).

A video runs one job at a time, so the platforms go one after another. The ones still to go are kept here, in the `params`
of the round's newest job, and the worker sends the next once that job has ended: closing the page stops nothing. A
platform that is refused or fails never holds back the others."""

import logging
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession
from sqlalchemy.orm import sessionmaker

from . import routes_instagram, routes_tiktok, routes_videos, routes_youtube
from .db import get_db
from .errors import ApiError
from .models import Job, Session, User, Video
from .sessions import current_member
from .videos import POST_ROUND, active_job, ensure_unlocked, lock_video, video_payload

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api")

# What a platform says while it is being sent: it stays when the worker is cut off right then. It is not sent again by
# itself, since it may be out already.
UNKNOWN = "Chưa rõ đã gửi hay chưa, hãy kiểm tra trên nền tảng trước khi đăng lại"
# The kinds of job a round's steps make.
KINDS = ("publish", "tiktok_publish", "youtube_publish", "ig_publish")


class FacebookStep(BaseModel):
    platform: Literal["facebook"]
    body: routes_videos.PublishBody


class TikTokStep(BaseModel):
    platform: Literal["tiktok"]
    body: routes_tiktok.PublishBody


class YouTubeStep(BaseModel):
    platform: Literal["youtube"]
    body: routes_youtube.UploadBody


class InstagramStep(BaseModel):
    platform: Literal["instagram"]
    body: routes_instagram.PublishBody


Step = Annotated[FacebookStep | TikTokStep | YouTubeStep | InstagramStep, Field(discriminator="platform")]


class RoundBody(BaseModel):
    steps: list[Step] = Field(min_length=1, max_length=4)


class _Stored(BaseModel):
    step: Step


SEND = {
    "facebook": routes_videos.publish,
    "tiktok": routes_tiktok.publish,
    "youtube": routes_youtube.upload,
    "instagram": routes_instagram.publish,
}


@router.post("/videos/{video_id}/post-round", status_code=201)
def start(
    video_id: int, body: RoundBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)
) -> dict:
    """Sends the first platform now and leaves the others to the worker; the video's `post_round` tells how it goes.
    `outcomes` is for a round no platform of which made a job (all refused, or an Instagram post only set for later)."""
    steps = [step.model_dump(mode="json") for step in body.steps]
    if len({step["platform"] for step in steps}) != len(steps):
        raise ApiError(422, "invalid_value", "Mỗi nền tảng chỉ chọn một lần")
    video = lock_video(db, video_id)
    ensure_unlocked(db, video)
    state = {"id": uuid4().hex, "left": steps, "settled": []}
    _send_next(db, video_id, me.user_id, state, None)
    return {"video": video_payload(db, db.get(Video, video_id)), "round_id": state["id"], "outcomes": state["settled"]}


def _scheduled(step: dict) -> bool:
    return step["platform"] in ("facebook", "instagram") and step["body"].get("scheduled_at") is not None


def _settled(step: dict, error: str | None) -> dict:
    return {
        "platform": step["platform"],
        "ok": error is None,
        "scheduled": error is None and _scheduled(step),
        "error": error,
    }


def _keep(db: DbSession, holder: Job | None, state: dict) -> None:
    if holder is not None:
        holder.params = {**(holder.params or {}), POST_ROUND: {**state}}
        db.commit()


def _send_next(db: DbSession, video_id: int, user_id: int, state: dict, holder: Job | None) -> None:
    """Sends the platforms left until one has a job to wait for. `holder` is the round's job that just ended; the new job
    takes the round over from it."""
    me = Session(user_id=user_id)  # as auto_approve.py posts for a member
    while state["left"]:
        step, *left = state["left"]
        before = state["settled"]
        # Off the list before it is sent: a cut right after never posts it twice.
        state |= {"left": left, "settled": [*before, _settled(step, UNKNOWN)]}
        _keep(db, holder, state)
        try:
            SEND[step["platform"]](video_id, _Stored(step=step).step.body, me, db)
        except (ApiError, ValidationError) as err:
            db.rollback()
            error = err.message if isinstance(err, ApiError) else "Dữ liệu đăng không hợp lệ"
            state |= {"settled": [*before, _settled(step, error)]}
            _keep(db, holder, state)
            continue
        job = active_job(db, video_id)
        if job is None:  # an Instagram post set for later has no job yet
            state |= {"settled": [*before, _settled(step, None)]}
            _keep(db, holder, state)
            continue
        if holder is not None:
            holder.params = {**holder.params, POST_ROUND: {**state, "left": [], "settled": before}}
        job.params = {
            **(job.params or {}),
            POST_ROUND: {
                "id": state["id"],
                "earlier": before if holder is None else [],  # refused before the round had a job to say so
                "sent": _settled(step, None),
                "left": left,
                "settled": [],
            },
        }
        db.commit()
        return


def send_due(factory: sessionmaker) -> None:
    """The worker's round: each ended job that still has platforms left hands over to the next one. A video busy with another
    job waits for a later round. An error here must not stop the queue."""
    try:
        with factory() as db:
            ended = db.execute(
                select(Job.id, Job.video_id)
                .where(
                    Job.kind.in_(KINDS),
                    Job.status.in_(("done", "failed", "cancelled")),
                    Job.params[POST_ROUND]["left"].as_string() != "[]",
                )
                .order_by(Job.id)
            ).all()
    except Exception:
        log.exception("Could not read the post rounds")
        return
    for job_id, video_id in ended:
        try:
            with factory() as db:
                lock_video(db, video_id)
                holder = db.get(Job, job_id)
                if active_job(db, video_id) is not None:
                    continue
                state = dict(holder.params[POST_ROUND])
                maker = db.get(User, holder.created_by_id)
                if maker is None or not maker.is_active:
                    error = "Tài khoản người đăng đã ngừng dùng"
                    state |= {"left": [], "settled": [*state["settled"], *(_settled(s, error) for s in state["left"])]}
                    _keep(db, holder, state)
                    continue
                _send_next(db, video_id, holder.created_by_id, state, holder)
        except Exception:
            log.exception("Could not send the next platform after job %s", job_id)
