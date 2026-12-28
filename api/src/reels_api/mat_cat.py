"""The "Mặt cắt 2D – Tèo Tự Chế" video of "Video mẫu" (docs/decisions/2026-12-17-template-video-mat-cat-2d.md).

The video is drawn by code, no photos or clips: the render core is `tools/video-mat-cat-2d` (engine.js in headless
Chrome and render.mjs, run as it is with Node, never rewritten here). This module is everything around it: the script's
checks (spec section 5), the estimated times, the job steps the worker runs (`stills`, `draft`, `final`, `timing`, `script`),
and the prompt that has an AI write the script.
"""

import hashlib
import json
import logging
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import unicodedata
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import select, update
from sqlalchemy.orm import Session as DbSession

from reels_render.ffmpeg import find_tools

from . import config, render_nodes, service_usage, source_keys, tts
from .claude import ClaudeError, ScriptOutputError, json_object
from .errors import ApiError
from .models import AppSetting, Job, KnowledgeTopic, TemplateVideoJob, TemplateVideoRender
from .script_rules import DEFAULT_BANNED_WORDS, banned_hits
from .storage import DirectoryStorage

log = logging.getLogger("reels_api.mat_cat")

JOB_KIND = "matcat"
TEMPLATE_KEY = "mat-cat-2d"
TEMPLATE_NAME = "Mặt cắt 2D – Tèo Tự Chế"
DESCRIPTION = (
    "Minh họa 2D nhìn ngang mặt cắt (thấy bên trong đất, bể, hầm), lời đọc theo vòng “Nhưng… / nên…”, mỗi câu có vật "
    "mọc ra đúng lúc đọc tới từ khóa, nhân vật Tèo làm từng việc. Dài 50–70 giây."
)
TAGS = ["2D", "Tèo Tự Chế"]
DEFAULT_TOPIC = "Tèo Tự Chế"  # the group the hub picks for this template ("theo mẫu"); the member can change it
UPLOAD_VOICE = True  # one voice file for the whole video, matched to the sentences (the "timing" step)

# What a member may start from the page, and what each step is called in the job log.
STEPS = {
    "script": "AI viết kịch bản mặt cắt 2D",
    "stills": "Ảnh tĩnh mặt cắt 2D",
    "draft": "Bản nháp mặt cắt 2D",
    "voice": "Tạo giọng mặt cắt 2D",
    "timing": "Khớp giọng mặt cắt 2D",
    "final": "Bản cuối mặt cắt 2D",
    "music": "Trộn lại tiếng với nhạc nền mới",  # Huyền thoại 3D only (huyen_thoai_3d.MUSIC)
}
# The steps the running worker said it runs (worker.announce_steps), kept in app_settings under this key.
WORKER_STEPS = "worker_template_steps"


# Every worker since "Video mẫu" began runs these; a step added later waits until the worker has said it runs it.
BASE_STEPS = ("script", "stills", "draft", "voice", "timing", "final")
UPDATING = "Máy chủ đang cập nhật phần dựng video (worker chưa chạy bản mới), hãy thử lại sau vài phút"


def worker_steps_value() -> dict:
    return {"steps": sorted(STEPS)}


def worker_runs(db: DbSession, step: str) -> bool:
    if step in BASE_STEPS:
        return True
    row = db.get(AppSetting, WORKER_STEPS)
    return bool(row and isinstance(row.value, dict) and step in (row.value.get("steps") or []))


def ensure_worker_runs(db: DbSession, tv: TemplateVideoJob, step: str) -> None:
    """The api deploys before the worker: refuse (409) a step the running worker has not said it runs, and a draft or
    final with the episode's music on a worker that does not know music (it would render the template's own)."""
    needs = [step]
    if step in ("draft", "final") and tv.music_key:
        needs.append("music")
    if not all(worker_runs(db, need) for need in needs):
        raise ApiError(409, "worker_updating", UPDATING)


BUSY = (
    "stills_running",
    "rendering",
    "final_rendering",
    "timing_running",
    "script_running",
    "voice_running",
    "music_running",
)
TIMEOUTS = {"stills": 120, "timing": 180, "voice": 180, "draft": 600, "final": 600}
MAX_VOICE_BYTES = 50 * 1024 * 1024
VOICE_TYPES = {"wav": "audio/wav", "mp3": "audio/mpeg"}
SENTENCE_GAP = 0.7  # seconds of silence after each sentence of a made voice (the spec's tao-giong.py)
STILL_AT = 0.75  # a still is taken at this share of its sentence

SENTENCES = (12, 16)
SECONDS = (50, 70)
MAX_SECONDS = 90
HARD_MAX_SENTENCES = 30
ANIMS = (
    "pop", "drop", "grow", "growX", "wipe", "dig", "rise", "slideL", "slideR", "fade", "draw", "none",
)  # fmt: skip
SFX = ("pop", "thud", "whoosh", "ding", "boom")
FX_TYPES = ("flash", "shake", "tint")
EASES = ("linear", "out", "inOut", "back", "bounce")
MARKS = "*^~"


# ---------- what the engine can draw ----------


