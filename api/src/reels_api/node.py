"""`python -m reels_api node`: a member's computer renders the team's jobs (render_nodes.py).

It asks the api for a job every few seconds with its token, downloads the job's bundle, renders it with this
computer's FFmpeg (HyperFrames for a motion scene, and render.mjs in Chrome on the graphics card for a "Video mẫu"
render; REELS_NODE_GPU=0 draws it on the CPU), measures QC, uploads the MP4 and says it is done. It never
touches the database or the storage itself, only /api/node/... over HTTPS. A lost connection is retried, also while
the finished MP4 is sent, so a dropped upload does not cost another render; a render that fails is reported with
FFmpeg's or HyperFrames' reason, so the job fails on the video page as any other.

With --claude it also writes for "Claude trên máy (Claude Code)" (claude_local.py): a second loop asks for prompts,
answers each with this computer's own `claude -p` (signed in to the member's Claude plan, every tool off, no MCP, no
session kept) and sends the text back. --no-render keeps only that loop, for a computer without FFmpeg.

Set REELS_SERVER (the web address, e.g. https://reels.example.com) and REELS_NODE_TOKEN (shown once when the machine
is added on Cài đặt › Máy render), or pass --server and --token. REELS_CLAUDE_BIN names the `claude` program when it is
not on PATH.
"""

import http.client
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
from collections.abc import Callable
from pathlib import Path

log = logging.getLogger("reels_api.node")

POLL_SECONDS = 5
RETRY_SECONDS = 15
SEND_TRIES = 40  # ten minutes and more for a dropped connection to come back: the render took up to an hour or two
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


def _insist(what: str, send: Callable[[], object]) -> None:
    """Send again when the connection drops or the server is briefly away; a refusal (4xx) is raised at once."""
    for tries in range(1, SEND_TRIES + 1):
        try:
            send()
            return
        except (urllib.error.URLError, OSError, http.client.HTTPException) as err:
            refused = isinstance(err, urllib.error.HTTPError) and err.code < 500
            if refused or tries == SEND_TRIES:
                raise
            log.warning("Gửi %s bị ngắt (%s), gửi lại sau %ss", what, err, RETRY_SECONDS)
        time.sleep(RETRY_SECONDS)


def _tell_done(client: Client, job_id: int, result: dict) -> None:
    """`done`, where a 409 after a try whose answer was lost means the server already has it."""
    tried = False

    def send():
        nonlocal tried
        again, tried = tried, True
        try:
            client.json("POST", f"/jobs/{job_id}/done", result)
        except urllib.error.HTTPError as err:
            if not (again and err.code == 409):
                raise

    _insist("kết quả", send)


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
            # The MP4 lives only in this folder, so a dropped connection here must not end the job.
            _insist("video", lambda: client.upload(f"/jobs/{job_id}/output", work_folder / "output.mp4"))
            _tell_done(client, job_id, result)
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


def write_one(client: Client, task: dict) -> None:
    request_id = task["id"]
    stop = threading.Event()

    def beat():
        while not stop.wait(HEARTBEAT_SECONDS):
            try:
                client.json("POST", f"/write/{request_id}/heartbeat")
            except (urllib.error.URLError, OSError) as err:
                log.warning("Heartbeat for prompt %s failed: %s", request_id, err)

    threading.Thread(target=beat, daemon=True).start()
    log.info("Prompt %s (%s): Claude is writing", request_id, task.get("label", ""))
    try:
        try:
            answer = write(task["prompt"], task.get("model") or "")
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


def write_loop(client: Client, once: bool = False) -> int:
    """Ask for prompts and answer them, one at a time, until stopped."""
    log.info("Claude trên máy đang chờ việc viết (%s)", claude_program() or "chưa tìm thấy lệnh claude")
    while True:
        try:
            task = client.json("POST", "/write/claim")
            if task.get("id"):
                write_one(client, task)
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


def run(server: str, token: str, once: bool = False, claude: bool = False, render: bool = True) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    client = Client(server, token)
    if claude and not render:
        return write_loop(client, once)
    if claude:
        threading.Thread(target=write_loop, args=(client, once), daemon=True).start()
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


def main(server: str | None, token: str | None, once: bool, claude: bool = False, render: bool = True) -> int:
    server = server or os.environ.get("REELS_SERVER", "")
    token = token or os.environ.get("REELS_NODE_TOKEN", "")
    if not server or not token:
        print("Lỗi: cần REELS_SERVER và REELS_NODE_TOKEN (hoặc --server và --token)")
        return 2
    if not render and not claude:
        print("Lỗi: --no-render chỉ dùng cùng --claude")
        return 2
    return run(server, token, once, claude, render)
