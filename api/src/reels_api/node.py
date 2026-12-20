"""`python -m reels_api node`: a member's computer renders the team's jobs (render_nodes.py).

It asks the api for a job every few seconds with its token, downloads the job's bundle, renders it with this
computer's FFmpeg (HyperFrames for a motion scene, and render.mjs in Chrome on the graphics card for a "Video mẫu"
render; REELS_NODE_GPU=0 draws it on the CPU), measures QC, uploads the MP4 and says it is done. It never
touches the database or the storage itself, only /api/node/... over HTTPS. A lost connection is retried; a render
that fails is reported with FFmpeg's or HyperFrames' reason, so the job fails on the video page as any other.

With --claude it also writes for "Claude trên máy (Claude Code)" (claude_local.py): a second loop asks for prompts,
answers each with this computer's own `claude -p` (signed in to the member's Claude plan, every tool off, no MCP, no
session kept) and sends the text back. With --gemini a loop does the same for "Gemini trên máy (Gemini CLI)" with
`gemini -p` (signed in to the member's Google account, every tool denied by a policy, no extension, no MCP server).
--no-render keeps only the writing loops, for a computer without FFmpeg.

Set REELS_SERVER (the web address, e.g. https://reels.example.com) and REELS_NODE_TOKEN (shown once when the machine
is added on Cài đặt › Máy render), or pass --server and --token. REELS_CLAUDE_BIN and REELS_GEMINI_BIN name the
`claude` and `gemini` programs when they are not on PATH.
"""

import json
import logging
import os
import shutil
import subprocess
import tempfile
import threading
import time
import traceback
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

log = logging.getLogger("reels_api.node")

POLL_SECONDS = 5
RETRY_SECONDS = 15
HEARTBEAT_SECONDS = 30
TIMEOUT = 120
MAX_WRITE_DETAIL = 4000
WRITE_POLL_SECONDS = 3
WRITE_TIMEOUT = 9 * 60  # the job waits ten minutes (claude_local.WAIT_SECONDS)
# Claude Code answers as a writer here, not as a coding agent: the prompt alone says what to write and in which form.
WRITER_PROMPT = (
    "You write content for a short-video studio. Answer exactly what the user's message asks, in the form it asks "
    "for, with nothing before or after it. You have no tools and need none."
)
SECRET_WORDS = ("KEY", "TOKEN", "SECRET", "PASSWORD")
# Gemini CLI has no switch to turn every tool off: a policy denying every tool (built-in and MCP) at the top priority
# takes them out of what the model is offered; extensions and MCP servers are not even loaded.
GEMINI_DENY_ALL = """[[rule]]
toolName = "*"
decision = "deny"
priority = 999
denyMessage = "Reels Studio: no tools while writing"
"""
NAMES = {"claude": "Claude", "gemini": "Gemini"}
GEMINI_NOT_SIGNED_IN = 41  # Gemini CLI's exit and error code when it has no sign-in


class Client:
    def __init__(self, server: str, token: str):
        self.base = server.rstrip("/") + "/api/node"
        self.headers = {"Authorization": f"Bearer {token}", "User-Agent": "reels-render-node/1"}

    def call(self, method: str, path: str, body=None, content_type: str | None = None, length: int | None = None):
        headers = dict(self.headers)
        if isinstance(body, dict):
            body, content_type = json.dumps(body).encode(), "application/json"
        if content_type:
            headers["Content-Type"] = content_type
        if length is not None:
            headers["Content-Length"] = str(length)
        request = urllib.request.Request(self.base + path, data=body, method=method, headers=headers)
        return urllib.request.urlopen(request, timeout=TIMEOUT)

    def json(self, method: str, path: str, body=None) -> dict:
        with self.call(method, path, body if body is not None else {} if method != "GET" else None) as answer:
            return json.loads(answer.read() or b"{}")

    def download(self, path: str, target: Path) -> None:
        with self.call("GET", path) as answer, open(target, "wb") as file:
            while chunk := answer.read(1024 * 1024):
                file.write(chunk)

    def upload(self, path: str, source: Path) -> None:
        with open(source, "rb") as file:
            self.call("PUT", path, file, "video/mp4", source.stat().st_size).close()


def _safe_name(name: str) -> bool:
    """A file the api packs: a relative path of plain parts ("tool/fonts/x.woff2"), never absolute, a drive, a
    backslash, a hidden part or "..", so nothing lands outside the job's folder."""
    parts = name.split("/")
    return (
        bool(name) and "\\" not in name and ":" not in name and all(part and not part.startswith(".") for part in parts)
    )


