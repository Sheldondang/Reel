"""The "Mẹo 30 giây" template of "Video mẫu" (docs/decisions/2026-12-25-meo-30s-template.md, brief
docs/briefs/meo-30s.md).

One PC problem answered in half a minute: the question, why it happens, how to fix it step by step, the result in numbers,
then a survey ("anh em nào bị giống vậy không?"). Real photos in a 3D scene with a camera that never stops: a mainboard
whose RAM moves between its slots, or a product's own photos. Drawn by code: `tools/video-meo-30s` (three.js with text on a
2D canvas, and render.mjs). The steps are huyen_thoai_3d's, which take the template's module as a parameter.
"""

import io
import json
import re
import sys
from collections.abc import Callable
from functools import cache
from pathlib import Path

from PIL import Image, ImageOps
from sqlalchemy.orm import Session as DbSession

from . import config, huyen_thoai_3d
from .claude import ClaudeError, ScriptOutputError, json_object
from .dai_chien_vs import normalized
from .huyen_thoai_3d import (  # the parts that do not depend on the template
    STORED,
    ImageError,
    attach,
    issue,
    set_music,
)
from .models import Job, KnowledgeTopic, MediaItem, TemplateVideoJob
from .script_rules import DEFAULT_BANNED_WORDS, banned_hits
from .storage import DirectoryStorage

__all__ = ["ImageError", "attach", "image_file", "keep_image", "set_music"]

TEMPLATE_KEY = "meo-30s"
TEMPLATE_NAME = "Mẹo 30 giây"
DESCRIPTION = (
    "Một vấn đề PC anh em hay gặp: câu hỏi, vì sao, cách sửa từng bước, kết quả bằng số rồi khảo sát. Ảnh thật trong cảnh "
    "3D, máy quay luôn chuyển động. Dài 30–40 giây."
)
TAGS = ["PC", "3D", "Mẹo"]
BUILD_MODES = ["code"]  # no AI pictures: what to touch has to be shown as it is

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
UPLOAD_VOICE = False
# A new episode starts with these (the owner's choice, 2026-12-25); a member changes them for the episode.
DEFAULT_VOICE = {"voice_id": "vieneu:hai-dang", "voice_speed": 1.25}
DEFAULT_MUSIC = "Nhạc GG Setup"  # the name of a Thư viện nhạc track
COVER = ("hook", 10)  # template_kinds.cover_second: as late as it may be, so that both numbers are seen
TIMEOUTS = {"stills": 300, "voice": 300, "draft": 1200, "final": 3600}
EXAMPLE = "meo-01.json"

# The same numbers as tools/video-meo-30s/config.js; a test keeps them equal.
BASE_SECONDS = {"hook": 4, "cause": 4, "fix": 4.8, "result": 5, "survey": 4.4}
LEAD, TAIL = 0.3, 0.35
SYLLABLES_PER_SECOND = 4.5 * 1.25  # tier_list.py's estimate, read at this template's own speed
SHORT_SECONDS, LONG_SECONDS, MAX_SECONDS = 30, 45, 60  # 30: the shortest a finished video may be (QC)

BOARD, PHOTO = "khe_ram", "anh"  # what stands in the 3D scene
_NUMBER = re.compile(r"\d")


def tool_dir() -> Path:
    """The folder with render.mjs: MEO30S_DIR, or tools/video-meo-30s of the repository."""
    raw = config.read_env("MEO30S_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-meo-30s"


@cache
def _schema(folder: Path) -> dict:
    return json.loads((folder / "schema.json").read_text(encoding="utf-8"))


def schema() -> dict:
    return _schema(tool_dir())


def sample_file(name: str) -> Path | None:
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


# ---------- the product's photos (image, causes[].image, fixes[].image) ----------

CANVAS = (1400, 1000)
FIT = (1300, 900)
_SAMPLE = re.compile(r"^data/[\w.-]+\.webp$")


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a cut-out photo of Kho tư liệu for this video, centred and sized, and returns its reference."""
    item = db.get(MediaItem, media_id)
    if item is None or item.kind != "photo" or not storage.exists(item.storage_key):
        raise ImageError("Không thấy ảnh này trong Kho tư liệu", 404)
    try:
        with Image.open(storage.path(item.storage_key)) as opened:
            picture = normalized(ImageOps.exif_transpose(opened), CANVAS, FIT)
    except (OSError, Image.DecompressionBombError):
        raise ImageError("Không đọc được ảnh này") from None
    out = io.BytesIO()
    picture.save(out, "WEBP", quality=92)
    key = f"template-videos/{tv.id}/image-{media_id}.webp"
    storage.save_bytes(key, out.getvalue())
    return STORED + key


def image_file(storage: DirectoryStorage, tv: TemplateVideoJob, ref: str) -> Path | None:
    """The file a photo's reference names: kept for this video, or a sample of this template."""
    if _SAMPLE.match(ref):
        file = tool_dir() / ref
        return file if file.is_file() else None
    return huyen_thoai_3d.image_file(storage, tv, ref) if ref.startswith(STORED) else None


def _with_image_files(
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    script: dict,
    folder: Path,
    relative: bool = False,
) -> dict:
    """The data for render.mjs: the photos as files of the step, named by their absolute path, or
    `images/<name>` (beside the data file) for a render machine's bundle."""
    from .mat_cat import MatCatError

    out = json.loads(json.dumps(script))
    parts = [("image", "main", out)]
    parts += [(f"causes[{n}].image", f"c{n + 1}", c) for n, c in enumerate(out["causes"])]
    parts += [(f"fixes[{n}].image", f"f{n + 1}", f) for n, f in enumerate(out["fixes"])]
    for path, name, part in parts:
        if out["stage"] == BOARD:  # the mainboard and its RAM are the tool's own
            part.pop("image", None)
        if not part.get("image"):
            continue
        source = image_file(storage, tv, part["image"])
        if source is None:
            raise MatCatError(f"{_where(path)}: ảnh đã bị xoá, hãy chọn lại ảnh")
        target = folder / "images" / f"{name}{source.suffix}"
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source.read_bytes())
        part["image"] = f"images/{target.name}" if relative else str(target.resolve())
    return out