def tool_dir() -> Path:
    """The folder with render.mjs and engine/: MATCAT_DIR, or tools/video-mat-cat-2d of the repository."""
    raw = config.read_env("MATCAT_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-mat-cat-2d"


_lists: dict[Path, dict[str, list[str]]] = {}


def engine_lists() -> dict[str, list[str]]:
    """`type`, `pose` and `tool` the engine knows, read from engine.js itself (spec: the page takes them from the engine,
    not a fixed list); `anim`, `sfx`, `fx` and `ease` are the spec's."""
    folder = tool_dir()
    if folder not in _lists:
        try:
            source = (folder / "engine" / "engine.js").read_text(encoding="utf-8")
        except OSError:
            raise ApiError(
                503,
                "engine_missing",
                f"Máy chủ chưa có bộ dựng video mẫu ({folder}). Kiểm tra MATCAT_DIR hoặc thư mục tools/video-mat-cat-2d.",
            ) from None
        types = sorted(set(re.findall(r"^\s*D\.(\w+)\s*=", source, re.M)))
        block = source[source.index("const TOOL = {") :]
        tools = sorted(set(re.findall(r"^    (\w+):", block[: block.index("\n  };")], re.M)))
        poses = re.search(r"const P = \{(.*?)\};", source, re.S)
        found = set(re.findall(r"(\w+): \[\[", poses.group(1) if poses else "")) | set(
            re.findall(r"pose === '(\w+)'", source)
        )
        _lists[folder] = {
            "type": types,
            "pose": sorted(found),
            "tool": tools,
            "anim": list(ANIMS),
            "sfx": list(SFX),
            "fx": list(FX_TYPES),
            "ease": list(EASES),
        }
    return _lists[folder]


# ---------- the script: words, times, checks ----------


def _words(text: str) -> list[str]:
    for mark in MARKS:
        text = text.replace(mark, " ")
    return text.split()


def _weight(word: str) -> float:
    """The engine's `syl()`: a syllable, more for a pause mark and for digits."""
    n = 1.0
    if re.search(r"[,;:]$", word):
        n += 1.2
    if re.search(r"[.!?…]$", word):
        n += 1.6
    if re.search(r"\d", word):
        n += len(re.sub(r"\D", "", word)) * 0.6
    return n


def _norm(text: str) -> str:
    return re.sub(r'[.,!?;:…"“”()]', "", unicodedata.normalize("NFC", text.lower()))


def sentence_times(script: dict, timing: list | None = None) -> list[tuple[float, float]]:
    """Where each sentence starts and ends: the voice's `timing` when it has one, else the engine's estimate."""
    meta = script.get("meta") if isinstance(script.get("meta"), dict) else {}
    rate = float(meta.get("syllablesPerSec") or 4.6)
    gap = float(meta.get("gap") if meta.get("gap") is not None else 0.25)
    t = float(meta.get("lead") if meta.get("lead") is not None else 0.3)
    out = []
    for i, sentence in enumerate(script.get("sentences") or []):
        if timing and i < len(timing) and isinstance(timing[i], list) and len(timing[i]) == 2:
            out.append((float(timing[i][0]), float(timing[i][1])))
            continue
        total = sum(_weight(w) for w in _words(str(sentence.get("text", "")))) or 1
        t1 = t + total / rate
        out.append((t, t1))
        t = t1 + gap
    return out


def estimated_seconds(script: dict, timing: list | None = None) -> float:
    times = sentence_times(script, timing)
    meta = script.get("meta") if isinstance(script.get("meta"), dict) else {}
    tail = float(meta.get("tail") if meta.get("tail") is not None else 3.2)
    return (times[-1][1] if times else 0) + tail


MAX_READ = 300  # characters of a sentence's spoken line


def spoken_line(sentence: dict) -> str:
    """What a sentence is read as (spec section 8.2): its "read" line when it has one, numbers and English names written
    as they are said ("hai mét rưỡi", "đê đê rê bốn"), else its "text" without the colour marks. The subtitle is always
    "text"."""
    read = sentence.get("read")
    if isinstance(read, str) and read.strip():
        return " ".join(read.split())
    return " ".join(_words(str(sentence.get("text", ""))))


def voice_lines(script: dict) -> list[str]:
    """The text to read, one sentence a line, without the colour marks."""
    return [spoken_line(s) for s in script.get("sentences") or []]


def issue(code: str, message: str, sentence: int | None = None, keyword: str | None = None) -> dict:
    """`sentence` counts from 1, as the page shows it."""
    return {"code": code, "message": message, "sentence": sentence, "keyword": keyword}


def _walk_at(node, found: list) -> None:
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "at" and isinstance(value, str) and value.startswith("@"):
                found.append(value)
            else:
                _walk_at(value, found)
    elif isinstance(node, list):
        for value in node:
            _walk_at(value, found)


def _keyword_words(at: str) -> list[str]:
    text = at[1:]
    match = re.match(r"^(.*?)([+-]\d+(\.\d+)?)$", text)
    if match and match.group(1):
        text = match.group(1)
    return _norm(text).split()


def _object_issues(obj: object, where: str, number: int | None, lists: dict, found: list) -> None:
    if not isinstance(obj, dict):
        found.append(issue("bad_object", f"{where}: vật phải là một object", number))
        return
    if "type" in obj and obj["type"] not in lists["type"]:
        found.append(issue("bad_type", f"{where}: không có kiểu hình “{obj['type']}”", number))
    if obj.get("anim") not in (None, *lists["anim"]):
        found.append(issue("bad_anim", f"{where}: “anim” {obj['anim']!r} không hợp lệ", number))
    if obj.get("sfx") not in (None, False, *lists["sfx"]):
        found.append(issue("bad_sfx", f"{where}: “sfx” {obj['sfx']!r} không hợp lệ", number))
    _prop_issues(obj, where, number, lists, found)
    holding = obj.get("holding")
    if isinstance(holding, dict) and holding.get("type") not in lists["type"]:
        found.append(issue("bad_type", f"{where}: vật đang cầm có kiểu “{holding.get('type')}” không hợp lệ", number))


def _prop_issues(props: dict, where: str, number: int | None, lists: dict, found: list) -> None:
    if props.get("pose") not in (None, *lists["pose"]):
        found.append(issue("bad_pose", f"{where}: dáng “{props['pose']}” không hợp lệ", number))
    for name in ("tool", "toolBack"):
        if props.get(name) not in (None, "", *lists["tool"]):
            found.append(issue("bad_tool", f"{where}: dụng cụ “{props[name]}” không hợp lệ", number))


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """The checks of spec section 5. `errors` stop a save, `warnings` are shown and do not."""
    errors: list[dict] = []
    warnings: list[dict] = []
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Kịch bản phải là một object JSON")], "warnings": [], "seconds": 0}
    lists = engine_lists()
    sentences = script.get("sentences")
    world = script.get("world")
    if not isinstance(script.get("meta", {}), dict):
        errors.append(issue("shape", "“meta” phải là một object"))
    if not isinstance(world, dict) or not isinstance(world.get("objects"), list):
        errors.append(issue("shape", "Thiếu “world.objects” (danh sách vật có từ đầu)"))
        world = {"objects": []}
    if not isinstance(sentences, list) or not sentences:
        errors.append(issue("shape", "Thiếu “sentences” (danh sách câu)"))
        return {"errors": errors, "warnings": warnings, "seconds": 0}
    if any(not isinstance(s, dict) or not isinstance(s.get("text"), str) or not s["text"].strip() for s in sentences):
        errors.append(issue("shape", "Mỗi câu phải là object có “text” không rỗng"))
        return {"errors": errors, "warnings": warnings, "seconds": 0}
    if len(sentences) > HARD_MAX_SENTENCES:
        errors.append(issue("too_many", f"Quá nhiều câu ({len(sentences)}), tối đa {HARD_MAX_SENTENCES}"))
        return {"errors": errors, "warnings": warnings, "seconds": 0}

    ids: set[str] = set()

    def define(obj: object, where: str, number: int | None) -> None:
        _object_issues(obj, where, number, lists, errors)
        if isinstance(obj, dict) and obj.get("id") is not None:
            if obj["id"] in ids:
                errors.append(issue("duplicate_id", f"{where}: id “{obj['id']}” bị trùng", number))
            ids.add(obj["id"])

    for obj in world["objects"]:
        define(obj, "Bối cảnh", None)

    for n, sentence in enumerate(sentences, start=1):
        where = f"Câu {n}"
        for obj in sentence.get("add") or []:
            define(obj, where, n)
        words = [_norm(w) for w in _words(sentence["text"])]
        at_values: list[str] = []
        _walk_at(sentence, at_values)
        for at in at_values:
            key = _keyword_words(at)
            if not key or not any(words[i : i + len(key)] == key for i in range(len(words))):
                errors.append(
                    issue("missing_keyword", f"{where}: từ khóa “{at[1:]}” không có trong lời của câu", n, at[1:])
                )
        for item in sentence.get("remove") or []:
            target = item.get("id") if isinstance(item, dict) else item
            if target not in ids:
                errors.append(issue("unknown_id", f"{where}: “remove” trỏ tới id “{target}” chưa có", n))
        tweens = sentence.get("tween") or []
        for tween in tweens:
            if not isinstance(tween, dict) or tween.get("id") not in ids:
                target = tween.get("id") if isinstance(tween, dict) else tween
                errors.append(issue("unknown_id", f"{where}: “tween” trỏ tới id “{target}” chưa có", n))
                continue
            if isinstance(tween.get("set"), dict):
                _prop_issues(tween["set"], where, n, lists, errors)
            if tween.get("ease") not in (None, *lists["ease"]):
                errors.append(issue("bad_ease", f"{where}: “ease” {tween['ease']!r} không hợp lệ", n))
        for fx in sentence.get("fx") or []:
            if not isinstance(fx, dict) or fx.get("type") not in lists["fx"]:
                kind = fx.get("type") if isinstance(fx, dict) else fx
                errors.append(issue("bad_fx", f"{where}: hiệu ứng “{kind}” không hợp lệ", n))
        read = sentence.get("read")
        if read is not None and (not isinstance(read, str) or len(read) > MAX_READ):
            errors.append(issue("bad_read", f"{where}: “read” (cách đọc) phải là chữ, tối đa {MAX_READ} ký tự", n))
        elif re.search(r"\d", sentence["text"]) and not (isinstance(read, str) and read.strip()):
            warnings.append(
                issue(
                    "spoken_digits",
                    f"{where}: có chữ số, nên thêm “read” viết số theo cách đọc (vd “ba mét”) để giọng đọc đúng",
                    n,
                )
            )
        if not tweens:
            warnings.append(issue("no_action", f"{where}: Tèo chưa làm việc gì (chưa có “tween”)", n))
        if not (sentence.get("add") or tweens):
            warnings.append(issue("nothing_new", f"{where}: chưa có vật mới hay thay đổi nào trên hình", n))

    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for n, sentence in enumerate(sentences, start=1):
        read = sentence.get("read") if isinstance(sentence.get("read"), str) else ""
        for word in dict.fromkeys([*banned_hits(sentence["text"], banned), *banned_hits(read, banned)]):
            errors.append(issue("banned_word", f"Câu {n}: có từ cấm “{word}”", n, word))

    count = len(sentences)
    if not SENTENCES[0] <= count <= SENTENCES[1]:
        warnings.append(issue("sentence_count", f"Có {count} câu, nên {SENTENCES[0]}–{SENTENCES[1]} câu"))
    seconds = round(estimated_seconds(script), 1)
    if seconds > MAX_SECONDS:
        errors.append(issue("too_long", f"Ước tính {seconds:g} giây, quá {MAX_SECONDS} giây"))
    elif not SECONDS[0] <= seconds <= SECONDS[1]:
        warnings.append(issue("duration", f"Ước tính {seconds:g} giây, nên {SECONDS[0]}–{SECONDS[1]} giây"))
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


def check_message(report: dict) -> str:
    first = report["errors"][0]
    more = len(report["errors"]) - 1
    return first["message"] + (f" (và {more} lỗi khác)" if more else "")


def title_of(script: dict) -> str:
    meta = script.get("meta") if isinstance(script.get("meta"), dict) else {}
    return str(meta.get("title") or "")


def caption_of(script: dict) -> str:
    """The end card and its call to action, the caption a video of this template is sent with."""
    meta = script.get("meta") if isinstance(script.get("meta"), dict) else {}
    return " ".join(str(meta.get(key) or "").strip() for key in ("endCard", "endCta")).strip()


def item_count(script: dict) -> int:
    return len(script.get("sentences") or [])


def sample_file(name: str) -> Path | None:
    """The catalog's sample video and its poster, kept in the tool folder's `media/`."""
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


def remove_leftovers(name: str) -> None:
    """What a step of this template leaves in the tool folder (the timeline and the stills) once it is kept."""
    shutil.rmtree(tool_dir() / "tmp" / name, ignore_errors=True)
    for leftover in (tool_dir() / "out").glob(f"{name}_*.jpg"):
        leftover.unlink(missing_ok=True)


def banned_of(db: DbSession, tv: TemplateVideoJob) -> list[str]:
    topic = db.get(KnowledgeTopic, tv.topic_id)
    return list(topic.banned_words or []) if topic and topic.banned_words else DEFAULT_BANNED_WORDS


# ---------- the job's state ----------


def active_job(db: DbSession, tv_id: int) -> Job | None:
    return db.scalar(
        select(Job)
        .where(Job.kind == JOB_KIND, Job.status.in_(("queued", "running")), Job.params["tv"].astext == str(tv_id))
        .order_by(Job.id.desc())
        .limit(1)
    )


def last_failed(db: DbSession, tv_id: int) -> Job | None:
    return db.scalar(
        select(Job).where(Job.kind == JOB_KIND, Job.params["tv"].astext == str(tv_id)).order_by(Job.id.desc()).limit(1)
    )


def enqueue(db: DbSession, tv: TemplateVideoJob, user_id: int, step: str, **params) -> Job:
    """One job at a time per video: a second request while one is queued or running is refused (409)."""
    if step not in STEPS:
        raise ApiError(422, "bad_step", "Bước dựng không hợp lệ")
    ensure_worker_runs(db, tv, step)
    if active_job(db, tv.id) is not None:
        raise ApiError(409, "template_video_busy", "Video này đang được dựng, hãy đợi xong rồi thử lại")
    running = {
        "script": "script_running",
        "stills": "stills_running",
        "draft": "rendering",
        "timing": "timing_running",
        "voice": "voice_running",
        "final": "final_rendering",
        "music": "music_running",
    }[step]
    job = Job(
        knowledge_topic_id=tv.topic_id,
        kind=JOB_KIND,
        status="queued",
        created_by_id=user_id,
        params={"tv": tv.id, "step": step, "version": tv.script_version, **params},
    )
    db.add(job)
    tv.status, tv.error = running, None
    db.flush()
    return job


def settled(tv: TemplateVideoJob) -> str:
    """The state a video is in when nothing is running, from what it has made."""
    if tv.video_id is not None and tv.published_version == tv.script_version:
        return "published"
    if tv.final_key:
        return "final_ready"
    if tv.draft_key:
        return "rendered"
    return "stills_ready" if tv.stills else "draft"


def keep_script_version(tv: TemplateVideoJob) -> None:
    """A script that changed makes everything drawn from the older one stale."""
    tv.script_version += 1
    tv.stills, tv.draft_key, tv.final_key, tv.timeline_json = None, None, None, None
    tv.status = "draft"


# ---------- the AI writes the script ----------

EXAMPLE = "vuon-ao-chuong.json"


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    lists = engine_lists()
    example = (tool_dir() / "kich-ban-mau" / EXAMPLE).read_text(encoding="utf-8")
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết kịch bản cho video ngắn "Mặt cắt 2D – Tèo Tự Chế" của nhóm "{topic.name}": video dọc 9:16 dài 50–70 giây,
minh họa 2D phẳng nhìn ngang mặt cắt (thấy bên trong đất, bể, hầm), vẽ hoàn toàn bằng code. Nhân vật duy nhất là Tèo.

Ý tưởng: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo mẫu ở cuối, không kèm chữ nào khác.

LỜI ĐỌC (trường "text" của mỗi câu):
- 12–16 câu. Câu 1 là giải pháp ngây thơ nhất. Mỗi câu sau mở bằng "Nhưng…" (nêu vấn đề) hoặc "nên…/vậy…" (giải pháp).
  Một câu một ý, khoảng 10–20 âm tiết.
- Có con số thật và 1–2 chi tiết hài. Kiến thức phải đúng và kiểm chứng được; có giới hạn an toàn thì nói trong lời đọc.
- Kết bằng "Chúc mừng, bạn đã có…"; meta.endCard là một câu hỏi mời bình luận.
- Đánh dấu từ khóa đổi màu: *đỏ*, ^vàng^, ~xanh lá~.
- "text" là phụ đề, viết chuẩn ("2,5 m", "DDR4"). Câu nào có chữ số hoặc tên tiếng Anh thì thêm "read": cùng câu đó
  viết theo cách đọc, không đánh dấu màu ("hai mét rưỡi", "đê đê rê bốn"). Câu không có thì bỏ "read".
- Tuyệt đối không dùng các từ cấm: {banned}.
- Chỉ dùng nhân vật Tèo, không vẽ lại hay nhắc nhân vật, tên, câu thoại đặc trưng của kênh khác.

HÌNH:
- Mặt đất y = 0, đi lên là y âm; mỗi vật neo giữa cạnh đáy; zoom 1 thì khung nhìn rộng 1080 × cao 1920 đơn vị.
- Mỗi câu có ít nhất một vật mới ("add") hoặc một thay đổi ("tween"), gắn "at" vào từ khóa của chính câu đó:
  "@từ khóa" (từ khóa PHẢI có trong lời của câu), "@từ khóa+0.3", "start", "end-0.5", hoặc số giây từ đầu câu.
- Tèo làm hành động khớp lời trong MỌI câu (tween nhân vật "teo"). Camera ("cam") đổi khung khi chuyển cụm công trình.
- id của mọi vật là duy nhất; "tween" và "remove" chỉ trỏ tới id đã có.
- "type" hợp lệ: {", ".join(lists["type"])}
- "anim" hợp lệ: {", ".join(lists["anim"])}; "sfx": {", ".join(lists["sfx"])} hoặc false
- "pose" của Tèo: {", ".join(lists["pose"])}; "tool"/"toolBack": {", ".join(lists["tool"])}
- "fx" hợp lệ: {", ".join(lists["fx"])}

Kịch bản mẫu đầy đủ (viết kịch bản mới theo đúng cấu trúc này):
{example}"""


def generate(
    topic: KnowledgeTopic, idea: str, label: str, count_call: Callable[[], None], call: Callable[[str, str], str]
):
    """One call, never looped: the script as the AI wrote it. A script that fails the checks is still kept, so a member
    can fix it on the page, where the same checks list what is wrong."""
    count_call()
    raw = call(prompt(topic, idea), label)
    try:
        data = json_object(raw)
    except ScriptOutputError as err:
        raise ClaudeError(f"Kịch bản AI viết không đọc được: {err}", raw[:2000]) from None
    return data


# ---------- the worker's steps ----------


class MatCatError(Exception):
    def __init__(self, message: str, detail: str = ""):
        super().__init__(message)
        self.message = message
        self.detail = detail


def _env() -> dict[str, str]:
    env = dict(os.environ)
    tools = find_tools()
    folders = [str(Path(tools.ffmpeg).parent), str(Path(tools.ffprobe).parent)]
    env["PATH"] = os.pathsep.join([*dict.fromkeys(folders), env.get("PATH", "")])
    env["NODE_NO_WARNINGS"] = "1"
    # A template's own Python (Mặt cắt 3D) prints Vietnamese; piped on Windows it would write cp1252 and stop.
    env["PYTHONUTF8"], env["PYTHONIOENCODING"] = "1", "utf-8"
    return env


def _node() -> str:
    found = config.read_env("NODE_BIN") or shutil.which("node")
    if not found:
        raise MatCatError("Máy dựng chưa cài Node.js (cần Node 18 trở lên)")
    return found


def run_render(
    args: list[str],
    timeout: int,
    on_progress: Callable[[float], None] | None = None,
    folder: Path | None = None,
) -> tuple[str, int]:
    """`node render.mjs ...` in a template's tool folder (this template's unless `folder` is given); its output (the
    progress line is `khung i/N`) and exit code."""
    folder = folder or tool_dir()
    if not (folder / "render.mjs").is_file() or not (folder / "node_modules").is_dir():
        raise MatCatError(f"Máy dựng chưa có render.mjs hoặc chưa chạy npm install trong tools/{folder.name}")
    process = subprocess.Popen(
        [_node(), "render.mjs", *args],
        cwd=folder,
        env=_env(),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    timed_out = threading.Event()

    def stop() -> None:
        timed_out.set()
        process.kill()

    timer = threading.Timer(timeout, stop)
    timer.start()
    chunks: list[bytes] = []
    pending = b""
    try:
        assert process.stdout is not None
        while chunk := process.stdout.read1(4096):
            chunks.append(chunk)
            pending = (pending + chunk)[-200:]
            if on_progress and (match := list(re.finditer(rb"khung (\d+)/(\d+)", pending))):
                done, total = int(match[-1].group(1)), int(match[-1].group(2))
                on_progress(min(1.0, done / max(1, total)))
        code = process.wait()
    finally:
        timer.cancel()
        if process.poll() is None:
            process.kill()
    output = b"".join(chunks).decode("utf-8", "replace").replace("\r", "\n")
    if timed_out.is_set():
        raise MatCatError(f"Dựng quá {timeout // 60 or 1} phút nên đã bị dừng", output[-3000:])
    return output, code


TIMING_LINE = re.compile(r"^\s*(\d+)\s+([\d.]+)–([\d.]+)s\s*$", re.M)


def parse_timing(output: str) -> list[list[float]]:
    rows = sorted((int(n), float(a), float(b)) for n, a, b in TIMING_LINE.findall(output))
    return [[round(a, 3), round(b, 3)] for _, a, b in rows]


def _speak(db: DbSession, text: str, voice: str | None, failed: set[str], speed: float = 1.0) -> bytes:
    """One sentence in `voice`, trying the service's keys in order like every narration (jobs.narrate)."""
    service = tts.key_name(voice or config.voice_id())
    keys = source_keys.chain(db, service)
    if not keys:
        return tts.synthesize(text, "", voice, speed=speed)  # fails with "Chưa có key …"
    last: tts.TtsError | None = None
    for ref in keys:
        if ref.key in failed:
            continue
        if service == "gemini":
            service_usage.record(db, "gemini", "voice")
            db.commit()
        try:
            data = tts.synthesize(text, ref.key, voice, speed=speed)
        except tts.TtsError as err:
            if not err.key_fault:
                raise
            failed.add(ref.key)
            source_keys.mark(db, service, ref, err.message)
            db.commit()
            if len(keys) == 1:
                raise
            last = err
            continue
        source_keys.mark(db, service, ref, None)
        db.commit()
        return data
    raise tts.TtsError(tts.all_keys_failed(service, len(keys)), last.detail if last else "", True)


