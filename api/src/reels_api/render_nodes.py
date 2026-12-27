"""Render machines: a member's own computer renders for the team, so the VPS stays light.

With "Render trên máy render" on (Cài đặt › Máy render), the worker still does every light step of a render or
motion job (narration from ElevenLabs, checks, gathering the files), packs what the render needs into a bundle in
storage, marks the job `node_stage = "ready"` and leaves it running. A machine running `python -m reels_api node`
(node.py) claims it over HTTPS with its token, renders it (FFmpeg, HyperFrames, QC), uploads the result, and the
api finishes the job exactly as the worker would have. A job waits for a machine as long as it takes (the owner's
choice); a machine that stops answering for STALE gives its job back for another to take.

A "Video mẫu" render (Huyền thoại 3D's draft and final, huyen_thoai_3d.py) travels the same way: its bundle holds the
episode's data, photos and voice lines and the template's tool folder (render.mjs, the page, fonts, sounds), and the
machine runs render.mjs with its own Chrome on its graphics card (docs/decisions/2026-12-20-template-video-on-render-machine.md).
Mặt cắt 3D's (mat_cat_3d.py) also runs Python for its sound: the manifest's `python` lists the modules it imports.
"""

import hashlib
import importlib.util
import io
import json
import logging
import os
import re
import shutil
import subprocess
import sys
import time
import zipfile
from dataclasses import asdict
from datetime import timedelta
from pathlib import Path

from sqlalchemy import select, update
from sqlalchemy.orm import Session as DbSession

from .models import AppSetting, Job
from .sessions import now
from .storage import DirectoryStorage

log = logging.getLogger(__name__)

SETTING = "render_on_node"
KINDS = ("render", "motion")
# The job kind of "Video mẫu" (mat_cat.JOB_KIND), named here so a machine never imports the api's database side.
TEMPLATE_KIND = "matcat"
# What a machine on this code renders; one on older code claims without naming kinds and gets KINDS only.
MACHINE_KINDS = (*KINDS, TEMPLATE_KIND)
STALE = timedelta(minutes=10)
ONLINE = timedelta(minutes=1)


class HandedOff(Exception):
    """Raised by a job handler once its bundle is packed: the job stays running until a machine finishes it."""


def enabled(db: DbSession) -> bool:
    row = db.get(AppSetting, SETTING)
    return bool(row and row.value)


def bundle_key(job_id: int) -> str:
    return f"jobs/{job_id}/bundle.zip"


def manifest_key(job_id: int) -> str:
    return f"jobs/{job_id}/manifest.json"


def output_key(job_id: int) -> str:
    return f"jobs/{job_id}/output.mp4"


