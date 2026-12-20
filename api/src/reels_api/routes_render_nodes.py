"""Render machines (render_nodes.py): members manage them on Cài đặt › Máy render, and a machine works the queue.

Member endpoints use the login cookie like every page. A machine's endpoints (/api/node/...) take its token as a
bearer instead, never a cookie, and only touch the job that machine took; main.py lets them through the Origin check
because no browser sends them.
"""

import math
import tempfile
import unicodedata
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session as DbSession

from . import auto_approve, buildpc_jobs, claude_local, edit_log, mat_cat, motion, render_nodes, review
from .db import get_db
from .errors import ApiError
from .models import AppSetting, Job, RenderNode, Session, Video
from .ownership import ensure_owner
from .security import hash_session_token, new_session_token
from .sessions import current_member, now
from .storage import DirectoryStorage, get_storage

router = APIRouter()

MAX_OUTPUT_BYTES = 95 * 1024 * 1024  # under Cloudflare's 100 MB request limit in front of the api
MAX_DETAIL = 4000
MAX_ANSWER = 200_000


class NodeBody(BaseModel):
    name: str


class SettingBody(BaseModel):
    enabled: bool


class DoneBody(BaseModel):
    seconds: float
    elapsed: float
    qc: dict | None = None
    # A "Video mẫu" render: render.mjs's TIMELINE and the end of its output, for the video's render log.
    timeline: dict | None = None
    log: str = Field("", max_length=MAX_DETAIL)


class ClaimBody(BaseModel):
    # The job kinds this machine renders; a machine on code from before "Video mẫu" names none.
    kinds: list[str] | None = None


class FailBody(BaseModel):
    error: str
    detail: str = ""


class WrittenBody(BaseModel):
    answer: str = Field(max_length=MAX_ANSWER)


def node_payload(node: RenderNode) -> dict:
    seen = node.last_seen_at
    return {
        "id": node.id,
        "name": node.name,
        "created_by": node.created_by.name,
        "created_by_id": node.created_by_id,
        "created_at": node.created_at.isoformat(),
        "last_seen_at": seen.isoformat() if seen else None,
        "online": bool(seen and now() - seen < render_nodes.ONLINE),
        # Listening for "Claude trên máy" (`node --claude`) and "Gemini trên máy" (`node --gemini`).
        "claude": bool(node.claude_seen_at and now() - node.claude_seen_at < claude_local.ONLINE),
        "gemini": bool(node.gemini_seen_at and now() - node.gemini_seen_at < claude_local.ONLINE),
    }


def overview(db: DbSession) -> dict:
    waiting = db.scalar(select(func.count()).where(Job.status == "running", Job.node_stage.is_not(None)))
    nodes = db.scalars(select(RenderNode).order_by(RenderNode.id)).all()
    return {"enabled": render_nodes.enabled(db), "waiting": waiting, "nodes": [node_payload(n) for n in nodes]}


def _log(db: DbSession, me: Session, action: str, changes: dict) -> None:
    """ "Lịch sử" of Máy render: the team's one card, its mode and the machines added and removed (never a token)."""
    edit_log.record(db, edit_log.RENDER, 1, action, me.user_id, label="Máy render", changes=changes)


