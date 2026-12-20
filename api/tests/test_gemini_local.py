""" "Gemini trên máy" (claude_local.py, engine "gemini"): with it chosen on /settings/ai, a prompt waits until a
member's machine running `node --gemini` answers it with its own Gemini CLI. Claude machines never take it, and a
Gemini machine never takes Claude's."""

import json
import os
import sys

import pytest
from conftest import login, make_user
from fastapi.testclient import TestClient

from reels_api import claude_local, llm, node
from reels_api.claude import ClaudeError
from reels_api.models import LlmRequest

URL = "/api/settings/llm"


@pytest.fixture
def an(client, db):
    make_user(db)
    login(client)
    return client


def machine(app, an, name="Máy nhà An") -> TestClient:
    token = an.post("/api/render-nodes", json={"name": name}).json()["token"]
    return TestClient(app, headers={"Authorization": f"Bearer {token}"})


def provider(payload: dict, provider_id: str = "gemini_local") -> dict:
    return next(item for item in payload["providers"] if item["id"] == provider_id)


def test_gemini_on_a_machine_needs_no_key_and_only_a_gemini_machine_counts(app, an, db):
    shown = provider(an.get(URL).json())
    assert (shown["name"], shown["kind"], shown["needs_key"], shown["problem"], shown["machines"]) == (
        "Gemini trên máy (Gemini CLI)",
        "local",
        False,
        None,
        [],
    )
    assert shown["model_suggestions"] == ["auto", "pro", "flash", "flash-lite"]

    # A machine writing with Claude is not one writing with Gemini.
    claude_machine = machine(app, an, "Máy Claude")
    claude_machine.post("/api/node/write/claim")
    check = an.post(f"{URL}/gemini_local/models")
    assert check.status_code == 422
    assert "Không có máy nào đang chạy Gemini" in check.json()["message"]
    assert "python -m reels_api node --gemini" in check.json()["message"]

    gemini_machine = machine(app, an, "Máy Gemini")
    assert gemini_machine.post("/api/node/write/claim", json={"engine": "gemini"}).json() == {"id": None}
    assert an.post(f"{URL}/gemini_local/models").json() == {"models": ["auto", "pro", "flash", "flash-lite"]}
    payload = an.get(URL).json()
    assert provider(payload)["machines"] == ["Máy Gemini"]
    assert provider(payload, "claude_local")["machines"] == ["Máy Claude"]
    nodes = {item["name"]: item for item in an.get("/api/render-nodes").json()["nodes"]}
    assert (nodes["Máy Gemini"]["gemini"], nodes["Máy Gemini"]["claude"], nodes["Máy Gemini"]["online"]) == (
        True,
        False,
        False,
    )
    assert (nodes["Máy Claude"]["gemini"], nodes["Máy Claude"]["claude"]) == (False, True)
    assert an.put(f"{URL}/active", json={"provider": "gemini_local"}).json()["active"] == "gemini_local"


def test_each_engine_takes_only_its_own_prompts(app, an, db):
    claude_machine = machine(app, an, "Máy Claude")
    gemini_machine = machine(app, an, "Máy Gemini")
    claude_machine.post("/api/node/write/claim")  # no body: a machine from before Gemini, writing with Claude
    gemini_machine.post("/api/node/write/claim", json={"engine": "gemini"})
    for_gemini = claude_local.post(db, "Viết về lửa", "Viết kịch bản", "flash", engine="gemini")
    for_claude = claude_local.post(db, "Viết về nước", "Viết kịch bản", "sonnet")
    assert db.get(LlmRequest, for_gemini).engine == "gemini"

    assert claude_machine.post("/api/node/write/claim").json()["id"] == for_claude
    task = gemini_machine.post("/api/node/write/claim", json={"engine": "gemini"}).json()
    assert task == {"id": for_gemini, "label": "Viết kịch bản", "model": "flash", "prompt": "Viết về lửa"}
    assert gemini_machine.post(f"/api/node/write/{for_gemini}/heartbeat").json() == {"ok": True}
    gemini_machine.post(f"/api/node/write/{for_gemini}/done", json={"answer": "Lửa"})
    assert claude_local.wait(db, for_gemini, sleep=lambda _: None) == "Lửa"
    assert db.get(LlmRequest, for_gemini) is None

    assert gemini_machine.post("/api/node/write/claim", json={"engine": "nope"}).status_code == 422


def test_gemini_failures_name_gemini(app, an, db):
    with pytest.raises(ClaudeError, match="Không có máy nào đang chạy Gemini"):
        claude_local.post(db, "x", "Viết", "", engine="gemini")
    gemini_machine = machine(app, an)
    gemini_machine.post("/api/node/write/claim", json={"engine": "gemini"})
    with pytest.raises(ClaudeError, match="Gemini trên máy chưa xem được ảnh"):
        claude_local.post(db, "x", "Chọn clip", "", images=[b"jpeg"], engine="gemini")
    request_id = claude_local.post(db, "x", "Viết", "", engine="gemini")
    gemini_machine.post("/api/node/write/claim", json={"engine": "gemini"})
    gemini_machine.post(f"/api/node/write/{request_id}/fail", json={"error": ""})
    with pytest.raises(ClaudeError, match="Gemini trên máy không viết được"):
        claude_local.wait(db, request_id, sleep=lambda _: None)
    with pytest.raises(ClaudeError, match="không trả lời trong"):
        claude_local.wait(
            db, claude_local.post(db, "x", "Viết", "", engine="gemini"), wait_seconds=0, sleep=lambda _: None
        )