def job_voice(
    db: DbSession, tv: TemplateVideoJob, voice_id: str | None = None, speed: float | None = None
) -> tuple[str | None, str | None, float]:
    """The voice, backup voice and speed a template video is read with (spec section 8.1): the voice chosen for it, else
    the group's "Giọng đọc theo vai" role `all` read by a service, else the group's voice; None is the server's.
    `voice_id` and `speed` ask about another choice than the one kept ("": the group's voice)."""
    topic = db.get(KnowledgeTopic, tv.topic_id)
    role = next(
        (
            one
            for one in ((topic.voice_format or {}).get("roles") or [] if topic else [])
            if one.get("role") == "all" and one.get("source") == "provider" and one.get("voice")
        ),
        None,
    )
    chosen = tv.voice_id if voice_id is None else voice_id
    voice = chosen or (role["voice"] if role else "") or (topic.voice_id if topic else "") or None
    backup = (topic.voice_backup_id if topic else "") or None
    return voice, backup, (tv.voice_speed or 1.0) if speed is None else speed


FREE_VOICES = {"vieneu"}  # the services that cost nothing a character; ElevenLabs and Google bill each one


def voice_cost(
    db: DbSession,
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    voice_id: str | None = None,
    speed: float | None = None,
) -> dict:
    """What "Tạo giọng" would pay (spec section 9): the sentences the voice has not read yet (make_voice keeps the rest)
    and their characters, and whether the service bills them."""
    voice, _, speed = job_voice(db, tv, voice_id, speed)
    voice = voice or config.voice_id()
    from . import template_kinds

    lines = template_kinds.get(tv.template_key).voice_lines(tv.script_json or {})
    missing = [line for line in lines if not storage.exists(line_key(tv.id, voice, line, speed))]
    service = tts.key_name(voice)
    return {
        "voice": voice,
        "service": tts.SERVICE_NAMES.get(service, service),
        "free": service in FREE_VOICES,
        "sentences": len(lines),
        "to_read": len(missing),
        "characters": sum(len(line) for line in missing),
    }


