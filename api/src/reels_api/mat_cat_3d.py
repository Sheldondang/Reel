"""The "Mặt cắt 3D – Sa bàn" template of "Video mẫu" (docs/decisions/2026-12-27-mat-cat-3d-template.md).

A small 3D model on a wooden table, cut open to show what happens inside, with a hand that does the work. The render core is
`tools/video-mat-cat-3d` (three.js in headless Chrome, its own sounds and music; build.mjs as the owner gave it, started
through render.mjs). Every subject ("tập") is a scene drawn by hand in `tap/<tập>/scene.js` that waits for given words of
given sentences, so nothing here writes a new subject: a video starts from the script of a subject that has a scene, and its
sentences may be reworded as long as those words stay.

A subject with a `phim.blend` is drawn by Blender instead of Chrome (docs/decisions/2026-12-28-mat-cat-3d-blender.md): only a
render machine has Blender, so its draft and final never run on the VPS; its stills are still Chrome's.

The script is {"tap", "title", "channel"?, "sentences": [{"text", "read"?}]}; `channel` is painted on a few things of the scene. The voice (read by the Studio, or one uploaded file) is made
and matched to the sentences by Mặt cắt 2D's own code (mat_cat.make_voice and its render.mjs), called and not changed.
"""

import json
import re
import shutil
import sys
import time
import unicodedata
from collections.abc import Callable
from pathlib import Path

from sqlalchemy import update
from sqlalchemy.orm import Session as DbSession

from . import config, huyen_thoai_3d, mat_cat, render_nodes, template_qc
from .claude import ClaudeError
from .models import Job, KnowledgeTopic, TemplateVideoJob
from .script_rules import DEFAULT_BANNED_WORDS, banned_hits
from .storage import DirectoryStorage

TEMPLATE_KEY = "mat-cat-3d"
TEMPLATE_NAME = "Mặt cắt 3D – Sa bàn"
DESCRIPTION = (
    "Sa bàn 3D thu nhỏ trên bàn gỗ, màu pastel viền đen, cắt đôi để thấy bên trong, có bàn tay làm việc. Mỗi tập là một "
    "cảnh vẽ sẵn, hình đổi đúng lúc đọc tới từ khóa. Dài tới 180 giây."
)
TAGS = ["3D", "Mặt cắt", "Kiến thức"]
BUILD_MODES = ["code"]
UPLOAD_VOICE = True
DEFAULT_VOICE = {"voice_id": "vieneu:hai-dang", "voice_speed": 1.15}
# A minute of frames takes about 8 minutes on two CPU cores without a graphics card.
TIMEOUTS = {"stills": 300, "voice": 300, "timing": 180, "draft": 3600, "final": 3600}
# About a second a frame on the owner's card, 24 frames a second of video: 34 minutes for 78 s, so 180 s needs over an hour.
BLENDER_TIMEOUT = 3 * 3600
WORKERS = 2  # Chrome pages drawing at the same time
MACHINE_WORKERS = 3  # the same on a render machine

MAX_SECONDS = 180
PUBLISH_SECONDS = MAX_SECONDS  # the longest MP4 of this template Chờ duyệt takes (the others: upload_mp4.MAX_SECONDS)
FACEBOOK_SECONDS = 90
BLENDER_FPS = "24/1"  # lib/blender.mjs
QC_SECONDS = (30, MAX_SECONDS)  # template_qc.measure
# The owner's two review rounds before an output (docs/decisions/2026-12-27-mat-cat-3d-template.md), as in Đại chiến VS.
QC_ROUNDS = (
    (
        "Kịch bản và ảnh vẽ cảnh",
        (
            "Kiến thức đúng: từng con số, từng cơ chế đã đối chiếu nguồn",
            "Lời đọc tự nhiên, mỗi câu dẫn sang câu sau, câu cuối nối về câu đầu",
            "Mỗi ảnh vẽ đúng điều câu đó nói, con vật và bàn tay không sai hình",
            "Không vật nào xuyên nhau, lơ lửng hay bị phụ đề, nhãn che mất",
        ),
    ),
    (
        "Lời đọc, âm thanh và chuyển động của bản cuối",
        (
            "Giọng đọc đủ chữ, phát âm đúng, rõ hơn nhạc khi nghe bằng loa điện thoại",
            "Phụ đề và hình đổi đúng lúc đọc tới từ đó",
            "Mỗi động tác có tiếng khớp lúc nó xảy ra, không tiếng nào chói hay thừa",
            "Chuyển động và máy quay mượt, cuối video nối về đầu không bị giật",
        ),
    ),
)
MAX_CHANNEL = 24  # characters that stay readable on a door
LEAD, GAP, TAIL = 0.2, 0.38, 0.4  # as build.mjs lays the sentences out; a test keeps them equal
SYLLABLES_PER_SECOND = 6.15  # Hải Đăng at 1.15, measured on "moi"; for the estimate before there is a voice
NO_SCENE = "Chủ đề này chưa có cảnh 3D"
NEEDS_MACHINE = "Tập này dựng bằng Blender, chỉ chạy trên máy render: hãy bật Cài đặt › Máy render rồi dựng lại"