@router.get("/api/render-nodes")
def list_nodes(me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    return overview(db)


@router.post("/api/render-nodes", status_code=201)
def add_node(body: NodeBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    """A new machine and its token, shown only in this answer (stored hashed, like session tokens)."""
    name = " ".join(unicodedata.normalize("NFC", body.name).split())
    if not 1 <= len(name) <= 60:
        raise ApiError(422, "invalid_value", "Tên máy từ 1 đến 60 ký tự")
    token = new_session_token()
    node = RenderNode(name=name, token_hash=hash_session_token(token), created_by_id=me.user_id)
    db.add(node)
    _log(db, me, "create", {"machine": {"old": None, "new": name}})
    db.commit()
    return {"node": node_payload(node), "token": token}


@router.delete("/api/render-nodes/{node_id}")
def delete_node(node_id: int, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    node = db.get(RenderNode, node_id)
    if node is None:
        raise ApiError(404, "node_not_found", "Không tìm thấy máy render")
    ensure_owner(node.created_by_id, me.user_id, "máy render này")
    # Its job, if any, goes back to the queue for another machine.
    for job in db.scalars(select(Job).where(Job.node_id == node.id, Job.node_stage == "taken")):
        job.node_stage, job.node_id, job.node_seen_at = "ready", None, None
    _log(db, me, "delete", {"machine": {"old": node.name, "new": None}})
    db.delete(node)
    db.commit()
    return overview(db)


@router.put("/api/render-nodes/setting")
def set_enabled(body: SettingBody, me: Session = Depends(current_member), db: DbSession = Depends(get_db)) -> dict:
    """On: renders and motion scenes wait for a render machine. Off: the VPS worker renders them again; jobs already
    waiting stay for a machine (cancel and render again to have the VPS do one)."""
    was = render_nodes.enabled(db)
    row = db.get(AppSetting, render_nodes.SETTING)
    if row is None:
        row = AppSetting(key=render_nodes.SETTING)
        db.add(row)
    row.value, row.updated_by_id = body.enabled, me.user_id
    if was != body.enabled:
        _log(db, me, "update", {"enabled": {"old": was, "new": body.enabled}})
    db.commit()
    return overview(db)


# --- What a render machine calls, with its token ---


def _node_by_token(request: Request, db: DbSession) -> RenderNode:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    node = None
    if scheme.lower() == "bearer" and token:
        node = db.scalar(select(RenderNode).where(RenderNode.token_hash == hash_session_token(token.strip())))
    if node is None:
        raise ApiError(401, "node_unauthorized", "Token máy render không đúng hoặc máy đã bị xoá")
    return node


def current_node(request: Request, db: DbSession = Depends(get_db)) -> RenderNode:
    node = _node_by_token(request, db)
    node.last_seen_at = now()
    return node


def writing_node(request: Request, db: DbSession = Depends(get_db)) -> RenderNode:
    """A machine asking for writing work: it counts as listening for Claude or Gemini (claude_seen_at, gemini_seen_at),
    not as rendering, so a machine run with --no-render never holds back the render queue's "no machine" warning."""
    return _node_by_token(request, db)


def _taken(db: DbSession, node: RenderNode, job_id: int) -> Job:
    job = db.scalar(select(Job).where(Job.id == job_id).with_for_update())
    if job is None or job.status != "running" or job.node_stage != "taken" or job.node_id != node.id:
        raise ApiError(409, "job_not_yours", "Job này không còn giao cho máy này (đã huỷ, xong hoặc giao lại)")
    job.node_seen_at = now()
    return job


@router.post("/api/node/claim")
def claim(
    body: ClaimBody | None = None, node: RenderNode = Depends(current_node), db: DbSession = Depends(get_db)
) -> dict:
    kinds = tuple(k for k in (body.kinds if body and body.kinds else ()) if k in render_nodes.MACHINE_KINDS)
    job = render_nodes.claim(db, node.id, kinds or render_nodes.KINDS)
    return {"job_id": job.id, "kind": job.kind} if job else {"job_id": None}


@router.get("/api/node/jobs/{job_id}/bundle")
def bundle(
    job_id: int,
    node: RenderNode = Depends(current_node),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    _taken(db, node, job_id)
    db.commit()
    return FileResponse(storage.path(render_nodes.bundle_key(job_id)), media_type="application/zip")


@router.post("/api/node/jobs/{job_id}/heartbeat")
def heartbeat(job_id: int, node: RenderNode = Depends(current_node), db: DbSession = Depends(get_db)) -> dict:
    _taken(db, node, job_id)
    db.commit()
    return {"ok": True}


@router.put("/api/node/jobs/{job_id}/output")
async def output(
    job_id: int,
    request: Request,
    node: RenderNode = Depends(current_node),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    """The rendered MP4 as the raw request body, kept until `done` saves it."""
    _taken(db, node, job_id)
    db.commit()
    with tempfile.TemporaryDirectory(prefix="reels_node_") as raw:
        target = Path(raw) / "output.mp4"
        size = 0
        with open(target, "wb") as file:
            async for chunk in request.stream():
                size += len(chunk)
                if size > MAX_OUTPUT_BYTES:
                    raise ApiError(413, "file_too_large", "MP4 quá 95 MB")
                file.write(chunk)
        storage.save_file(render_nodes.output_key(job_id), target)
    return {"ok": True, "bytes": size}


def _finish(db: DbSession, job: Job, status: str, error: str | None = None, detail: str | None = None) -> None:
    job.status, job.finished_at, job.error, job.error_detail = status, now(), error, detail or None
    job.node_stage = None
    db.commit()


@router.post("/api/node/jobs/{job_id}/done")
def done(
    job_id: int,
    body: DoneBody,
    node: RenderNode = Depends(current_node),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    from .jobs import save_render

    job = _taken(db, node, job_id)
    key = render_nodes.output_key(job_id)
    if not storage.exists(key):
        raise ApiError(409, "no_output", "Chưa nhận được MP4 của job này")
    if not (math.isfinite(body.seconds) and body.seconds > 0 and math.isfinite(body.elapsed)):
        raise ApiError(422, "invalid_value", "Số giây không hợp lệ")
    if job.kind == mat_cat.JOB_KIND:
        return _template_done(db, storage, node, job, body)
    with tempfile.TemporaryDirectory(prefix="reels_node_") as raw:
        made = storage.copy_to(key, Path(raw) / "output.mp4")
        try:
            if job.kind == "render":
                manifest = render_nodes.manifest_of(storage, job_id)
                video = db.get(Video, job.video_id)
                save_render(db, storage, video, made, body.seconds, body.elapsed, body.qc, manifest["signature"])
            else:
                motion.attach(db, storage, job, made)
        except motion.MotionError as err:
            db.rollback()
            job = _taken(db, node, job_id)
            _finish(db, job, "failed", err.message, err.detail)
            motion.fail_pending(db, job)
            render_nodes.clean(storage, job_id)
            return {"ok": False, "error": err.message}
    job = db.get(Job, job_id)
    _finish(db, job, "done")
    render_nodes.clean(storage, job_id)
    if job.kind == "render":
        review.after_render(db, job.video_id)
        auto_approve.settle(db, job.video_id)
    if job.kind == "motion":
        buildpc_jobs.after_job(db, job, storage)
    return {"ok": True}


def _template_done(db: DbSession, storage: DirectoryStorage, node: RenderNode, job: Job, body: DoneBody) -> dict:
    """A "Video mẫu" step a machine rendered: saved as the video's draft or final, then "Tự động" goes on."""
    from .jobs import _advance_template_video

    job_id = job.id
    with tempfile.TemporaryDirectory(prefix="reels_node_") as raw:
        made = storage.copy_to(render_nodes.output_key(job_id), Path(raw) / "output.mp4")
        try:
            mat_cat.node_done(db, storage, job, made, body.model_dump(), node.name)
        except mat_cat.MatCatError as err:
            db.rollback()
            job = _taken(db, node, job_id)
            mat_cat.node_failed(db, job, err.message, err.detail, node.name)
            _finish(db, job, "failed", err.message, err.detail)
            render_nodes.clean(storage, job_id)
            return {"ok": False, "error": err.message}
    _finish(db, job, "done")
    render_nodes.clean(storage, job_id)
    _advance_template_video(db, storage, job)
    return {"ok": True}


@router.post("/api/node/jobs/{job_id}/fail")
def fail(
    job_id: int,
    body: FailBody,
    node: RenderNode = Depends(current_node),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> dict:
    """The machine could not render it (FFmpeg or HyperFrames refused): the job fails with the machine's reason."""
    job = _taken(db, node, job_id)
    _finish(db, job, "failed", body.error[:300] or "Máy render không render được", body.detail[-MAX_DETAIL:])
    if job.kind == "motion":
        motion.fail_pending(db, job)
    if job.kind == mat_cat.JOB_KIND:
        mat_cat.node_failed(db, job, job.error, job.error_detail or "", node.name)
        db.commit()
    render_nodes.clean(storage, job_id)
    return {"ok": True}


# --- "Claude trên máy", "Gemini trên máy" (claude_local.py): a machine started with --claude or --gemini writes ---

GONE = "Yêu cầu này không còn chờ máy này (đã quá giờ hoặc giao lại)"


class WriteClaimBody(BaseModel):
    # A machine from before "Gemini trên máy" sends no body: it writes with Claude.
    engine: Literal["claude", "gemini"] = "claude"


@router.post("/api/node/write/claim")
def write_claim(
    body: WriteClaimBody | None = None, node: RenderNode = Depends(writing_node), db: DbSession = Depends(get_db)
) -> dict:
    request = claude_local.claim(db, node, (body or WriteClaimBody()).engine)
    if request is None:
        return {"id": None}
    return {"id": request.id, "label": request.label, "model": request.model, "prompt": request.prompt}


def _write_taken(db: DbSession, node: RenderNode, request_id: int):
    request = claude_local.taken(db, node, request_id)
    if request is None:
        db.commit()
        raise ApiError(409, "request_gone", GONE)
    return request


@router.post("/api/node/write/{request_id}/heartbeat")
def write_heartbeat(request_id: int, node: RenderNode = Depends(writing_node), db: DbSession = Depends(get_db)) -> dict:
    _write_taken(db, node, request_id)
    db.commit()
    return {"ok": True}


@router.post("/api/node/write/{request_id}/done")
def write_done(
    request_id: int, body: WrittenBody, node: RenderNode = Depends(writing_node), db: DbSession = Depends(get_db)
) -> dict:
    request = _write_taken(db, node, request_id)
    claude_local.finish(db, request, body.answer, None)
    return {"ok": True}


@router.post("/api/node/write/{request_id}/fail")
def write_fail(
    request_id: int, body: FailBody, node: RenderNode = Depends(writing_node), db: DbSession = Depends(get_db)
) -> dict:
    request = _write_taken(db, node, request_id)
    name = claude_local.ENGINES.get(request.engine, claude_local.CLAUDE).name
    claude_local.finish(db, request, None, body.error or f"{name} trên máy không viết được", body.detail[-MAX_DETAIL:])
    return {"ok": True}