def line_key(tv_id: int, voice: str, text: str, speed: float = 1.0) -> str:
    """Where one sentence read by one voice is kept (spec section 8.2): the same voice, speed and words are never paid
    twice."""
    label = f"{voice}|{text}" if speed == 1.0 else f"{voice}|{speed:g}|{text}"
    digest = hashlib.sha256(label.encode()).hexdigest()[:32]
    return f"template-videos/{tv_id}/voice-lines/{digest}.mp3"


def make_voice(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, script: dict, folder: Path) -> Path:
    """The whole voice as one WAV: each sentence read by the video's voice (job_voice; its backup voice when every key of
    the first service is spent), 0.7 s of silence after each. Real API calls: once per sentence, never retried in a loop; a
    sentence already read by the same voice with the same words is taken from storage, and lines no longer used are
    dropped."""
    voice, backup, speed = job_voice(db, tv)
    ffmpeg = find_tools().ffmpeg
    failed: set[str] = set()
    parts = []
    used: set[str] = set()
    for n, line in enumerate(voice_lines(script), start=1):
        key = line_key(tv.id, voice or config.voice_id(), line, speed)
        if storage.exists(key):
            data = storage.path(key).read_bytes()
        else:
            try:
                try:
                    data = _speak(db, line, voice, failed, speed)
                except tts.TtsError as err:
                    if not err.key_fault or not backup or backup == (voice or config.voice_id()):
                        raise
                    data = _speak(db, line, backup, failed, speed)
                    key = line_key(tv.id, backup, line, speed)  # kept as what it is: the backup voice's reading
            except tts.TtsError as err:
                raise MatCatError(f"Câu {n}: {err.message}", err.detail) from None
            storage.save_bytes(key, data)
        used.add(key)
        raw = folder / f"s{n:02d}.mp3"
        raw.write_bytes(data)
        wav = folder / f"s{n:02d}.wav"
        done = subprocess.run(
            [
                ffmpeg,
                "-v",
                "error",
                "-y",
                "-i",
                str(raw),
                "-af",
                f"apad=pad_dur={SENTENCE_GAP}",
                "-ar",
                "44100",
                "-ac",
                "1",
                str(wav),
            ],
            capture_output=True,
            text=True,
        )
        if done.returncode != 0:
            raise MatCatError(f"Câu {n}: không đọc được file giọng", done.stderr[-2000:])
        parts.append(wav)
    listing = folder / "voice.txt"
    listing.write_text("".join(f"file '{p.name}'\n" for p in parts), encoding="utf-8")
    out = folder / "voice.wav"
    done = subprocess.run(
        [ffmpeg, "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(listing), str(out)],
        capture_output=True,
        text=True,
        cwd=folder,
    )
    if done.returncode != 0 or not out.is_file():
        raise MatCatError("Không ghép được các câu thành một file giọng", done.stderr[-2000:])
    lines = storage.path(f"template-videos/{tv.id}/voice-lines")
    for old in lines.glob("*.mp3") if lines.is_dir() else []:
        if f"template-videos/{tv.id}/voice-lines/{old.name}" not in used:
            old.unlink(missing_ok=True)
    return out


def _store(storage: DirectoryStorage, key: str, source: Path) -> str:
    storage.save_file(key, source)
    return key


def run(db: DbSession, job: Job, storage: DirectoryStorage, call: Callable[[str, str], str] | None = None) -> None:
    """One step of one template video. Whatever happens is logged on a TemplateVideoRender row; a failed step marks only
    this video `failed` and never touches another."""
    from . import template_kinds

    step = job.params["step"]
    tv = db.get(TemplateVideoJob, job.params["tv"], with_for_update=True)
    if tv is None:
        raise MatCatError("Video mẫu đã bị xoá")
    kind = template_kinds.get(tv.template_key)
    version = job.params.get("version", tv.script_version)
    row = TemplateVideoRender(job_id=tv.id, kind=step, script_version=version)
    db.add(row)
    db.commit()
    started = time.monotonic()
    folder = Path(tempfile.mkdtemp(prefix=f"matcat-{tv.id}-"))
    name = f"tv{tv.id}-{job.id}"
    failure: MatCatError | None = None
    log_text = ""
    try:
        if version != tv.script_version:
            raise MatCatError("Kịch bản đã đổi trong lúc chờ dựng, hãy dựng lại")
        log_text = kind.run_step(db, job, tv, step, storage, folder, name)
        tv = db.get(TemplateVideoJob, tv.id, populate_existing=True)
    except render_nodes.HandedOff:
        # Packed for a render machine: its row stays open until the machine is done (node_done / node_failed).
        raise
    except MatCatError as err:
        failure = err
        log_text = (err.message + "\n" + err.detail).strip()
    except Exception as err:  # a bug here must still leave this video `failed` with its log, and only this one
        log.exception("Template video %s step %s crashed", tv.id, step)
        failure = MatCatError("Lỗi không mong đợi khi dựng", f"{type(err).__name__}: {err}")
        log_text = f"{type(err).__name__}: {err}"
    finally:
        shutil.rmtree(folder, ignore_errors=True)
        kind.remove_leftovers(name)
    db.rollback()
    row = db.get(TemplateVideoRender, row.id)
    row.finished_at = datetime.now(UTC)
    row.duration_s = round(time.monotonic() - started, 1)
    row.ok = failure is None
    row.log = log_text[-8000:]
    if failure is not None:
        db.execute(
            update(TemplateVideoJob)
            .where(TemplateVideoJob.id == job.params["tv"])
            .values(status="failed", error=failure.message)
        )
        db.commit()
        raise failure
    db.commit()


def run_step(db: DbSession, job: Job, tv: TemplateVideoJob, step: str, storage, folder: Path, name: str) -> str:
    """One step of a Mặt cắt 2D video for run (which logs it and marks the video failed on error)."""
    script = tv.script_json
    if not script:
        raise MatCatError("Video chưa có kịch bản")
    report = validate(script, banned_of(db, tv))
    if report["errors"]:
        raise MatCatError("Kịch bản chưa qua kiểm tra: " + check_message(report))
    spec = folder / f"{name}.json"
    spec.write_text(json.dumps(script, ensure_ascii=False), encoding="utf-8")
    base = f"template-videos/{tv.id}"
    last = {"at": 0.0}

    def progress(fraction: float) -> None:
        if time.monotonic() - last["at"] < 2:
            return
        last["at"] = time.monotonic()
        db.execute(update(Job).where(Job.id == job.id).values(params={**job.params, "progress": round(fraction, 3)}))
        db.commit()

    voice = None
    if step == "voice":
        voice = make_voice(db, storage, tv, script, folder)
        old = tv.voice_key
        tv.voice_key = f"{base}/voice-{tv.script_version}-{voice.stat().st_size}.wav"
        storage.save_file(tv.voice_key, voice)
        if old and old != tv.voice_key:
            storage.delete(old)
        tv.timing_json, tv.final_key = None, None
        db.commit()
        step = "timing"  # the made voice is matched to the sentences at once, as an uploaded one is
    elif step in ("final", "timing"):
        if not tv.voice_key or not storage.exists(tv.voice_key):
            raise MatCatError("Video chưa có file giọng đọc")
        voice = folder / f"voice.{tv.voice_key.rsplit('.', 1)[-1]}"
        storage.copy_to(tv.voice_key, voice)

    if step == "stills":
        times = (job.params.get("times") or None) or [
            round(a + (b - a) * STILL_AT, 2)
            for a, b in sentence_times(script, tv.timing_json if tv.voice_key else None)
        ]
        if tv.voice_key and tv.timing_json:
            (folder / f"{name}.timing.json").write_text(json.dumps(tv.timing_json), encoding="utf-8")
        output, code = run_render([str(spec), "--stills", ",".join(f"{t:g}" for t in times)], TIMEOUTS["stills"])
        if code != 0:
            raise MatCatError("Không dựng được ảnh tĩnh", output[-3000:])
        files = re.findall(r"→ (.+\.jpg)\s*$", output, re.M)
        if len(files) != len(times):
            raise MatCatError("Số ảnh tĩnh dựng ra không khớp số điểm yêu cầu", output[-3000:])
        stored = []
        for n, (t, file) in enumerate(zip(times, files, strict=True), start=1):
            key = f"{base}/still-v{tv.script_version}-{n:02d}.jpg"
            stored.append({"t": t, "key": _store(storage, key, Path(file))})
        _timeline(tv, name)
        tv.stills, tv.status = stored, "stills_ready"
        tv.error = None
        db.commit()
        return output[-3000:]

    if step == "timing":
        output, code = run_render([str(spec), "--voice", str(voice), "--stills", "0"], TIMEOUTS["timing"])
        timing = parse_timing(output)
        if code != 0 or len(timing) != len(script["sentences"]):
            raise MatCatError(
                "Không tách được thời gian từng câu từ giọng đọc",
                f"Tách được {len(timing)}/{len(script['sentences'])} câu\n{output[-3000:]}",
            )
        tv.timing_json, tv.error = timing, None
        tv.status = settled(tv)
        db.commit()
        return output[-3000:]

    out = folder / f"{step}.mp4"
    args = [str(spec), "--out", str(out)]
    if step == "final":
        args += ["--voice", str(voice)]
        if tv.timing_json:
            (folder / f"{name}.timing.json").write_text(json.dumps(tv.timing_json), encoding="utf-8")
    output, code = run_render(args, TIMEOUTS[step], progress)
    if code != 0 or not out.is_file():
        raise MatCatError("Dựng video không thành công", output[-3000:])
    _timeline(tv, name)
    key = _store(storage, f"{base}/{step}-v{tv.script_version}.mp4", out)
    if step == "draft":
        tv.draft_key, tv.status = key, "rendered"
    else:
        tv.final_key, tv.status = key, "final_ready"
    tv.error = None
    db.commit()
    return output[-3000:]


def _timeline(tv: TemplateVideoJob, name: str) -> None:
    file = tool_dir() / "tmp" / name / "timeline.json"
    if file.is_file():
        tv.timeline_json = json.loads(file.read_text(encoding="utf-8"))


def run_script(db: DbSession, job: Job, call: Callable[[str, str], str], count_call: Callable[[], None]) -> None:
    """ "AI viết kịch bản": one call; the script is kept as the AI wrote it and the page's checks say what is wrong."""
    from . import template_kinds

    tv = db.get(TemplateVideoJob, job.params["tv"], with_for_update=True)
    if tv is None:
        raise MatCatError("Video mẫu đã bị xoá")
    topic = db.get(KnowledgeTopic, tv.topic_id)
    if topic is None:
        raise MatCatError("Nhóm chủ đề đã bị xoá")
    kind = template_kinds.get(tv.template_key)
    try:
        data = kind.generate(topic, tv.idea, f"job {job.id}", count_call, call)
    except ClaudeError as err:
        db.rollback()
        db.execute(
            update(TemplateVideoJob).where(TemplateVideoJob.id == tv.id).values(status="failed", error=err.message)
        )
        db.commit()
        raise MatCatError(err.message, err.detail) from None
    tv = db.get(TemplateVideoJob, tv.id, with_for_update=True, populate_existing=True)
    tv.script_json = data
    tv.title = (kind.title_of(data) or tv.idea)[:300]
    keep_script_version(tv)
    tv.error = None
    db.commit()


# --- A step rendered by a render machine (render_nodes.py, routes_render_nodes.done / fail) ---


def _open_row(db: DbSession, tv_id: int, step: str) -> TemplateVideoRender | None:
    return db.scalar(
        select(TemplateVideoRender)
        .where(
            TemplateVideoRender.job_id == tv_id,
            TemplateVideoRender.kind == step,
            TemplateVideoRender.finished_at.is_(None),
        )
        .order_by(TemplateVideoRender.id.desc())
        .limit(1)
    )


def _close_row(db: DbSession, tv_id: int, step: str, ok: bool, text: str, elapsed: float | None) -> None:
    row = _open_row(db, tv_id, step)
    if row is not None:
        row.finished_at, row.ok, row.log = datetime.now(UTC), ok, text[-8000:]
        row.duration_s = (
            elapsed if elapsed is not None else round((row.finished_at - row.started_at).total_seconds(), 1)
        )


def node_done(db: DbSession, storage: DirectoryStorage, job: Job, made: Path, result: dict, machine: str) -> None:
    """The machine's MP4 saved for the video (the template's attach), its render logged; MatCatError if it no longer
    fits (the video was deleted or its data changed meanwhile)."""
    from . import template_kinds

    manifest = render_nodes.manifest_of(storage, job.id)
    tv = db.get(TemplateVideoJob, job.params["tv"], with_for_update=True)
    if tv is None:
        raise MatCatError("Video mẫu đã bị xoá")
    text = template_kinds.get(tv.template_key).attach(db, storage, tv, manifest, made, result)
    _close_row(db, tv.id, manifest["step"], True, f"Máy render: {machine}\n{text}", result.get("elapsed"))


def node_failed(db: DbSession, job: Job, error: str, detail: str, machine: str) -> None:
    """The step failed on the machine (or its MP4 no longer fits): the video is marked failed with the reason."""
    step_failed(db, job, error, f"Máy render: {machine}\n{error}\n{detail}".strip())


def step_seconds(db: DbSession, job: Job) -> float:
    """The longest a step may take on the worker: its template's own limit, the layout check that runs before a final, and
    two minutes for the sound and the files."""
    from . import template_kinds

    tv = db.get(TemplateVideoJob, job.params["tv"])
    if tv is None or tv.template_key not in template_kinds.KINDS:
        return 0
    limits = template_kinds.KINDS[tv.template_key].TIMEOUTS
    return limits.get(job.params["step"], 0) + limits.get("stills", 0) + 120


def step_failed(db: DbSession, job: Job, error: str, detail: str) -> None:
    """A step that ended without its own code saying so (its machine or its process failed): the video is marked failed."""
    tv_id, step = job.params["tv"], job.params["step"]
    _close_row(db, tv_id, step, False, detail, None)
    db.execute(update(TemplateVideoJob).where(TemplateVideoJob.id == tv_id).values(status="failed", error=error))
