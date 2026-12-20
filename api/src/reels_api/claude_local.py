"""'Claude trên máy' and 'Gemini trên máy': the team's AI writing done by a member's own Claude Code or Gemini CLI
instead of an API key.

The server cannot reach a program on a member's computer, so the computer comes to it, as a render machine does
(render_nodes.py): with "Claude trên máy (Claude Code)" or "Gemini trên máy (Gemini CLI)" chosen on Cài đặt › AI và
nguồn tư liệu, `llm.complete` puts the prompt in `llm_requests`, marked with its engine, and waits. A machine running
`python -m reels_api node --claude` or `--gemini` (node.py) asks for that engine's prompts over HTTPS with its token,
runs `claude -p` or `gemini -p` with every tool off, and sends the answer back; the job then goes on exactly as if an
API had answered. The row is deleted once the job has its answer, so prompts are not kept.

Nothing waits for a machine that is not there: with none listening for the engine the call fails at once, and a
machine that falls silent fails it after STALE. Images are refused: both programs get the prompt as text only.
"""

import logging
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session as DbSession
from sqlalchemy.orm import sessionmaker

from .claude import ClaudeError
from .models import LlmRequest, RenderNode
from .sessions import now

log = logging.getLogger(__name__)

ONLINE = timedelta(minutes=1)  # a machine with --claude or --gemini asks every few seconds
STALE = timedelta(minutes=3)  # a machine writing says it is still at it every 30 seconds
WAIT_SECONDS = 10 * 60  # under the worker's 15-minute job limit
POLL_SECONDS = 2.0


@dataclass(frozen=True)
class Engine:
    id: str  # "claude" | "gemini": llm_requests.engine, RenderNode.<id>_seen_at, the machine's --<id>
    name: str  # "Claude": "Claude trên máy"
    program: str  # what the machine must have installed and signed in


CLAUDE = Engine("claude", "Claude", "Claude Code")
GEMINI = Engine("gemini", "Gemini", "Gemini CLI")
ENGINES = {engine.id: engine for engine in (CLAUDE, GEMINI)}


def no_machine(engine: str = CLAUDE.id) -> str:
    known = ENGINES[engine]
    return (
        f"Không có máy nào đang chạy {known.name}: bật `python -m reels_api node --{known.id}` trên máy có "
        f"{known.program} (xem Cài đặt › Máy render), hoặc chọn nhà cung cấp khác trong Cài đặt › AI và nguồn tư liệu"
    )


NO_MACHINE = no_machine(CLAUDE.id)


def _seen_column(engine: str):
    return RenderNode.gemini_seen_at if engine == GEMINI.id else RenderNode.claude_seen_at


def listening(db: DbSession, engine: str = CLAUDE.id) -> list[RenderNode]:
    """The machines that asked for this engine's writing work within the last minute."""
    column = _seen_column(engine)
    return list(db.scalars(select(RenderNode).where(column > now() - ONLINE).order_by(RenderNode.name)).all())


def post(
    db: DbSession, prompt: str, label: str, model: str, images: Sequence[bytes] = (), engine: str = CLAUDE.id
) -> int:
    """Queue a prompt for the machines; refuses at once when none is listening or the call needs images."""
    name = ENGINES[engine].name
    if images:
        raise ClaudeError(
            f"{name} trên máy chưa xem được ảnh: chọn nhà cung cấp đọc được ảnh (vd Claude API, GPT-4o) trong "
            "Cài đặt › AI và nguồn tư liệu cho việc này"
        )
    if not listening(db, engine):
        raise ClaudeError(no_machine(engine))
    request = LlmRequest(label=label[:120], model=model, prompt=prompt, engine=engine)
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
    name = CLAUDE.name
    try:
        while True:
            db.expire_all()
            request = db.get(LlmRequest, request_id)
            if request is None:
                raise ClaudeError(f"Yêu cầu gửi {name} trên máy đã bị xoá")
            name = ENGINES.get(request.engine, CLAUDE).name
            if request.status == "done":
                return request.answer or ""
            if request.status == "failed":
                raise ClaudeError(request.error or f"{name} trên máy không viết được", request.detail)
            if request.status == "taken" and request.seen_at and request.seen_at < now() - STALE:
                raise ClaudeError(f"Máy chạy {name} ngừng trả lời giữa chừng, thử lại sau")
            if request.status == "ready" and not listening(db, request.engine):
                raise ClaudeError(no_machine(request.engine))
            db.commit()  # ends the read, so the next one sees the machine's answer
            if time.monotonic() >= deadline:
                raise ClaudeError(f"{name} trên máy không trả lời trong {wait_seconds / 60:g} phút, thử lại sau")
            sleep(POLL_SECONDS)
    finally:
        db.rollback()
        db.execute(delete(LlmRequest).where(LlmRequest.id == request_id))
        db.commit()


def ask(prompt: str, label: str, model: str, images: Sequence[bytes] = (), engine: str = CLAUDE.id) -> str:
    """`llm.complete` for "Claude trên máy" and "Gemini trên máy": queue the prompt and wait for a machine's answer,
    in its own session (the caller's may be in the middle of its work)."""
    from .db import get_engine

    name = ENGINES[engine].name
    engine_db = get_engine()
    try:
        with sessionmaker(engine_db, expire_on_commit=False)() as db:
            request_id = post(db, prompt, label, model, images, engine)
            log.info("LLM call %s: waiting for %s on a member's machine (request %s)", label, name, request_id)
            answer = wait(db, request_id)
            log.info("LLM call %s: answered by %s on a member's machine (%s characters)", label, name, len(answer))
            return answer
    finally:
        engine_db.dispose()


# --- What a machine calls, with its token (routes_render_nodes.py) ---


def claim(db: DbSession, node: RenderNode, engine: str = CLAUDE.id) -> LlmRequest | None:
    """The oldest prompt for this engine no machine has taken; the call itself says the machine is listening."""
    setattr(node, f"{engine}_seen_at", now())
    request = db.scalar(
        select(LlmRequest)
        .where(LlmRequest.status == "ready", LlmRequest.engine == engine)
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
    request.seen_at = now()
    setattr(node, f"{ENGINES.get(request.engine, CLAUDE).id}_seen_at", request.seen_at)
    return request


def finish(db: DbSession, request: LlmRequest, answer: str | None, error: str | None, detail: str = "") -> None:
    values = {"status": "done", "answer": answer} if error is None else {"status": "failed", "error": error[:300]}
    if detail:
        values["detail"] = detail
    db.execute(update(LlmRequest).where(LlmRequest.id == request.id).values(**values))
    db.commit()
