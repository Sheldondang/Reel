"""'Claude trên máy': the team's AI writing done by a member's own Claude Code instead of an API key.

The server cannot reach Claude Code on a member's computer, so the computer comes to it, as a render machine does
(render_nodes.py): with "Claude trên máy (Claude Code)" chosen on Cài đặt › AI và nguồn tư liệu, `llm.complete` puts
the prompt in `llm_requests` and waits. A machine running `python -m reels_api node --claude` (node.py) asks for it
over HTTPS with its token, runs `claude -p` with every tool off, and sends the answer back; the job then goes on
exactly as if an API had answered. The row is deleted once the job has its answer, so prompts are not kept.

Nothing waits for a machine that is not there: with none listening the call fails at once, and a machine that falls
silent fails it after STALE. Images are refused: `claude -p` gets the prompt as text only.
"""

import logging
import time
from collections.abc import Callable, Sequence
from datetime import timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session as DbSession
from sqlalchemy.orm import sessionmaker

from .claude import ClaudeError
from .models import LlmRequest, RenderNode
from .sessions import now

log = logging.getLogger(__name__)

ONLINE = timedelta(minutes=1)  # a machine with --claude asks every few seconds
STALE = timedelta(minutes=3)  # a machine writing says it is still at it every 30 seconds
WAIT_SECONDS = 10 * 60  # under the worker's 15-minute job limit
POLL_SECONDS = 2.0
NO_MACHINE = (
    "Không có máy nào đang chạy Claude: bật `python -m reels_api node --claude` trên máy có Claude Code "
    "(xem Cài đặt › Máy render), hoặc chọn nhà cung cấp khác trong Cài đặt › AI và nguồn tư liệu"
)


def listening(db: DbSession) -> list[RenderNode]:
    """The machines that asked for writing work within the last minute."""
    return list(
        db.scalars(select(RenderNode).where(RenderNode.claude_seen_at > now() - ONLINE).order_by(RenderNode.name)).all()
    )


def post(db: DbSession, prompt: str, label: str, model: str, images: Sequence[bytes] = ()) -> int:
    """Queue a prompt for the machines; refuses at once when none is listening or the call needs images."""
    if images:
        raise ClaudeError(
            "Claude trên máy chưa xem được ảnh: chọn nhà cung cấp đọc được ảnh (vd Claude API, GPT-4o) trong "
            "Cài đặt › AI và nguồn tư liệu cho việc này"
        )
    if not listening(db):
        raise ClaudeError(NO_MACHINE)
    request = LlmRequest(label=label[:120], model=model, prompt=prompt)
    db.add(request)
    db.commit()
    return request.id


def wait(
    db: DbSession,
    request_id: int,
    wait_seconds: float = WAIT_SECONDS,
    sleep: Callable[[float], None] = time.sleep,
) -> str:
    """The machine's answer to the request, deleting the request whatever the outcome."""
    deadline = time.monotonic() + wait_seconds
    try:
        while True:
            db.expire_all()
            request = db.get(LlmRequest, request_id)
            if request is None:
                raise ClaudeError("Yêu cầu gửi Claude trên máy đã bị xoá")
            if request.status == "done":
                return request.answer or ""
            if request.status == "failed":
                raise ClaudeError(request.error or "Claude trên máy không viết được", request.detail)
            if request.status == "taken" and request.seen_at and request.seen_at < now() - STALE:
                raise ClaudeError("Máy chạy Claude ngừng trả lời giữa chừng, thử lại sau")
            if request.status == "ready" and not listening(db):
                raise ClaudeError(NO_MACHINE)
            db.commit()  # ends the read, so the next one sees the machine's answer
            if time.monotonic() >= deadline:
                raise ClaudeError(f"Claude trên máy không trả lời trong {wait_seconds / 60:g} phút, thử lại sau")
            sleep(POLL_SECONDS)
    finally:
        db.rollback()
        db.execute(delete(LlmRequest).where(LlmRequest.id == request_id))
        db.commit()


def ask(prompt: str, label: str, model: str, images: Sequence[bytes] = ()) -> str:
    """`llm.complete` for "Claude trên máy": queue the prompt and wait for a machine's answer, in its own session
    (the caller's may be in the middle of its work)."""
    from .db import get_engine

    engine = get_engine()
    try:
        with sessionmaker(engine, expire_on_commit=False)() as db:
            request_id = post(db, prompt, label, model, images)
            log.info("LLM call %s: waiting for Claude on a member's machine (request %s)", label, request_id)
            answer = wait(db, request_id)
            log.info("LLM call %s: answered by Claude on a member's machine (%s characters)", label, len(answer))
            return answer
    finally:
        engine.dispose()


# --- What a machine calls, with its token (routes_render_nodes.py) ---


def claim(db: DbSession, node: RenderNode) -> LlmRequest | None:
    """The oldest prompt no machine has taken; the call itself says the machine is listening."""
    node.claude_seen_at = now()
    request = db.scalar(
        select(LlmRequest)
        .where(LlmRequest.status == "ready")
        .order_by(LlmRequest.id)
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    if request is not None:
        request.status, request.node_id, request.seen_at = "taken", node.id, now()
    db.commit()
    return request


def taken(db: DbSession, node: RenderNode, request_id: int) -> LlmRequest | None:
    """The request if this machine still holds it (the job may have given up and deleted it)."""
    request = db.scalar(select(LlmRequest).where(LlmRequest.id == request_id).with_for_update())
    if request is None or request.status != "taken" or request.node_id != node.id:
        return None
    node.claude_seen_at = request.seen_at = now()
    return request


def finish(db: DbSession, request: LlmRequest, answer: str | None, error: str | None, detail: str = "") -> None:
    values = {"status": "done", "answer": answer} if error is None else {"status": "failed", "error": error[:300]}
    if detail:
        values["detail"] = detail
    db.execute(update(LlmRequest).where(LlmRequest.id == request.id).values(**values))
    db.commit()