def test_the_llm_call_goes_to_a_gemini_machine(monkeypatch):
    target = llm.Target("gemini_local", "Gemini trên máy (Gemini CLI)", llm.LOCAL, "", "flash", "")
    assert llm.problem(target) is None
    asked = []
    monkeypatch.setattr(claude_local, "ask", lambda *args: asked.append(args) or "trả lời")
    assert llm.complete(target, "đề bài", "Viết") == "trả lời"
    assert asked == [("đề bài", "Viết", "flash", (), "gemini")]


# --- The machine's side: `gemini -p` with every tool denied ---

FAKE_GEMINI = """
import json, os, sys
args = sys.argv[1:]
prompt = sys.stdin.buffer.read().decode("utf-8")
if prompt == "hỏng":
    print("not json")
    sys.exit(1)
if prompt == "chưa đăng nhập":
    # What Gemini CLI 0.74 does without a sign-in: the error JSON on stderr, nothing on stdout, exit code 41.
    sys.stderr.write(json.dumps({"error": {"type": "Error", "message": "Please set an Auth method", "code": 41}}))
    sys.exit(41)
if prompt == "lỗi":
    sys.stdout.write(json.dumps({"error": {"type": "QuotaError", "message": "Hết hạn mức hôm nay"}}))
    sys.exit(1)
policy = open(args[args.index("--policy") + 1], encoding="utf-8").read()
leaked = [name for name in ("GEMINI_API_KEY", "GOOGLE_API_KEY", "REELS_NODE_TOKEN") if name in os.environ]
answer = {"args": args, "policy": policy, "leaked": leaked, "gca": os.environ.get("GOOGLE_GENAI_USE_GCA"), "prompt": prompt, "files": os.listdir(os.getcwd())}
# A notice before the JSON, as Gemini CLI prints about cached credentials.
sys.stdout.buffer.write(b"Loaded cached credentials.\\n")
sys.stdout.buffer.write(json.dumps({"response": json.dumps(answer), "stats": {}}).encode())
"""


@pytest.fixture
def fake_gemini(tmp_path, monkeypatch):
    script = tmp_path / "fake_gemini.py"
    script.write_text(FAKE_GEMINI, encoding="utf-8")
    if os.name == "nt":
        program = tmp_path / "gemini.cmd"
        program.write_text(f'@"{sys.executable}" "{script}" %*\n', encoding="utf-8")
    else:
        program = tmp_path / "gemini"
        program.write_text(f'#!/bin/sh\nexec "{sys.executable}" "{script}" "$@"\n', encoding="utf-8")
        program.chmod(0o755)
    monkeypatch.setenv("REELS_GEMINI_BIN", str(program))
    monkeypatch.setenv("GEMINI_API_KEY", "khong-duoc-lo")
    monkeypatch.setenv("GOOGLE_API_KEY", "khong-duoc-lo")
    monkeypatch.setenv("REELS_NODE_TOKEN", "token-may")
    return program


def test_the_machine_writes_with_gemini_cli_without_tools_or_its_keys(fake_gemini):
    seen = json.loads(node.write_gemini("Viết về lửa 🔥", "flash"))
    assert seen["prompt"] == "Viết về lửa 🔥"
    args = seen["args"]
    assert args[args.index("--output-format") + 1] == "json"
    assert args[args.index("--extensions") + 1] == "none"
    assert args[args.index("--allowed-mcp-server-names") + 1] == "none"
    # Headless Gemini CLI refuses a folder it does not trust (exit 55); this one is the empty folder made for the run.
    assert "--skip-trust" in args
    assert args[args.index("--model") + 1] == "flash"
    assert args[args.index("--prompt") + 1] == node.WRITER_PROMPT
    assert 'toolName = "*"' in seen["policy"] and 'decision = "deny"' in seen["policy"]
    assert seen["leaked"] == []
    assert seen["gca"] == "true"  # the Google sign-in, never an API key
    assert seen["files"] == []  # it runs in an empty folder

    without_model = json.loads(node.write_gemini("x", ""))
    assert "--model" not in without_model["args"]


def test_gemini_cli_failures_are_said_in_the_members_words(fake_gemini):
    with pytest.raises(node.WriteError, match="không trả lời đúng dạng"):
        node.write_gemini("hỏng", "")
    with pytest.raises(node.WriteError, match="Gemini trên máy báo lỗi: Hết hạn mức hôm nay"):
        node.write_gemini("lỗi", "")
    with pytest.raises(node.WriteError, match="Gemini CLI trên máy chưa đăng nhập"):
        node.write_gemini("chưa đăng nhập", "")


def test_a_machine_without_gemini_cli_says_so(monkeypatch):
    monkeypatch.setenv("REELS_GEMINI_BIN", "")
    monkeypatch.setattr(node.shutil, "which", lambda name: None)
    with pytest.raises(node.WriteError, match="không tìm thấy lệnh gemini"):
        node.write_gemini("x", "")


def test_the_machine_asks_for_gemini_prompts_with_its_engine(monkeypatch):
    calls = []

    class FakeClient:
        def json(self, method, path, body=None):
            calls.append((method, path, body))
            return {"id": None}

    assert node.write_loop(FakeClient(), once=True, engine="gemini") == 0
    assert calls == [("POST", "/write/claim", {"engine": "gemini"})]
    assert node.main("https://x", "t", once=True, render=False) == 2  # --no-render needs --claude or --gemini