def _unpack(bundle: Path, folder: Path) -> dict:
    with zipfile.ZipFile(bundle) as archive:
        for name in archive.namelist():
            if not _safe_name(name):
                raise ValueError(f"unexpected file in bundle: {name!r}")
        archive.extractall(folder)
    return json.loads((folder / "manifest.json").read_text(encoding="utf-8"))


def _reason(err: Exception) -> tuple[str, str]:
    """The Vietnamese reason and the technical detail of a render that failed."""
    from reels_render import RenderError
    from reels_render.errors import FFmpegError

    from .motion import MotionError
    from .render_nodes import TemplateRenderError

    if isinstance(err, TemplateRenderError):
        return err.message, err.detail
    if isinstance(err, FFmpegError):
        return "FFmpeg lỗi khi render video (máy render)", err.stderr_tail
    if isinstance(err, MotionError):
        return err.message, err.detail
    if isinstance(err, RenderError):
        return str(err), ""
    return "Máy render gặp lỗi không mong đợi", traceback.format_exc()[-4000:]


def work(client: Client, job_id: int, kind: str) -> None:
    from .render_nodes import render_bundle

    stop = threading.Event()

    def beat():
        while not stop.wait(HEARTBEAT_SECONDS):
            try:
                client.json("POST", f"/jobs/{job_id}/heartbeat")
            except (urllib.error.URLError, OSError) as err:
                log.warning("Heartbeat for job %s failed: %s", job_id, err)

    threading.Thread(target=beat, daemon=True).start()
    try:
        with tempfile.TemporaryDirectory(prefix="reels_node_") as raw:
            folder = Path(raw)
            client.download(f"/jobs/{job_id}/bundle", folder / "bundle.zip")
            work_folder = folder / "bundle"
            manifest = _unpack(folder / "bundle.zip", work_folder)
            log.info("Job %s (%s): rendering", job_id, kind)
            try:
                result = render_bundle(work_folder, manifest)
            except Exception as err:  # every render failure is reported to the api, with its reason
                error, detail = _reason(err)
                log.error("Job %s failed: %s\n%s", job_id, error, detail)
                client.json("POST", f"/jobs/{job_id}/fail", {"error": error, "detail": detail or ""})
                return
            client.upload(f"/jobs/{job_id}/output", work_folder / "output.mp4")
            client.json("POST", f"/jobs/{job_id}/done", result)
            log.info("Job %s done: %.1fs of video in %.1fs", job_id, result["seconds"], result["elapsed"])
    finally:
        stop.set()


class WriteError(Exception):
    def __init__(self, error: str, detail: str = ""):
        super().__init__(error)
        self.error, self.detail = error, detail


def claude_program() -> str | None:
    return os.environ.get("REELS_CLAUDE_BIN") or shutil.which("claude")


def claude_env() -> dict:
    """This computer's environment without its keys and tokens (an ANTHROPIC_API_KEY would make Claude Code bill the
    API instead of the member's plan), keeping Claude Code's own sign-in."""
    return {
        name: value
        for name, value in os.environ.items()
        if name == "CLAUDE_CODE_OAUTH_TOKEN" or not any(word in name.upper() for word in SECRET_WORDS)
    }


def write(prompt: str, model: str) -> str:
    """The text `claude -p` writes for the prompt, with every tool off; WriteError says why it could not."""
    program = claude_program()
    if not program:
        raise WriteError("Máy này không tìm thấy lệnh claude: cài Claude Code hoặc đặt REELS_CLAUDE_BIN")
    command = [
        program,
        "-p",
        "--output-format",
        "json",
        "--tools",
        "",
        "--strict-mcp-config",
        "--setting-sources",
        "project",
        "--no-session-persistence",
        "--max-turns",
        "1",
        "--system-prompt",
        WRITER_PROMPT,
        *(["--model", model] if model else []),
    ]
    with tempfile.TemporaryDirectory(prefix="reels_claude_") as folder:
        try:
            done = subprocess.run(
                command,
                input=prompt.encode("utf-8"),
                capture_output=True,
                cwd=folder,
                env=claude_env(),
                timeout=WRITE_TIMEOUT,
            )
        except subprocess.TimeoutExpired:
            raise WriteError(f"Claude trên máy viết quá {WRITE_TIMEOUT // 60} phút nên đã dừng") from None
        except OSError as err:
            raise WriteError("Máy này không chạy được lệnh claude", str(err)) from None
    out = done.stdout.decode("utf-8", "replace")
    err = done.stderr.decode("utf-8", "replace")
    try:
        result = json.loads(out)
    except ValueError:
        result = None
    if not isinstance(result, dict):
        raise WriteError(
            f"Claude trên máy không trả lời đúng dạng (mã thoát {done.returncode}): kiểm tra đã đăng nhập Claude Code",
            (err or out)[-MAX_WRITE_DETAIL:],
        )
    if done.returncode != 0 or result.get("is_error") or not isinstance(result.get("result"), str):
        text = str(result.get("result") or err or out)
        raise WriteError(f"Claude trên máy báo lỗi: {text.strip()[:200]}", text[-MAX_WRITE_DETAIL:])
    return result["result"]