# ---------- the data's checks ----------

NAMES = {
    "episode": "Số tập",
    "title": "Tiêu đề",
    "tip": "Mẹo tóm tắt",
    "stage": "Cảnh 3D",
    "image": "Ảnh",
    "problem": "Vấn đề",
    "line1": "Dòng 1",
    "line2": "Dòng 2",
    "from": "Số lúc đầu",
    "to": "Số thực tế",
    "unit": "Đơn vị",
    "causes": "Vì sao",
    "fixes": "Cách sửa",
    "note": "Ghi chú",
    "warning": "Cảnh báo",
    "slots": "Khe RAM",
    "specs": "Hai thẻ thông số",
    "stat": "Thanh số liệu",
    "label": "Nhãn",
    "value": "Giá trị",
    "sub": "Dòng phụ",
    "key": "Phím bấm",
    "toggle": "Công tắc",
    "on": "Chữ khi bật",
    "result": "Kết quả",
    "headline": "Số hoặc chữ lớn",
    "bars": "Thanh so sánh",
    "bar_unit": "Đơn vị của thanh",
    "stamp": "Tem",
    "survey": "Khảo sát",
    "yes": "Nút 1",
    "no": "Nút 2",
    "hint": "Gợi ý",
    "caption": "Phụ đề",
    "voice": "Lời đọc",
    "sources": "Nguồn",
}


def _where(path: str) -> str:
    words: list[str] = []
    for word, index in re.findall(r"([A-Za-z_0-9]+)|\[(\d+)\]", path):
        if word:
            words.append(NAMES.get(word, word))
        elif words:
            words[-1] += f" {int(index) + 1}"
    return f"{' › '.join(words)} ({path})"


def _dict(value: object, key: str) -> dict:
    found = value.get(key) if isinstance(value, dict) else None
    return found if isinstance(found, dict) else {}


def _list(script: dict, key: str) -> list[dict]:
    found = script.get(key)
    return [x if isinstance(x, dict) else {} for x in found] if isinstance(found, list) else []


def _line(value: object) -> str:
    return " ".join(str(value or "").split())


