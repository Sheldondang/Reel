"""The two QC rounds of a "Video mẫu" template that asks for them (docs/decisions/2026-12-23-dai-chien-vs-template.md).

Round 1 is the data and the stills: the template's `validate` and the page's layout check, then a member's confirmation;
without it neither the draft nor the voice (which costs money) is made. Round 2 is the rendered video: picture and sound
are measured here on the draft and again on the final, then a member confirms having watched and listened; without it the
video is not sent to Chờ duyệt. An error stops the next step, a warning is only shown.

A template opts in with `QC_ROUNDS`: for each round, what a person has to judge. What was measured and who confirmed is
`TemplateVideoJob.qc_json`, valid for one script version.
"""

import io
import re
import subprocess
from datetime import UTC, datetime
from pathlib import Path
from types import ModuleType

from PIL import Image, ImageFilter

from reels_render.errors import FFmpegError
from reels_render.ffmpeg import find_tools, probe

from .errors import ApiError
from .models import TemplateVideoJob, User

SIZES = {"draft": (540, 960), "final": (1080, 1920)}
FPS = "30/1"
SECONDS = (30, 60)  # a template with another length passes its own
LOUDNESS = (-16.0, -13.0)  # LUFS, around the -14 the render aims at
PEAK = -1.0  # dBFS
FIRST_LOOK = 0.1  # seconds; the first two frames are the cover (render.mjs), so the opening itself starts after them
FIRST_EDGES = 2.0  # per cent of the picture that is an edge; a background alone is below it
MEASURE_TIMEOUT = 300
_MEASURE = (
    "[0:v]scale=270:-1,blackdetect=d=0.1:pix_th=0.06,freezedetect=n=0.0005:d=0.8[v];"
    "[0:a]silencedetect=n=-45dB:d=0.7,ebur128=peak=true[a]"
)


def edge_share(picture: Image.Image) -> float:
    """How much of a frame is drawn on, in per cent: shapes and text have edges, an empty background has next to none."""
    edges = picture.convert("L").resize((270, 480)).filter(ImageFilter.FIND_EDGES).crop((2, 2, 268, 478))
    histogram = edges.histogram()
    return round(100 * sum(histogram[60:]) / sum(histogram), 1)


def _number(pattern: str, text: str) -> float | None:
    found = re.search(pattern, text)
    return float(found.group(1)) if found else None


def measure(file: Path, step: str, length: tuple[int, int] = SECONDS) -> list[dict]:
    """What is measured on a rendered MP4: [{name, value, ok}]."""
    tools = find_tools()
    info = probe(tools.ffprobe, file)
    video = next((s for s in info["streams"] if s["codec_type"] == "video"), {})
    seconds = float(info["format"]["duration"])
    size = (video.get("width"), video.get("height"))
    rows: list[dict] = []

    def row(name: str, value: str, ok: bool) -> None:
        rows.append({"name": name, "value": value, "ok": bool(ok)})

    row("Khung hình", f"{size[0]}×{size[1]}", size == SIZES[step])
    row("Số hình mỗi giây", str(video.get("r_frame_rate", "")).removesuffix("/1"), video.get("r_frame_rate") == FPS)
    row(f"Thời lượng {length[0]}–{length[1]} giây", f"{seconds:.1f} giây", length[0] <= seconds <= length[1])
    if not any(s["codec_type"] == "audio" for s in info["streams"]):
        row("Có tiếng", "không", False)
        return rows
    done = subprocess.run(
        [tools.ffmpeg, "-hide_banner", "-nostats", "-i", str(file), "-filter_complex", _MEASURE]
        + ["-map", "[v]", "-map", "[a]", "-f", "null", "-"],
        capture_output=True,
        encoding="utf-8",
        errors="replace",
        timeout=MEASURE_TIMEOUT,
    )
    if done.returncode != 0:
        raise FFmpegError("Không đo được video", done.stderr[-2000:])
    log = done.stderr
    black, frozen = log.count("black_start"), log.count("freeze_start")
    row("Đoạn đen", "không có" if not black else f"{black} đoạn", not black)
    row("Đứng hình", "không có" if not frozen else f"{frozen} đoạn", not frozen)
    quiet = [t for t in map(float, re.findall(r"silence_start: (-?[\d.]+)", log)) if t < seconds - 1.2]
    row("Mất tiếng giữa chừng", "không có" if not quiet else f"ở giây {quiet[0]:.1f}", not quiet)
    summary = log[log.rfind("Summary") :]
    loud, peak = _number(r"I:\s+(-?[\d.]+) LUFS", summary), _number(r"Peak:\s+(-?[\d.]+) dBFS", summary)
    row(
        "Độ to −16 đến −13 LUFS",
        "không đo được" if loud is None else f"{loud:g} LUFS",
        loud is not None and LOUDNESS[0] <= loud <= LOUDNESS[1],
    )
    row(
        "Đỉnh tiếng dưới −1 dBFS",
        "không đo được" if peak is None else f"{peak:g} dBFS",
        peak is not None and peak <= PEAK,
    )
    shot = subprocess.run(
        [tools.ffmpeg, "-v", "error", "-ss", str(FIRST_LOOK), "-i", str(file)]
        + ["-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"],
        capture_output=True,
        timeout=60,
    )
    share = edge_share(Image.open(io.BytesIO(shot.stdout))) if shot.stdout else 0.0
    row("Khung mở đầu không trống", f"{share:g}% nét", share >= FIRST_EDGES)
    return rows


