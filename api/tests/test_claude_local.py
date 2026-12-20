""" "Claude trên máy" (claude_local.py): with it chosen on /settings/ai, a prompt waits in `llm_requests` until a member's
machine running `node --claude` answers it with its own Claude Code; nothing waits when no machine listens."""

import json
import os
import sys
from datetime import timedelta

import pytest
from conftest import login, make_user
from fastapi.testclient import TestClient

from reels_api import claude_local, llm, node
from reels_api.claude import ClaudeError
from reels_api.models import LlmRequest
from reels_api.sessions import now

URL = "/api/settings/llm"


@pytest.fixture
def an(client, db):
    make_user(db)
    login(client)
    return client


def machine(app, an, name="Máy nhà An") -> TestClient:
    token = an.post("/api/render-nodes", json={"name": name}).json()["token"]
    # No Origin header, like the real program: a machine authenticates by its token alone.
    return TestClient(app, headers={"Authorization": f"Bearer {token}"})


def local(payload: dict) -> dict:
    return next(item for item in payload["providers"] if item["id"] == "claude_local")


def test_claude_on_a_machine_needs_no_key_and_is_checked_by_a_machine_listening(app, an, db):
    shown = local(an.get(URL).json())
    assert (shown["name"], shown["needs_key"], shown["problem"], shown["machines"]) == (
        "Claude trên máy (Claude Code)",
        False,
        None,
        [],
    )
    check = an.post(f"{URL}/claude_local/models")
    assert check.status_code == 422 and "python -m reels_api node --claude" in check.json()["message"]

    computer = machine(app, an)
    assert computer.post("/api/node/write/claim").json() == {"id": None}  # asking is listening
    assert an.post(f"{URL}/claude_local/models").json() == {"models": ["sonnet", "opus", "haiku"]}
    assert local(an.get(URL).json())["machines"] == ["Máy nhà An"]
    shown_node = an.get("/api/render-nodes").json()["nodes"][0]
    # Listening for Claude is not rendering: the render queue still warns that no machine renders.
    assert (shown_node["claude"], shown_node["online"]) == (True, False)
    assert an.put(f"{URL}/active", json={"provider": "claude_local"}).json()["active"] == "claude_local"


def test_a_prompt_waits_for_a_machine_and_the_job_gets_its_answer(app, an, db):
    computer = machine(app, an)
    computer.post("/api/node/write/claim")
    request_id = claude_local.post(db, "Viết kịch bản về lửa", "Viết kịch bản", "sonnet")

    task = computer.post("/api/node/write/claim").json()
    assert task == {"id": request_id, "label": "Viết kịch bản", "model": "sonnet", "prompt": "Viết kịch bản về lửa"}
    assert computer.post("/api/node/write/claim").json() == {"id": None}  # taken by this machine only
    assert computer.post(f"/api/node/write/{request_id}/heartbeat").json() == {"ok": True}
    assert computer.post(f"/api/node/write/{request_id}/done", json={"answer": '{"title": "Lửa"}'}).json() == {
        "ok": True
    }

    assert claude_local.wait(db, request_id, sleep=lambda _: None) == '{"title": "Lửa"}'
    assert db.get(LlmRequest, request_id) is None  # the prompt is not kept


def test_nothing_waits_without_a_machine_and_images_are_refused(app, an, db):
    with pytest.raises(ClaudeError, match="Không có máy nào đang chạy Claude"):
        claude_local.post(db, "x", "Viết", "")
    machine(app, an).post("/api/node/write/claim")
    with pytest.raises(ClaudeError, match="chưa xem được ảnh"):
        claude_local.post(db, "x", "Chọn clip", "", images=[b"jpeg"])
    assert db.query(LlmRequest).count() == 0


def test_the_machines_reason_fails_the_call_and_a_late_answer_is_turned_away(app, an, db):
    computer = machine(app, an)
    computer.post("/api/node/write/claim")
    request_id = claude_local.post(db, "x", "Viết", "")
    computer.post("/api/node/write/claim")
    computer.post(f"/api/node/write/{request_id}/fail", json={"error": "Claude trên máy báo lỗi: hết lượt"})
    with pytest.raises(ClaudeError, match="hết lượt"):
        claude_local.wait(db, request_id, sleep=lambda _: None)
    late = computer.post(f"/api/node/write/{request_id}/done", json={"answer": "muộn"})
    assert late.status_code == 409