def _scenes(script: dict) -> list[tuple[str, str, str, dict]]:
    """(scene key, base, path in the data, the scene's part) in the video's order."""
    causes = [(f"c{n + 1}", "cause", f"causes[{n}]", c) for n, c in enumerate(_list(script, "causes"))]
    fixes = [(f"f{n + 1}", "fix", f"fixes[{n}]", f) for n, f in enumerate(_list(script, "fixes"))]
    return [
        ("hook", "hook", "problem", _dict(script, "problem")),
        *causes,
        *fixes,
        ("result", "result", "result", _dict(script, "result")),
        ("survey", "survey", "survey", _dict(script, "survey")),
    ]


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length before the voice exists: its own, longer when reading its line should take longer."""
    read = [len(_line(part.get("voice")).split()) / SYLLABLES_PER_SECOND for _, _, _, part in _scenes(script)]
    bases = [BASE_SECONDS[base] for _, base, _, _ in _scenes(script)]
    return [round(max(base, LEAD + spoken + TAIL), 2) for base, spoken in zip(bases, read, strict=True)]


def _stage_checks(script: dict, errors: list[dict]) -> None:
    """What the chosen 3D scene needs: the RAM's slots on the mainboard, or a main photo."""
    steps = [s for s in _scenes(script) if s[1] in ("cause", "fix")]
    if script.get("stage") == PHOTO and not _line(script.get("image")):
        errors.append(issue("no_image", "Chọn ảnh sản phẩm chính (Kho tư liệu)", "image"))
    if script.get("stage") == BOARD:
        for name, path in (("Vì sao 1", "causes[0]"), ("một cách sửa", "fixes")):
            has = any(part.get("slots") for _, _, where, part in steps if where.startswith(path))
            if not has:
                errors.append(issue("no_slots", f"Cảnh main và RAM: {name} phải ghi hai khe đang cắm", f"{path}.slots"))
    for _, base, path, part in steps:
        slots = part.get("slots")
        if isinstance(slots, list) and len(slots) == 2 and slots[0] == slots[1]:
            errors.append(
                issue("same_slot", f"{_where(path)}: hai thanh RAM phải ở hai khe khác nhau", f"{path}.slots")
            )
        other = "specs" if base == "cause" else "toggle"
        if part.get("stat") and part.get(other):
            message = f"{_where(path)}: chỉ dùng một trong hai, {NAMES[other].lower()} hoặc thanh số liệu"
            errors.append(issue("one_card", message, f"{path}.stat"))
        if part.get("key") and not part.get("toggle"):
            message = f"{_where(path)}: có phím bấm thì cần cả công tắc"
            errors.append(issue("key_alone", message, f"{path}.toggle"))


def _text_checks(script: dict, banned: list[str], errors: list[dict], warnings: list[dict]) -> None:
    for path, text in _texts(script):
        field = path.rsplit(".", 1)[-1]
        if field == "voice":
            if _NUMBER.search(text):
                errors.append(issue("spoken_digits", f"{_where(path)}: còn chữ số, phải viết thành chữ", path))
            if letters := re.findall(r"\b[A-Z]{2,}\b", text):
                message = f"{_where(path)}: “{letters[0]}” nên viết theo cách đọc"
                warnings.append(issue("spoken_letters", message, path))
        if field == "caption" and text.count("*") % 2:
            errors.append(issue("caption_marks", f"{_where(path)}: dấu * phải đi theo cặp quanh từ khoá", path))
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path."""
    shown = ("title", "line1", "line2", "note", "warning", "headline", "stamp", "yes", "no", "hint", "caption", "voice")
    found = [(key, _line(script.get(key))) for key in ("title", "tip")]
    found += [(f"{path}.{key}", _line(part.get(key))) for _, _, path, part in _scenes(script) for key in shown]
    return [(path, text) for path, text in found if text]


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save and every render, `warnings` are shown and do not."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _stage_checks(script, errors)
    _text_checks(script, DEFAULT_BANNED_WORDS if banned_words is None else banned_words, errors, warnings)
    sources = script.get("sources")
    for n, source in enumerate(sources if isinstance(sources, list) else []):
        if _line(source) and not _line(source).startswith("https://"):
            errors.append(issue("source_link", f"Nguồn {n + 1}: phải là link https://", f"sources[{n}]"))
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > LONG_SECONDS:
        found = issue("too_long", f"Video ước tính {seconds:.0f} giây, nên 30–40 giây: rút bớt lời", "fixes")
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    elif seconds < SHORT_SECONDS:
        message = f"Video ước tính {seconds:.0f} giây, dưới 30 giây sẽ không qua QC: thêm một nguyên nhân hoặc cách sửa"
        warnings.append(issue("too_short_video", message, "fixes"))
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(scene key, line) in the order they are read, one line per scene."""
    return [(key, _line(part.get("voice"))) for key, _, _, part in _scenes(script) if _line(part.get("voice"))]


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def item_count(script: dict) -> int:
    return len(voice_lines(script))


def title_of(script: dict) -> str:
    return _line(script.get("title"))


def caption_of(script: dict) -> str:
    """The series' caption ("🔥 MẸO PC #{n} | {tip}" and the survey), with the steps between them to be saved and reread."""
    steps = [f"{n}. {_line(f.get('title')).capitalize()}" for n, f in enumerate(_list(script, "fixes"), start=1)]
    survey = _dict(script, "survey")
    question = f"{_line(survey.get('line1'))} {_line(survey.get('line2'))}".strip().capitalize()
    rows = [f"🔥 MẸO PC #{script.get('episode', 1)} | {_line(script.get('tip'))}", *steps]
    return "\n".join([*rows, f"{question} Lưu lại để dùng khi cần nhé.".strip()])


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Mẹo 30 giây" của nhóm "{topic.name}": video dọc 30–40 giây, giải quyết ĐÚNG MỘT vấn đề
PC, người mới làm theo được ngay. Hình do code dựng sẵn; bạn chỉ điền dữ liệu, không viết code.