# ---------- what is kept on the video ----------


def _current(tv: TemplateVideoJob) -> dict:
    kept = tv.qc_json or {}
    return dict(kept) if kept.get("version") == tv.script_version else {"version": tv.script_version}


def record(
    tv: TemplateVideoJob,
    step: str,
    file: Path,
    extra: list[dict] | None = None,
    seconds: tuple[int, int] = SECONDS,
) -> str:
    """Measures the draft or the final and keeps the result; a new final has not been watched yet, so round 2 is asked
    again. Never loses the render: a file that cannot be measured is itself an error of the round. The log's lines."""
    try:
        rows = measure(file, step, seconds)
    except (FFmpegError, OSError, subprocess.SubprocessError, KeyError, ValueError) as err:
        rows = [{"name": "Đo hình và tiếng", "value": f"không đo được ({type(err).__name__})", "ok": False}]
    rows += extra or []
    kept = _current(tv)
    kept[step] = rows
    if step == "final":
        kept["confirmed"] = {k: v for k, v in (kept.get("confirmed") or {}).items() if k != "2"}
    tv.qc_json = kept
    return "\n".join(f"QC vòng 2 ({step}): {'OK ' if r['ok'] else 'LỖI'} {r['name']} = {r['value']}" for r in rows)


def _failed(rows: list[dict] | None) -> list[str]:
    return [f"{r['name']}: {r['value']}" for r in rows or [] if not r["ok"]]


def _layout_errors(tv: TemplateVideoJob) -> list[str]:
    layout = (tv.timeline_json or {}).get("layout") or []
    return [f"{i.get('issue')} «{i.get('text')}»" for i in layout if i.get("level") == "blocking"]


def _confirmed(tv: TemplateVideoJob, number: int) -> dict | None:
    return (_current(tv).get("confirmed") or {}).get(str(number))


def state(kind: ModuleType, tv: TemplateVideoJob) -> list[dict] | None:
    """The rounds for the page: what a person judges, what was measured, who confirmed; None without QC_ROUNDS."""
    rounds = getattr(kind, "QC_ROUNDS", None)
    if not rounds:
        return None
    kept = _current(tv)
    layout = _layout_errors(tv)
    measured = {
        1: [{"name": "Bố cục ảnh tĩnh", "value": "; ".join(layout) or "không tràn chữ", "ok": not layout}]
        if tv.stills
        else [],
        2: kept.get("final") if tv.final_key else kept.get("draft") if tv.draft_key else [],
    }
    ready = {1: bool(tv.stills) and not layout, 2: bool(tv.final_key) and not _failed(kept.get("final"))}
    return [
        {
            "round": n,
            "title": title,
            "ask": list(ask),
            "measured": measured[n] or [],
            "can_confirm": ready[n],
            "confirmed": _confirmed(tv, n),
        }
        for n, (title, ask) in enumerate(rounds, start=1)
    ]


def _refuse(message: str) -> None:
    raise ApiError(409, "qc_not_passed", message)


def ensure_step(kind: ModuleType, tv: TemplateVideoJob, step: str) -> None:
    """Before the draft, the voice and the final started by a member: round 1, and what the draft measured."""
    if not getattr(kind, "QC_ROUNDS", None) or step not in ("draft", "voice", "final"):
        return
    if not _confirmed(tv, 1):
        _refuse("Hãy dựng ảnh tĩnh, xem rồi xác nhận QC vòng 1 (bước Xem trước) trước khi đi tiếp")
    if errors := _layout_errors(tv):
        _refuse("QC vòng 1 chưa đạt: " + "; ".join(errors[:3]))
    if step != "draft" and tv.draft_key and (errors := _failed(_current(tv).get("draft"))):
        _refuse("Bản nháp chưa đạt QC vòng 2: " + "; ".join(errors[:3]))


def publish_problem(kind: ModuleType, tv: TemplateVideoJob) -> str | None:
    """Why the final may not be sent to Chờ duyệt yet, or None."""
    if not getattr(kind, "QC_ROUNDS", None):
        return None
    kept = _current(tv)
    if not kept.get("final"):
        return "Bản cuối chưa được đo QC vòng 2, hãy dựng lại bản cuối"
    if errors := _failed(kept["final"]):
        return "Bản cuối chưa đạt QC vòng 2: " + "; ".join(errors[:3])
    if not _confirmed(tv, 2):
        return "Hãy xem, nghe bản cuối rồi xác nhận QC vòng 2 (bước Bản cuối) trước khi gửi duyệt"
    return None


def confirm(kind: ModuleType, tv: TemplateVideoJob, number: int, user: User | None) -> None:
    """A member says the part a machine cannot judge is right; the same member may do both rounds."""
    rounds = state(kind, tv)
    if rounds is None:
        raise ApiError(400, "no_qc", "Mẫu này không có vòng QC")
    if number not in range(1, len(rounds) + 1):
        raise ApiError(422, "invalid_value", "Không có vòng QC này")
    if not rounds[number - 1]["can_confirm"]:
        _refuse("Vòng QC này chưa xác nhận được: cần dựng xong và hết lỗi máy đo trước")
    kept = _current(tv)
    who = {"user_id": user.id if user else None, "name": user.name if user else ""}
    kept["confirmed"] = {
        **(kept.get("confirmed") or {}),
        str(number): {**who, "at": datetime.now(UTC).isoformat(timespec="seconds")},
    }
    tv.qc_json = kept