_NAME = re.compile(r"^[A-Za-z0-9][\w-]*$", re.ASCII)
_WAITS = re.compile(r"""\bWD\(\s*(\d+)\s*,\s*(['"])(.+?)\2""")


def tool_dir() -> Path:
    """The folder with render.mjs and tap/: MATCAT3D_DIR, or tools/video-mat-cat-3d of the repository."""
    raw = config.read_env("MATCAT3D_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-mat-cat-3d"


def sample_file(name: str) -> Path | None:
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


# ---------- the subjects that have a scene ----------


def _episode_file(key: str) -> dict:
    return json.loads((tool_dir() / "tap" / key / "kich-ban.json").read_text(encoding="utf-8"))


def _episode_lines(key: str) -> tuple[str, list[dict]]:
    data = _episode_file(key)
    return str(data["title"]), data["lines"]


def in_blender(key: str) -> bool:
    """Whether Blender draws the subject's draft and final."""
    return (tool_dir() / "tap" / key / "phim.blend").is_file()


def has_scene(key: object) -> bool:
    """Whether tap/<key> is a subject to make a video of; names starting with "_" are frames to copy from."""
    if not isinstance(key, str) or not _NAME.match(key):
        return False
    return all((tool_dir() / "tap" / key / name).is_file() for name in ("scene.js", "sound.py", "kich-ban.json"))


def episodes() -> list[dict]:
    """The choices of "Tập" on the form: [{key, title}]; `label` tells apart two subjects with one title.
    Those Blender draws come last: the first one is the default and must run on any machine."""
    folder = tool_dir() / "tap"
    names = [p.name for p in folder.iterdir() if has_scene(p.name)] if folder.is_dir() else []
    keys = sorted(names, key=lambda name: (in_blender(name), name))
    files = [(key, _episode_file(key)) for key in keys]
    return [{"key": key, "title": str(data.get("label") or data["title"])} for key, data in files]


def episode_script(key: str) -> dict | None:
    """The script a video of the subject starts with, or None for one without a scene."""
    if not has_scene(key):
        return None
    title, lines = _episode_lines(key)
    return {"tap": key, "title": title, "sentences": [{"text": line["text"]} for line in lines]}


def waited_words(key: str) -> list[tuple[int, str]]:
    """The words the scene and its sounds wait for, as (sentence from 1, word), read from their code: `WD(4,'xịt')`."""
    found: dict[tuple[int, str], None] = {}
    for name in ("scene.js", "sound.py"):
        source = (tool_dir() / "tap" / key / name).read_text(encoding="utf-8")
        for number, _, word in _WAITS.findall(source):
            found[(int(number), unicodedata.normalize("NFC", word))] = None
    return list(found)


def _spoken_words(text: str) -> set[str]:
    # mix.py strips these marks from a word's ends only, engine.js from anywhere and ":" as well: a word has to pass both.
    return {word.strip(".,?!") for word in unicodedata.normalize("NFC", text).lower().split()}


# ---------- the script: checks ----------


def _sentences(script: object) -> list[dict]:
    found = script.get("sentences") if isinstance(script, dict) else None
    return [s for s in found if isinstance(s, dict)] if isinstance(found, list) else []


def _lengths(script: dict) -> list[float]:
    """How long each sentence is read, before there is a voice: the subject's own times where its words are unchanged."""
    own = {}
    if has_scene(script.get("tap")):
        own = {n: line for n, line in enumerate(_episode_lines(script["tap"])[1])}
    out = []
    sentences = [{"text": mat_cat.spoken_line(s)} for s in _sentences(script)]
    times = mat_cat.sentence_times({"meta": {"syllablesPerSec": SYLLABLES_PER_SECOND}, "sentences": sentences})
    for n, (start, end) in enumerate(times):
        line = own.get(n)
        same = line is not None and line["text"] == sentences[n]["text"]
        out.append(round(line["end"] - line["start"] if same else end - start, 3))
    return out


def layout(lengths: list[float]) -> list[tuple[float, float]]:
    """Where build.mjs puts the sentences in the video: (start, length), one after the other with a short pause."""
    at, out = LEAD, []
    for length in lengths:
        out.append((round(at, 3), length))
        at += length + GAP
    return out


def total_seconds(lengths: list[float]) -> float:
    return round(sum(lengths) + LEAD + GAP * (len(lengths) - 1) + TAIL, 1) if lengths else 0


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save, `warnings` are shown and do not. A word the scene waits for that is gone from its sentence
    would stop build.mjs, so it stops the save already."""
    issue = mat_cat.issue
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Kịch bản phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    tap = script.get("tap")
    if not has_scene(tap):
        errors.append(issue("no_scene", f"{NO_SCENE}: hãy chọn một tập có sẵn", None, "tap"))
        return {"errors": errors, "warnings": warnings, "seconds": 0}
    if not isinstance(script.get("title"), str) or not script["title"].strip():
        errors.append(issue("no_title", "Thiếu tiêu đề của tập", None, "title"))
    channel = script.get("channel")
    if channel is not None and (not isinstance(channel, str) or len(channel.strip()) > MAX_CHANNEL):
        errors.append(issue("bad_channel", f"Tên kênh phải là chữ, tối đa {MAX_CHANNEL} ký tự", None, "channel"))
    raw, sentences = script.get("sentences"), _sentences(script)
    if (
        not isinstance(raw, list)
        or not raw
        or len(sentences) != len(raw)
        or any(not isinstance(s.get("text"), str) or not s["text"].strip() for s in sentences)
    ):
        errors.append(issue("shape", "Mỗi câu phải là object có “text” không rỗng"))
        return {"errors": errors, "warnings": warnings, "seconds": 0}
    wanted = len(_episode_lines(tap)[1])
    if len(sentences) != wanted:
        errors.append(
            issue("sentence_count", f"Cảnh của tập này vẽ cho đúng {wanted} câu, kịch bản đang có {len(sentences)} câu")
        )
    words = [_spoken_words(s["text"]) for s in sentences]
    for number, word in waited_words(tap):
        if number <= len(words) and word not in words[number - 1]:
            errors.append(
                issue(
                    "missing_keyword",
                    f"Câu {number}: thiếu từ “{word}”, hình đổi đúng lúc đọc tới từ này nên phải giữ lại",
                    number,
                    word,
                )
            )
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for n, sentence in enumerate(sentences, start=1):
        read = sentence.get("read")
        if read is not None and (not isinstance(read, str) or len(read) > mat_cat.MAX_READ):
            errors.append(
                issue("bad_read", f"Câu {n}: cách đọc phải là chữ, tối đa {mat_cat.MAX_READ} ký tự", n, "read")
            )
        elif re.search(r"\d", sentence["text"]) and not (read or "").strip():
            warnings.append(issue("spoken_digits", f"Câu {n}: có chữ số, nên điền “Cách đọc” để giọng đọc đúng", n))
        said = f"{sentence['text']} {read if isinstance(read, str) else ''}"
        for word in banned_hits(said, banned):
            errors.append(issue("banned_word", f"Câu {n}: có từ cấm “{word}”", n, word))
    for word in banned_hits(str(script.get("title") or ""), banned):
        errors.append(issue("banned_word", f"Tiêu đề: có từ cấm “{word}”", None, word))
    for word in banned_hits(str(channel or ""), banned):
        errors.append(issue("banned_word", f"Tên kênh: có từ cấm “{word}”", None, word))
    seconds = total_seconds(_lengths(script))
    if seconds > MAX_SECONDS:
        errors.append(issue("too_long", f"Ước tính {seconds:g} giây, quá {MAX_SECONDS} giây"))
    elif seconds > FACEBOOK_SECONDS:
        warnings.append(
            issue("long", f"Ước tính {seconds:g} giây: Facebook Reels chỉ nhận video tới {FACEBOOK_SECONDS} giây")
        )
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


def title_of(script: dict) -> str:
    return str(script.get("title") or "").strip()


def caption_of(script: dict) -> str:
    return title_of(script)


def voice_lines(script: dict) -> list[str]:
    return mat_cat.voice_lines(script)


def item_count(script: dict) -> int:
    return len(_sentences(script))


def generate(
    topic: KnowledgeTopic, idea: str, label: str, count_call: Callable[[], None], call: Callable[[str, str], str]
) -> dict:
    """No AI: a new subject needs a scene drawn for it. An idea that names a subject with a scene gives its script; any
    other stops here, an automatic run with it."""
    asked = " ".join(unicodedata.normalize("NFC", idea).lower().split())
    for one in episodes():
        if asked in (one["key"], unicodedata.normalize("NFC", one["title"]).lower()):
            return episode_script(one["key"])
    names = ", ".join(f"“{one['title']}”" for one in episodes())
    raise ClaudeError(f"{NO_SCENE}. Tập đang có: {names or 'chưa có tập nào'}", idea[:500])


# ---------- the worker's steps ----------


def _run(args: list[str], timeout: int, progress: Callable[[float], None] | None = None) -> tuple[str, int]:
    return mat_cat.run_render([*args, "--python", sys.executable], timeout, progress, folder=tool_dir())


def _failure(output: str) -> str:
    """build.mjs's own reason (`LỖI: ...`), for the page."""
    found = re.findall(r"^LỖI: (.+)$", output, re.M)
    return f": {found[-1][:200]}" if found else ""


def _times_file(script: dict, timing: list | None, folder: Path) -> tuple[Path, list[float]]:
    """What build.mjs reads the sentences from: their place in the voice, or their estimated lengths without one."""
    texts = [" ".join(s["text"].split()) for s in _sentences(script)]
    if timing:
        pairs = [(float(a), float(b)) for a, b in timing]
    else:
        pairs = [(at, at + length) for at, length in layout(_lengths(script))]
    lines = [
        {"text": text, "start": round(a, 3), "end": round(b, 3)} for text, (a, b) in zip(texts, pairs, strict=True)
    ]
    file = folder / "times.json"
    channel = " ".join(str(script.get("channel") or "").split())
    data = {"lines": lines} | ({"channel": channel} if channel else {})
    file.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return file, [round(b - a, 3) for a, b in pairs]


def _timeline(lengths: list[float]) -> dict:
    scenes = [{"key": f"s{n}", "start": at, "dur": dur} for n, (at, dur) in enumerate(layout(lengths), start=1)]
    return {"duration": total_seconds(lengths), "scenes": scenes}


def _match(script: dict, voice: Path, folder: Path, name: str) -> tuple[list[list[float]], str]:
    """Where each sentence is in the voice file, found by Mặt cắt 2D's render.mjs (its pauses), which prints the table."""
    spec = folder / f"{name}.json"
    sentences = [{"text": line} for line in voice_lines(script)]
    spec.write_text(
        json.dumps({"meta": {}, "world": {"objects": []}, "sentences": sentences}, ensure_ascii=False), encoding="utf-8"
    )
    try:
        output, code = mat_cat.run_render([str(spec), "--voice", str(voice), "--stills", "0"], TIMEOUTS["timing"])
    finally:
        mat_cat.remove_leftovers(name)
    timing = mat_cat.parse_timing(output)
    if code != 0 or len(timing) != len(sentences):
        raise mat_cat.MatCatError(
            "Không tách được thời gian từng câu từ giọng đọc",
            f"Tách được {len(timing)}/{len(sentences)} câu\n{output[-3000:]}",
        )
    return timing, output


def _measure_final(tv: TemplateVideoJob, file: Path, sentences: int) -> str:
    """QC round 2's machine part; the lines for the log. A draft has no voice and is not measured."""
    found = len(tv.timing_json or [])
    extra = [{"name": "Giọng đọc đủ mọi câu", "value": f"{found}/{sentences}", "ok": found == sentences}]
    fps = BLENDER_FPS if in_blender((tv.script_json or {}).get("tap", "")) else template_qc.FPS
    return template_qc.record(tv, "final", file, extra, seconds=QC_SECONDS, fps=fps)


def run_step(
    db: DbSession, job: Job, tv: TemplateVideoJob, step: str, storage: DirectoryStorage, folder: Path, name: str
) -> str:
    """One step for mat_cat.run (which logs it and marks the video failed on error)."""
    script = tv.script_json
    if not script:
        raise mat_cat.MatCatError("Video chưa có kịch bản")
    report = validate(script, mat_cat.banned_of(db, tv))
    if report["errors"]:
        raise mat_cat.MatCatError("Kịch bản chưa qua kiểm tra: " + mat_cat.check_message(report))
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
        voice = mat_cat.make_voice(db, storage, tv, script, folder)
        old = tv.voice_key
        tv.voice_key = f"{base}/voice-{tv.script_version}-{voice.stat().st_size}.wav"
        storage.save_file(tv.voice_key, voice)
        if old and old != tv.voice_key:
            storage.delete(old)
        tv.timing_json, tv.final_key = None, None
        db.commit()
    elif step in ("final", "timing"):
        if not tv.voice_key or not storage.exists(tv.voice_key):
            raise mat_cat.MatCatError("Video chưa có file giọng đọc")
        voice = folder / f"voice.{tv.voice_key.rsplit('.', 1)[-1]}"
        storage.copy_to(tv.voice_key, voice)

    if step in ("voice", "timing"):
        timing, output = _match(script, voice, folder, name)
        tv.timing_json, tv.error, tv.status = timing, None, mat_cat.settled(tv)
        db.commit()
        return output[-3000:]

    if step == "final" and not tv.timing_json:
        raise mat_cat.MatCatError("Chưa có thời gian từng câu của giọng đọc, hãy tạo hoặc tải lại giọng")
    times, lengths = _times_file(script, tv.timing_json if tv.voice_key and step != "draft" else None, folder)
    if total_seconds(lengths) > MAX_SECONDS:
        raise mat_cat.MatCatError(f"Video dài {total_seconds(lengths):g} giây, quá {MAX_SECONDS} giây")
    if step in NODE_STEPS and render_nodes.enabled(db):
        _hand_off(db, storage, job, tv, step, times, _timeline(lengths), voice if step == "final" else None, folder)
    if step in NODE_STEPS and in_blender(script["tap"]):
        raise mat_cat.MatCatError(NEEDS_MACHINE)
    args = ["--tap", script["tap"], "--times", str(times), "--work", str(folder / "work")]

    if step == "stills":
        out = folder / "stills"
        at = (job.params or {}).get("times")
        extra = ["--at", ",".join(f"{t:g}" for t in at)] if at else []
        output, code = _run([*args, "--stills", str(out), *extra], TIMEOUTS["stills"], progress)
        if at:
            seconds = [float(t) for t in at]
            files = [out / f"t{t:.2f}.jpg" for t in seconds]
        else:
            seconds = [round(start + length * mat_cat.STILL_AT, 2) for start, length in layout(lengths)]
            files = [out / f"cau-{n:02d}.jpg" for n in range(1, len(seconds) + 1)]
        if code != 0 or not all(file.is_file() for file in files):
            raise mat_cat.MatCatError("Không dựng được ảnh tĩnh" + _failure(output), output[-3000:])
        stored = []
        for n, (t, file) in enumerate(zip(seconds, files, strict=True), start=1):
            key = f"{base}/still-v{tv.script_version}-{n:02d}.jpg"
            storage.save_file(key, file)
            stored.append({"t": t, "key": key})
        tv.stills, tv.timeline_json, tv.status, tv.error = stored, _timeline(lengths), "stills_ready", None
        db.commit()
        return output[-3000:]

    out = folder / f"{step}.mp4"
    args += ["--out", str(out), "--workers", str(WORKERS)]
    if step == "final":
        args += ["--voice", str(voice)]
    output, code = _run(args, TIMEOUTS[step], progress)
    if code != 0 or not out.is_file():
        raise mat_cat.MatCatError("Dựng video không thành công" + _failure(output), output[-3000:])
    key = f"{base}/{step}-v{tv.script_version}.mp4"
    storage.save_file(key, out)
    if step == "draft":
        tv.draft_key, tv.status = key, "rendered"
    else:
        tv.final_key, tv.status = key, "final_ready"
        output += "\n" + _measure_final(tv, out, len(lengths))
    tv.timeline_json, tv.error = _timeline(lengths), None
    db.commit()
    return output[-3000:]


# ---------- on a render machine (render_nodes.py) ----------
# With "render trên máy render" on, the draft and the final are packed for a machine as Huyền thoại 3D's are: the
# sentences' times, the voice file and the tool folder. The voice, its matching and the stills stay on the VPS.

NODE_STEPS = ("draft", "final")
TOOL_FILES = ("render.mjs", "build.mjs", "package.json", "package-lock.json")
TOOL_FOLDERS = ("lib", "tieng")
PYTHON_MODULES = ("numpy", "scipy", "soundfile")  # what lib/ and tap/*/sound.py import: the api's "matcat3d" extra


def tool_files(tap: str) -> list[tuple[str, Path]]:
    """What a machine needs of the tool folder for one subject, as (name in the bundle's tool/, file)."""
    tool = tool_dir()
    found = [(name, tool / name) for name in TOOL_FILES]
    for folder in (*TOOL_FOLDERS, f"tap/{tap}"):
        files = sorted(p for p in (tool / folder).rglob("*") if p.is_file() and "__pycache__" not in p.parts)
        found += [(p.relative_to(tool).as_posix(), p) for p in files]
    return found


def _hand_off(
    db: DbSession,
    storage: DirectoryStorage,
    job: Job,
    tv: TemplateVideoJob,
    step: str,
    times: Path,
    timeline: dict,
    voice: Path | None,
    folder: Path,
) -> None:
    """Pack the step for a render machine and stop: the job stays running until the machine sends the MP4 (attach)."""
    tap = tv.script_json["tap"]
    bundle = folder / "bundle"
    read = []
    for name, file in tool_files(tap):
        if not file.is_file():
            raise mat_cat.MatCatError(f"Máy dựng thiếu tools/{tool_dir().name}/{name}")
        target = bundle / "tool" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file, target)
        read.append((name, file.read_bytes()))
    shutil.copyfile(times, bundle / "times.json")
    args = ["--tap", tap, "--workers", str(MACHINE_WORKERS)]
    if in_blender(tap) and step == "draft":
        args += ["--nhap", "1"]
    if voice:
        shutil.copyfile(voice, bundle / voice.name)
        args += ["--voice-file", voice.name]
    manifest = {
        "kind": "template",
        "template": TEMPLATE_KEY,
        "step": step,
        "tv": tv.id,
        "version": tv.script_version,
        "tool_hash": render_nodes.tool_hash(read),
        "data": "times.json",
        "voice_dir": None,
        "check": False,
        "args": args,
        "python": list(PYTHON_MODULES),
        "timeout": BLENDER_TIMEOUT if in_blender(tap) else TIMEOUTS[step],
        "timeline": timeline,
    }
    render_nodes.pack(db, storage, job, manifest, bundle)
    raise render_nodes.HandedOff


def attach(
    db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, manifest: dict, made: Path, result: dict
) -> str:
    """A render machine's MP4, kept and (the final) measured as after a render of the worker."""
    log = huyen_thoai_3d.attach(db, storage, tv, manifest, made, result | {"timeline": manifest["timeline"]})
    if manifest["step"] != "final":
        return log
    return f"{log}\n{_measure_final(tv, made, len(manifest['timeline']['scenes']))}"


def remove_leftovers(name: str) -> None:
    """build.mjs writes only where --work, --stills and --out say (the step's folder); nothing to clean."""