Vấn đề, cách sửa và số liệu kèm nguồn: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

MẠCH: "problem" là câu hỏi đúng cái anh em đang gặp. "causes" là 1–2 nguyên nhân. "fixes" là 1–3 bước, mỗi bước nói rõ làm gì và ở
đâu. "result" là kết quả bằng số. "survey" hỏi anh em nào bị giống vậy và mời bình luận một thông tin cụ thể.

CẢNH 3D ("stage"): "{BOARD}" khi mẹo nói về khe cắm hai thanh RAM trên main bốn khe; khi đó "causes" đầu tiên và một "fixes" phải có
"slots" (hai khe đang cắm, đếm từ CPU ra). Mẹo khác thì "{PHOTO}", không điền "slots"; người làm video tự chọn ảnh, không điền "image".

SỐ LIỆU: chỉ dùng số có trong phần trên, không thêm, không đoán; mọi link lấy số ghi vào "sources". Số tính ra thì ghi cách tính và chữ
"lý thuyết" ở "result.note". Không hứa mức tăng FPS nếu không có bài đo. Không có số thì "result.headline" là chữ ngắn (ví dụ "XONG!")
và bỏ "bars". "from" và "to" ở "problem" chỉ điền khi có đủ hai số.

THẺ TRÊN HÌNH: mỗi nguyên nhân dùng tối đa một trong "specs" (hai thẻ, trước và sau) hoặc "stat". Mỗi cách sửa dùng tối đa một trong
"toggle" (công tắc bật, có thể kèm "key" là phím bấm trước đó) hoặc "stat".

CHỮ TRÊN MÀN: "title", "line1", "line2", "stamp", "yes", "no" viết hoa. "note" viết thường. Việc tùy từng máy thì nhắc xem sách của
main. Mẹo có rủi ro (điện, BIOS, mất dữ liệu) thì điền "warning" ở bước đó.
PHỤ ĐỀ ("caption"): 1–3 cụm ngắn cách nhau bằng "|", từ khoá đặt giữa hai dấu *.

LỜI ĐỌC ("voice"): gọi anh em, câu ngắn, thân thiện, không lên lớp, không chào hỏi. Cả tập 130–155 âm tiết. Số viết thành chữ, tiếng Anh
phiên âm (RAM = ram, XMP = ích em pi, EXPO = ếch pô, BIOS = bai ốt, CPU = xê pê u, Delete = đi lít, SSD = ét ét đê, card = cạc).
CẤM: "chắc chắn 100%", "tăng gấp đôi FPS", "đỉnh cao", "không chỉ… mà còn".
Tuyệt đối không dùng các từ cấm: {banned}.

Schema (giới hạn từng trường): {json.dumps(schema(), ensure_ascii=False)}

Tập mẫu (viết tập mới theo đúng cấu trúc này, đổi "episode" theo số tập; nội dung và số liệu của tập mẫu không dùng lại):
{json.dumps(example, ensure_ascii=False)}"""


def generate(
    topic: KnowledgeTopic, idea: str, label: str, count_call: Callable[[], None], call: Callable[[str, str], str]
) -> dict:
    """One call, never looped. Data that fails the checks is still kept so a member fixes it on the page."""
    count_call()
    raw = call(prompt(topic, idea), label)
    try:
        return json_object(raw)
    except ScriptOutputError as err:
        raise ClaudeError(f"Dữ liệu AI viết không đọc được: {err}", raw[:2000]) from None


# ---------- the worker's steps ----------


def run_step(
    db: DbSession, job: Job, tv: TemplateVideoJob, step: str, storage: DirectoryStorage, folder: Path, name: str
) -> str:
    """One step for mat_cat.run: Huyền thoại 3D's step code with this template's tool, checks and voice lines."""
    return huyen_thoai_3d.run_step(db, job, tv, step, storage, folder, name, kind=sys.modules[__name__])


TOOL_FILES = (
    "render.mjs",
    "meo_30s.html",
    "scene.js",
    "config.js",
    "cues.json",
    "schema.json",
    "package.json",
    "package-lock.json",
)
TOOL_FOLDERS = ("fonts", "sfx", "parts")


def tool_files() -> list[tuple[str, Path]]:
    """What a render machine needs of the tool folder, as (name in the bundle's tool/, file)."""
    tool = tool_dir()
    found = [(name, tool / name) for name in TOOL_FILES]
    for folder in TOOL_FOLDERS:
        found += [(p.relative_to(tool).as_posix(), p) for p in sorted((tool / folder).rglob("*")) if p.is_file()]
    return found


def remove_leftovers(name: str) -> None:
    """render.mjs keeps nothing in its folder when given --out and --out-dir; nothing to clean."""