def gemini_program() -> str | None:
    return os.environ.get("REELS_GEMINI_BIN") or shutil.which("gemini")


def gemini_env() -> dict:
    """This computer's environment without its keys and tokens (a GEMINI_API_KEY or GOOGLE_API_KEY would make Gemini
    CLI bill an API key, and the machine token never reaches it), set to sign in with the member's Google account
    (GOOGLE_GENAI_USE_GCA) whatever its own settings say."""
    env = {name: value for name, value in os.environ.items() if not any(word in name.upper() for word in SECRET_WORDS)}
    env["GOOGLE_GENAI_USE_GCA"] = "true"
    return env


def _json_object(text: str) -> dict | None:
    """The JSON object Gemini CLI prints, even after a line it printed first (a notice about cached credentials)."""
    for start in (0, text.find("{")):
        if start < 0:
            continue
        try:
            value = json.loads(text[start:])
        except ValueError:
            continue
        if isinstance(value, dict):
            return value
    return None


def write_gemini(prompt: str, model: str) -> str:
    """The text `gemini -p` writes for the prompt, with every tool denied; WriteError says why it could not."""
    program = gemini_program()
    if not program:
        raise WriteError("Máy này không tìm thấy lệnh gemini: cài Gemini CLI hoặc đặt REELS_GEMINI_BIN")
    with tempfile.TemporaryDirectory(prefix="reels_gemini_") as folder:
        work = Path(folder) / "work"
        work.mkdir()
        policy = Path(folder) / "deny-all.toml"
        policy.write_text(GEMINI_DENY_ALL, encoding="utf-8")
        command = [
            program,
            "--output-format",
            "json",
            "--extensions",
            "none",
            # No MCP server of this computer's settings is called "none": none is started.
            "--allowed-mcp-server-names",
            "none",
            # Headless runs refuse an untrusted folder; this is the empty one made for this run alone.
            "--skip-trust",
            "--policy",
            str(policy),
            *(["--model", model] if model else []),
            # Appended to the prompt read from stdin; -p also makes the run non-interactive.
            "--prompt",
            WRITER_PROMPT,
        ]
        try:
            done = subprocess.run(
                command,
                input=prompt.encode("utf-8"),
                capture_output=True,
                cwd=work,
                env=gemini_env(),
                timeout=WRITE_TIMEOUT,
            )
        except subprocess.TimeoutExpired:
            raise WriteError(f"Gemini trên máy viết quá {WRITE_TIMEOUT // 60} phút nên đã dừng") from None
        except OSError as err:
            raise WriteError("Máy này không chạy được lệnh gemini", str(err)) from None
    out = done.stdout.decode("utf-8", "replace")
    err = done.stderr.decode("utf-8", "replace")
    # On success the JSON is on stdout; on a failure Gemini CLI 0.74 prints it on stderr instead.
    result = _json_object(out) or _json_object(err)
    failure = result.get("error") if result else None
    if isinstance(failure, dict) and failure.get("code") == GEMINI_NOT_SIGNED_IN:
        raise WriteError(
            "Gemini CLI trên máy chưa đăng nhập: chạy gemini trên máy đó và chọn Login with Google",
            str(failure.get("message") or "")[-MAX_WRITE_DETAIL:],
        )
    if result is None:
        raise WriteError(
            f"Gemini trên máy không trả lời đúng dạng (mã thoát {done.returncode}): kiểm tra đã đăng nhập Gemini CLI "
            "bằng tài khoản Google",
            (err or out)[-MAX_WRITE_DETAIL:],
        )
    if done.returncode != 0 or failure or not isinstance(result.get("response"), str):
        message = failure.get("message") if isinstance(failure, dict) else failure
        text = str(message or result.get("response") or err or out)
        raise WriteError(f"Gemini trên máy báo lỗi: {text.strip()[:200]}", text[-MAX_WRITE_DETAIL:])
    return result["response"]


WRITERS = {"claude": write, "gemini": write_gemini}