def pack(db: DbSession, storage: DirectoryStorage, job: Job, manifest: dict, folder: Path) -> None:
    """Zip `folder` (the files the manifest names, with their subfolders) with the manifest, and hand the job to the
    render machines."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_STORED) as bundle:
        bundle.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False))
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                bundle.write(path, path.relative_to(folder).as_posix())
    storage.save_bytes(bundle_key(job.id), buffer.getvalue())
    storage.save_bytes(manifest_key(job.id), json.dumps(manifest, ensure_ascii=False).encode())
    db.execute(update(Job).where(Job.id == job.id).values(node_stage="ready", node_id=None, node_seen_at=None))
    db.commit()
    log.info("Job %s (%s) packed for a render machine", job.id, job.kind)


def manifest_of(storage: DirectoryStorage, job_id: int) -> dict:
    return json.loads(storage.path(manifest_key(job_id)).read_bytes())


def claim(db: DbSession, node_id: int, kinds: tuple[str, ...] = KINDS) -> Job | None:
    """The oldest job of `kinds` waiting for a machine, after giving back those whose machine went silent."""
    db.execute(
        update(Job)
        .where(Job.status == "running", Job.node_stage == "taken", Job.node_seen_at < now() - STALE)
        .values(node_stage="ready", node_id=None, node_seen_at=None)
    )
    job = db.scalar(
        select(Job)
        .where(Job.status == "running", Job.node_stage == "ready", Job.kind.in_(kinds))
        .order_by(Job.id)
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    if job is not None:
        job.node_stage, job.node_id, job.node_seen_at = "taken", node_id, now()
    db.commit()
    return job


def clean(storage: DirectoryStorage, job_id: int) -> None:
    storage.delete_prefix(f"jobs/{job_id}/")


# --- What a machine does with a bundle (also what the worker does when no machine is used) ---


def render_bundle(folder: Path, manifest: dict) -> dict:
    """Render the bundle unpacked in `folder` to folder/output.mp4; returns its seconds, the render time and its QC."""
    from reels_render import render_video
    from reels_render.ffmpeg import find_tools, probe
    from reels_render.options import RenderOptions
    from reels_render.script import parse_script

    from . import motion, qc

    output = folder / "output.mp4"
    started = time.monotonic()
    if manifest["kind"] == "template":
        return render_template(folder, manifest, started)
    if manifest["kind"] == "motion":
        photo = folder / manifest["photo"] if manifest.get("photo") else None
        made = motion.render_clip(folder / "work", manifest["html"], manifest["seconds"], photo)
        made.replace(output)
        return {"seconds": manifest["seconds"], "elapsed": round(time.monotonic() - started, 1), "qc": None}
    music = folder / manifest["music"] if manifest.get("music") else None
    render_video(
        parse_script(manifest["data"], base_dir=folder),
        output,
        music=music,
        music_volume=manifest["music_volume"],
        music_start=manifest["music_start"],
        options=RenderOptions(**manifest["options"]),
    )
    seconds = float(probe(find_tools().ffprobe, output)["format"]["duration"])
    elapsed = round(time.monotonic() - started, 1)
    return {"seconds": seconds, "elapsed": elapsed, "qc": qc.measure(output, expect_sound=manifest["expect_sound"])}


def options_dict(options) -> dict:
    """The render options for a machine. `backdrop` is sent only when on: a machine on older code renders slide
    videos as before, and refuses a backdrop video (an option it does not know) instead of rendering it wrong."""
    values = asdict(options)
    # Each sent only when on, for the same reason: `clip_blur` (blurred boxes on a clip) and `clip_loop` (a
    # scene's "Lặp clip"), `text_shade` (the dark band behind the text) and `inset_layout` (full-width inset photos).
    switches = ("backdrop", "clip_blur", "logo", "corner_logo", "clip_loop", "text_shade", "text_hold", "title_effects")
    for name in (*switches, "inset_layout"):
        if not values[name]:
            del values[name]
    # Likewise the PC Shopee look, unless it is the first one.
    for name, default in (
        ("pc_style", "neon_game"),
        ("pc_title_style", "brand_navy"),
        ("title_layout", "box"),
        ("scene_text_layout", "box"),
    ):
        if values[name] == default:
            del values[name]
    # The logo's own place and size only when set. `layout_profile` is always sent: a machine on code from before it
    # would put the text and the logo where they used to go.
    for name in ("logo_position", "logo_size"):
        if values[name] is None:
            del values[name]
    # Likewise "Hiệu ứng" (reels_render.grade), each only when on: an older machine would render without it.
    for name, default in (
        ("color_look", "none"),
        ("auto_brightness", False),
        ("normalize_scenes", False),
        ("grain", "off"),
        ("vignette", False),
    ):
        if values[name] == default:
            del values[name]
    # Likewise the text boxes' font, unless it is the original.
    if values["text_font"] == "be_vietnam":
        del values["text_font"]
    # Likewise "Dạng chữ" only when the text is drawn as typed: an older machine would draw it in capitals.
    for name in ("text_case", "title_text_case"):
        if values[name] == "upper":
            del values[name]
    return values


# --- A "Video mẫu" render on a machine (manifest kind "template") ---


class TemplateRenderError(Exception):
    """A template render the machine could not finish: the Vietnamese reason and render.mjs's output."""

    def __init__(self, message: str, detail: str = ""):
        super().__init__(message)
        self.message, self.detail = message, detail


def tool_cache() -> Path:
    """Where a machine keeps each template's tool folder with its node_modules, installed once per version."""
    base = os.environ.get("LOCALAPPDATA") or str(Path.home() / ".cache")
    return Path(base) / "reels-templates"


def tool_hash(files: list[tuple[str, bytes]]) -> str:
    digest = hashlib.sha256()
    for name, data in sorted(files):
        digest.update(name.encode() + b"\0" + hashlib.sha256(data).digest())
    return digest.hexdigest()[:16]


def _npm() -> str:
    found = shutil.which("npm.cmd" if sys.platform == "win32" else "npm") or shutil.which("npm")
    if not found:
        raise TemplateRenderError("Máy render chưa cài Node.js 22 (winget install OpenJS.NodeJS.LTS)")
    return found