def test_a_silent_machine_or_a_long_wait_fails_the_call(app, an, db):
    computer = machine(app, an)
    computer.post("/api/node/write/claim")
    first = claude_local.post(db, "x", "Viết", "")
    computer.post("/api/node/write/claim")
    db.get(LlmRequest, first).seen_at = now() - claude_local.STALE - timedelta(seconds=1)
    db.commit()
    with pytest.raises(ClaudeError, match="ngừng trả lời"):
        claude_local.wait(db, first, sleep=lambda _: None)

    second = claude_local.post(db, "x", "Viết", "")
    with pytest.raises(ClaudeError, match="không trả lời trong"):
        claude_local.wait(db, second, wait_seconds=0, sleep=lambda _: None)
    assert db.query(LlmRequest).count() == 0


def test_the_llm_call_goes_to_the_machine_for_claude_on_a_machine(monkeypatch):
    target = llm.Target("claude_local", "Claude trên máy (Claude Code)", llm.LOCAL, "", "opus", "")
    assert llm.problem(target) is None
    asked = []
    monkeypatch.setattr(claude_local, "ask", lambda *args: asked.append(args) or "trả lời")
    assert llm.complete(target, "đề bài", "Viết") == "trả lời"
    assert asked == [("đề bài", "Viết", "opus", (), "claude")]


# --- The machine's side: `claude -p` with every tool off ---

FAKE_CLAUDE = """
import json, os, sys
args = sys.argv[1:]
prompt = sys.stdin.buffer.read().decode("utf-8")
if prompt == "hỏng":
    print("not json")
    sys.exit(1)
tools = args[args.index("--tools") + 1]
leaked = [name for name in ("ANTHROPIC_API_KEY", "REELS_NODE_TOKEN") if name in os.environ]
answer = {"args": args, "tools": tools, "leaked": leaked, "kept": os.environ.get("CLAUDE_CODE_OAUTH_TOKEN"), "prompt": prompt}
sys.stdout.buffer.write(json.dumps({"type": "result", "is_error": False, "result": json.dumps(answer)}).encode())
"""


@pytest.fixture
def fake_claude(tmp_path, monkeypatch):
    script = tmp_path / "fake_claude.py"
    script.write_text(FAKE_CLAUDE, encoding="utf-8")
    if os.name == "nt":
        program = tmp_path / "claude.cmd"
        program.write_text(f'@"{sys.executable}" "{script}" %*\n', encoding="utf-8")
    else:
        program = tmp_path / "claude"
        program.write_text(f'#!/bin/sh\nexec "{sys.executable}" "{script}" "$@"\n', encoding="utf-8")
        program.chmod(0o755)
    monkeypatch.setenv("REELS_CLAUDE_BIN", str(program))
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-khong-duoc-lo")
    monkeypatch.setenv("REELS_NODE_TOKEN", "token-may")
    monkeypatch.setenv("CLAUDE_CODE_OAUTH_TOKEN", "dang-nhap-claude")
    return program


def test_the_machine_writes_with_claude_code_without_tools_or_its_keys(fake_claude):
    seen = json.loads(node.write("Viết về lửa 🔥", "sonnet"))
    assert seen["prompt"] == "Viết về lửa 🔥"
    assert seen["tools"] == "" and "--strict-mcp-config" in seen["args"] and "--no-session-persistence" in seen["args"]
    assert seen["args"][-2:] == ["--model", "sonnet"]
    assert seen["leaked"] == [] and seen["kept"] == "dang-nhap-claude"

    with pytest.raises(node.WriteError, match="không trả lời đúng dạng"):
        node.write("hỏng", "")


def test_a_machine_without_claude_code_says_so(monkeypatch):
    monkeypatch.setenv("REELS_CLAUDE_BIN", "")
    monkeypatch.setattr(node.shutil, "which", lambda name: None)
    with pytest.raises(node.WriteError, match="không tìm thấy lệnh claude"):
        node.write("x", "")