def write_one(client: Client, task: dict, engine: str = "claude") -> None:
    request_id = task["id"]
    stop = threading.Event()

    def beat():
        while not stop.wait(HEARTBEAT_SECONDS):
            try:
                client.json("POST", f"/write/{request_id}/heartbeat")
            except (urllib.error.URLError, OSError) as err:
                log.warning("Heartbeat for prompt %s failed: %s", request_id, err)

    threading.Thread(target=beat, daemon=True).start()
    log.info("Prompt %s (%s): %s is writing", request_id, task.get("label", ""), NAMES[engine])
    try:
        try:
            answer = WRITERS[engine](task["prompt"], task.get("model") or "")
        except WriteError as err:
            log.error("Prompt %s failed: %s\n%s", request_id, err.error, err.detail)
            client.json("POST", f"/write/{request_id}/fail", {"error": err.error, "detail": err.detail})
            return
        client.json("POST", f"/write/{request_id}/done", {"answer": answer})
        log.info("Prompt %s done: %s characters", request_id, len(answer))
    except urllib.error.HTTPError as err:
        if err.code != 409:
            raise
        log.warning("Prompt %s: the job no longer waits for it", request_id)
    finally:
        stop.set()


def write_loop(client: Client, once: bool = False, engine: str = "claude") -> int:
    """Ask for this engine's prompts and answer them, one at a time, until stopped."""
    program = (claude_program if engine == "claude" else gemini_program)() or f"chưa tìm thấy lệnh {engine}"
    log.info("%s trên máy đang chờ việc viết (%s)", NAMES[engine], program)
    while True:
        try:
            task = client.json("POST", "/write/claim", {"engine": engine})
            if task.get("id"):
                write_one(client, task, engine)
                continue
        except urllib.error.HTTPError as err:
            if err.code == 401:
                log.error("Token sai hoặc máy đã bị xoá trên Cài đặt › Máy render")
                return 1
            log.warning("Máy chủ trả lỗi %s, thử lại sau %ss", err.code, RETRY_SECONDS)
            time.sleep(RETRY_SECONDS)
            continue
        except (urllib.error.URLError, OSError) as err:
            log.warning("Không kết nối được máy chủ (%s), thử lại sau %ss", err, RETRY_SECONDS)
            time.sleep(RETRY_SECONDS)
            continue
        if once:
            return 0
        time.sleep(WRITE_POLL_SECONDS)


def run(
    server: str, token: str, once: bool = False, claude: bool = False, render: bool = True, gemini: bool = False
) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    client = Client(server, token)
    engines = [engine for engine, on in (("claude", claude), ("gemini", gemini)) if on]
    if engines and not render:
        # The last writing loop runs here; any other beside it.
        for engine in engines[:-1]:
            threading.Thread(target=write_loop, args=(client, once, engine), daemon=True).start()
        return write_loop(client, once, engines[-1])
    for engine in engines:
        threading.Thread(target=write_loop, args=(client, once, engine), daemon=True).start()
    from .render_nodes import MACHINE_KINDS, gpu_on

    log.info("Máy render đang chờ job từ %s (Ctrl+C để dừng)", server)
    log.info("Video mẫu vẽ bằng %s", "card đồ họa" if gpu_on() else "CPU (REELS_NODE_GPU=0)")
    while True:
        try:
            job = client.json("POST", "/claim", {"kinds": list(MACHINE_KINDS)})
            if job.get("job_id"):
                work(client, job["job_id"], job["kind"])
                continue
        except urllib.error.HTTPError as err:
            if err.code == 401:
                log.error("Token sai hoặc máy đã bị xoá trên Cài đặt › Máy render")
                return 1
            log.warning("Máy chủ trả lỗi %s, thử lại sau %ss", err.code, RETRY_SECONDS)
            time.sleep(RETRY_SECONDS)
            continue
        except (urllib.error.URLError, OSError) as err:
            log.warning("Không kết nối được máy chủ (%s), thử lại sau %ss", err, RETRY_SECONDS)
            time.sleep(RETRY_SECONDS)
            continue
        if once:
            return 0
        time.sleep(POLL_SECONDS)


def main(
    server: str | None, token: str | None, once: bool, claude: bool = False, render: bool = True, gemini: bool = False
) -> int:
    server = server or os.environ.get("REELS_SERVER", "")
    token = token or os.environ.get("REELS_NODE_TOKEN", "")
    if not server or not token:
        print("Lỗi: cần REELS_SERVER và REELS_NODE_TOKEN (hoặc --server và --token)")
        return 2
    if not render and not (claude or gemini):
        print("Lỗi: --no-render chỉ dùng cùng --claude hoặc --gemini")
        return 2
    return run(server, token, once, claude, render, gemini)