def prepare_tool(source: Path, template: str, digest: str) -> Path:
    """The bundle's tool folder copied to this machine's cache and `npm ci` run there, once per tool version; a
    folder left half-installed by a stopped run is installed again."""
    target = tool_cache() / f"{template}-{digest}"
    if (target / ".ready").is_file():
        return target
    shutil.rmtree(target, ignore_errors=True)
    shutil.copytree(source, target)
    log.info("Cài bộ dựng %s (%s) lần đầu: npm ci", template, digest)
    done = subprocess.run(
        [_npm(), "ci", "--omit=dev", "--no-audit", "--no-fund"],
        cwd=target,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=600,
    )
    if done.returncode != 0:
        raise TemplateRenderError("Máy render không cài được bộ dựng (npm ci)", (done.stdout + done.stderr)[-3000:])
    (target / ".ready").write_text(digest, encoding="utf-8")
    return target


def gpu_on() -> bool:
    """Chrome draws the 3D on the graphics card unless REELS_NODE_GPU=0 (a computer without a usable one)."""
    return os.environ.get("REELS_NODE_GPU", "1").strip() != "0"


def _python_args(modules: list[str] | None) -> list[str]:
    """`--python <this Python>` for a tool that runs Python itself, after checking this one has what it imports."""
    if not modules:
        return []
    missing = [name for name in modules if importlib.util.find_spec(name) is None]
    if missing:
        raise TemplateRenderError(
            f"Máy render thiếu thư viện Python {', '.join(missing)}: tắt máy render rồi chạy lại render-node.ps1"
        )
    return ["--python", sys.executable]


LAYOUT_LINE = "LAYOUT "


def _blocking(output: str) -> list[dict]:
    found = [line[len(LAYOUT_LINE) :] for line in output.splitlines() if line.startswith(LAYOUT_LINE)]
    try:
        issues = json.loads(found[-1]) if found else []
    except ValueError:
        return []
    return [i for i in issues if isinstance(i, dict) and i.get("level") == "blocking"]


def render_template(folder: Path, manifest: dict, started: float) -> dict:
    """render.mjs of the bundle's tool folder (installed in the machine's cache) to folder/output.mp4: the layout
    check first when the manifest asks for it (the final), then the render, on the graphics card."""
    from reels_render.ffmpeg import find_tools, probe

    from .mat_cat import MatCatError, run_render

    python = _python_args(manifest.get("python"))
    tool = prepare_tool(folder / "tool", manifest["template"], manifest["tool_hash"])
    gpu = ["--gpu"] if gpu_on() else []
    data = str(folder / manifest["data"])
    voice = ["--voice-dir", str(folder / manifest["voice_dir"])] if manifest.get("voice_dir") else []
    output = folder / "output.mp4"
    logs = []
    try:
        if manifest.get("check"):
            text, code = run_render([data, "--check", *voice, *gpu], manifest["check_timeout"], folder=tool)
            logs.append(text)
            blocking = _blocking(text)
            if code != 0 or blocking:
                detail = "\n".join(f"{i['scene']}: {i['issue']} «{i['text']}»" for i in blocking)
                raise TemplateRenderError(
                    "Bố cục chưa qua kiểm tra: " + (blocking[0]["issue"] if blocking else "lỗi khi kiểm"),
                    detail or text[-3000:],
                )
        text, code = run_render(
            [data, "--out", str(output), *manifest.get("args", []), *voice, *python, *gpu],
            manifest["timeout"],
            folder=tool,
        )
    except MatCatError as err:
        raise TemplateRenderError(err.message, err.detail) from None
    logs.append(text)
    if code != 0 or not output.is_file():
        told = re.findall(r"^LỖI: (.+)$", text, re.M)  # the tool's own reason, when it gives one
        reason = f": {told[-1][:200]}" if told else ""
        raise TemplateRenderError(f"Dựng video không thành công (máy render){reason}", text[-3000:])
    timeline = None
    for line in text.splitlines():
        if line.startswith("TIMELINE "):
            try:
                timeline = json.loads(line[len("TIMELINE ") :])
            except ValueError:
                timeline = None
    seconds = float(probe(find_tools().ffprobe, output)["format"]["duration"])
    return {
        "seconds": seconds,
        "elapsed": round(time.monotonic() - started, 1),
        "qc": None,
        "timeline": timeline,
        "log": "\n".join(logs)[-3000:],
    }
