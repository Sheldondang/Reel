"""The "Cấu hình bẩn" template of "Video mẫu" (docs/decisions/2026-12-25-cau-hinh-ban-template.md).

A cheap PC from old parts, told as a joke: a provocative question, each part with its photo and price taken out of the
wallet, a guessing round, the total, which games it plays, then "ngon hay phí tiền?". Real photos in a 3D scene, a 3D model
for a part without one. Drawn by code: `tools/video-cau-hinh-ban` (three.js with text on a 2D canvas, and render.mjs). The
steps are huyen_thoai_3d's, which take the template's module as a parameter.
"""

import io
import json
import re
import sys
from collections.abc import Callable
from functools import cache
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps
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

TEMPLATE_KEY = "cau-hinh-ban"
TEMPLATE_NAME = "Cấu hình bẩn"
DESCRIPTION = (
    "Bộ PC giá rẻ từ đồ cũ, kể kiểu troll: câu hỏi khiêu khích, từng món trừ tiền trong ví, đoán card, tổng tiền, chiến được "
    "game gì rồi hỏi ngon hay phí tiền. Ảnh thật, giọng có tiếng cười. Dài 35–45 giây."
)
TAGS = ["PC", "3D", "Troll"]
BUILD_MODES = ["code"]

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
OWN_MUSIC = True  # "Sneaky Snitch" (CC BY 4.0), shipped with the tool; a track of Thư viện nhạc replaces it
UPLOAD_VOICE = False
# The owner's choice (2026-12-25): this voice reads [cười], [thở dài] and [hắng giọng] as sounds.
DEFAULT_VOICE = {"voice_id": "vieneu:adam-2", "voice_speed": 1.35}
COVER = ("hook", 1.4)
TIMEOUTS = {"stills": 300, "voice": 420, "draft": 1200, "final": 3600}
EXAMPLE = "pc-2-trieu.json"

# The same numbers as tools/video-cau-hinh-ban/config.js; a test keeps them equal.
BASE_SECONDS = {"hook": 2.6, "guess": 2.4, "part": 2, "combo": 1.6, "total": 3.2, "games": 3.6, "ask": 4}
LEAD, TAIL, END = 0.1, 0.14, 0.7
SYLLABLES_PER_SECOND = 3.6 * 1.35  # pauses included; measured on takes of the default voice
SHORT_SECONDS, LONG_SECONDS, MAX_SECONDS = 30, 45, 60

SOUNDS = ("cười", "thở dài", "hắng giọng")  # what VieNeu reads as a sound, in square brackets
SOUND_SECONDS = 0.4
_NUMBER = re.compile(r"\d")
_TAG = re.compile(r"\[([^\]]*)\]")
CREDIT = "Nhạc: Sneaky Snitch, Kevin MacLeod (incompetech.com), CC BY 4.0"


def tool_dir() -> Path:
    """The folder with render.mjs: CAUHINHBAN_DIR, or tools/video-cau-hinh-ban of the repository."""
    raw = config.read_env("CAUHINHBAN_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-cau-hinh-ban"


@cache
def _schema(folder: Path) -> dict:
    return json.loads((folder / "schema.json").read_text(encoding="utf-8"))


def schema() -> dict:
    return _schema(tool_dir())


def sample_file(name: str) -> Path | None:
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


# ---------- the parts' photos (parts[].image) ----------

CANVAS = (1400, 1000)
FIT = (1300, 920)
WHITE = 243  # a backdrop pixel has every channel at least this bright


def without_white(picture: Image.Image) -> Image.Image:
    """A shop's photo on white with the backdrop taken away: only the white that touches the frame's edge goes, so a white
    label or a pale lid stays. A photo that is already cut out is left as it is."""
    picture = picture.convert("RGBA")
    if min(picture.size) < 100:
        raise ImageError("Ảnh quá nhỏ, hãy chọn ảnh rõ hơn")
    if picture.getchannel("A").getextrema()[0] < 250:
        return picture
    picture.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
    red, green, blue, _ = picture.split()
    white = ImageChops.darker(ImageChops.darker(red, green), blue).point(lambda v: 255 if v >= WHITE else 0)
    width, height = picture.size
    corners = [white.getpixel(p) for p in ((2, 2), (width - 3, 2), (2, height - 3), (width - 3, height - 3))]
    if corners.count(255) < 3:
        raise ImageError("Ảnh phải có nền trắng, hoặc là PNG đã tách nền")
    # The fill walks pixel by pixel in Python, so it runs on a small copy with a white rim that joins every edge.
    small = white.copy()
    small.thumbnail((600, 600), Image.Resampling.NEAREST)
    field = ImageOps.expand(small, 1, 255)
    ImageDraw.floodfill(field, (0, 0), 128)
    outside = field.crop((1, 1, field.width - 1, field.height - 1)).point(lambda v: 255 if v == 128 else 0)
    outside = outside.resize(picture.size, Image.Resampling.NEAREST).filter(ImageFilter.MaxFilter(9))
    alpha = ImageChops.invert(ImageChops.multiply(outside, white))
    if alpha.histogram()[255] < 0.02 * width * height:
        raise ImageError("Món gần như trắng hẳn trên nền trắng nên không tách được: hãy dùng PNG đã tách nền")
    picture.putalpha(alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8)))
    return picture


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a photo of Kho tư liệu for this video, cut out, centred and sized, and returns its reference."""
    item = db.get(MediaItem, media_id)
    if item is None or item.kind != "photo" or not storage.exists(item.storage_key):
        raise ImageError("Không thấy ảnh này trong Kho tư liệu", 404)
    try:
        with Image.open(storage.path(item.storage_key)) as opened:
            picture = normalized(without_white(ImageOps.exif_transpose(opened)), CANVAS, FIT)
    except (OSError, Image.DecompressionBombError):
        raise ImageError("Không đọc được ảnh này") from None
    out = io.BytesIO()
    picture.save(out, "WEBP", quality=92)
    key = f"template-videos/{tv.id}/image-{media_id}.webp"
    storage.save_bytes(key, out.getvalue())
    return STORED + key


def image_file(storage: DirectoryStorage, tv: TemplateVideoJob, ref: str) -> Path | None:
    """The file a photo's reference names, kept for this video."""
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
    for n, part in enumerate(out["parts"]):
        if not part.get("image"):
            part.pop("image", None)
            continue
        source = image_file(storage, tv, part["image"])
        if source is None:
            raise MatCatError(f"{_where(f'parts[{n}].image')}: ảnh đã bị xoá, hãy chọn lại ảnh")
        target = folder / "images" / f"p{n + 1}{source.suffix}"
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source.read_bytes())
        part["image"] = f"images/{target.name}" if relative else str(target.resolve())
    return out


# ---------- the data's checks ----------

NAMES = {
    "episode": "Số tập",
    "title": "Tiêu đề",
    "budget": "Ngân sách",
    "hook": "Mở đầu",
    "line1": "Dòng 1",
    "line2": "Dòng 2",
    "stamp": "Tem",
    "parts": "Món",
    "kind": "Loại",
    "name": "Tên",
    "note": "Dòng phụ",
    "price": "Giá",
    "marks": "Chữ trên thân",
    "image": "Ảnh",
    "guess": "Cho đoán",
    "line": "Câu đố",
    "combo": "Chốt giá chung",
    "total": "Tổng tiền",
    "games": "Chiến được gì",
    "items": "Dòng",
    "ok": "Chơi được",
    "ask": "Câu hỏi cuối",
    "yes": "Nút 1",
    "no": "Nút 2",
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
    found = [("hook", "hook", "hook", _dict(script, "hook"))]
    for n, part in enumerate(_list(script, "parts")):
        if part.get("guess"):
            found.append((f"g{n + 1}", "guess", f"parts[{n}].guess", _dict(part, "guess")))
        found.append((f"p{n + 1}", "part", f"parts[{n}]", part))
        if part.get("combo"):
            found.append((f"k{n + 1}", "combo", f"parts[{n}].combo", _dict(part, "combo")))
    return [*found, *((key, key, key, _dict(script, key)) for key in ("total", "games", "ask"))]


def _reading_seconds(line: str) -> float:
    return len(_TAG.sub(" ", line).split()) / SYLLABLES_PER_SECOND + SOUND_SECONDS * len(_TAG.findall(line))


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length before the voice exists: its own, longer when reading its line should take longer."""
    return [
        round(max(BASE_SECONDS[base], LEAD + _reading_seconds(_line(part.get("voice"))) + TAIL), 2)
        + (END if base == "ask" else 0)
        for _, base, _, part in _scenes(script)
    ]


def spent(script: dict) -> int:
    """What every price adds up to, in thousands of đồng."""
    prices = [part.get("price") for _, base, _, part in _scenes(script) if base in ("part", "combo")]
    return sum(p for p in prices if isinstance(p, int) and not isinstance(p, bool))


def _price_checks(script: dict, errors: list[dict], warnings: list[dict]) -> None:
    """Every part is paid once: its own price, or the next combo's."""
    parts = _list(script, "parts")
    waiting: int | None = None  # the first part whose price has not come yet
    for n, part in enumerate(parts):
        priced, combo = part.get("price") is not None, bool(part.get("combo"))
        if priced and combo:
            message = f"{_where(f'parts[{n}]')}: món đã tính trong giá chung thì không điền giá riêng"
            errors.append(issue("two_prices", message, f"parts[{n}].price"))
        if priced and not combo and waiting is not None:
            break
        waiting = None if priced or combo else (n if waiting is None else waiting)
    if waiting is not None:
        message = f"{_where(f'parts[{waiting}]')}: chưa có giá, và không có lần chốt giá chung nào ngay sau đó"
        errors.append(issue("no_price", message, f"parts[{waiting}].price"))
    budget = script.get("budget")
    if isinstance(budget, int) and spent(script) >= budget:
        message = f"Tổng {spent(script)}K không nhỏ hơn ngân sách {budget}K: phải còn dư ít nhất 1K"
        errors.append(issue("over_budget", message, "budget"))
    for n, part in enumerate(parts):
        if not part.get("image"):
            message = f"{_where(f'parts[{n}]')}: chưa có ảnh thật, video sẽ dùng hình 3D"
            warnings.append(issue("no_photo", message, f"parts[{n}].image"))


def _text_checks(script: dict, banned: list[str], errors: list[dict], warnings: list[dict]) -> None:
    for path, text in _texts(script):
        field = path.rsplit(".", 1)[-1]
        if field == "voice":
            for tag in _TAG.findall(text):
                if tag not in SOUNDS:
                    allowed = ", ".join(f"[{s}]" for s in SOUNDS)
                    message = f"{_where(path)}: không có biểu cảm [{tag}], chỉ dùng {allowed}"
                    errors.append(issue("unknown_sound", message, path))
            if not _TAG.sub("", text).strip(" .,!?"):
                errors.append(issue("only_sound", f"{_where(path)}: phải có lời, không chỉ biểu cảm", path))
            if _NUMBER.search(text):
                errors.append(issue("spoken_digits", f"{_where(path)}: còn chữ số, phải viết thành chữ", path))
            if letters := re.findall(r"\b[A-Z]{2,}\b", text.replace("GTX", "").replace("RTX", "")):
                message = f"{_where(path)}: “{letters[0]}” nên viết theo cách đọc"
                warnings.append(issue("spoken_letters", message, path))
        if field == "caption" and text.count("*") % 2:
            errors.append(issue("caption_marks", f"{_where(path)}: dấu * phải đi theo cặp quanh từ khoá", path))
        if field == "caption" and _TAG.search(text):
            errors.append(issue("caption_sound", f"{_where(path)}: biểu cảm chỉ để trong lời đọc", path))
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path."""
    shown = ("line", "line1", "line2", "title", "name", "note", "stamp", "yes", "no", "caption", "voice")
    found = [("title", _line(script.get("title")))]
    found += [(f"{path}.{key}", _line(part.get(key))) for _, _, path, part in _scenes(script) for key in shown]
    for n, item in enumerate(_list(_dict(script, "games"), "items")):
        found += [(f"games.items[{n}].{key}", _line(item.get(key))) for key in ("name", "note")]
    return [(path, text) for path, text in found if text]


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save and every render, `warnings` are shown and do not."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _price_checks(script, errors, warnings)
    _text_checks(script, DEFAULT_BANNED_WORDS if banned_words is None else banned_words, errors, warnings)
    sources = script.get("sources")
    for n, source in enumerate(sources if isinstance(sources, list) else []):
        if _line(source) and not _line(source).startswith("https://"):
            errors.append(issue("source_link", f"Nguồn {n + 1}: phải là link https://", f"sources[{n}]"))
    if not sources:
        warnings.append(issue("no_source", "Chưa có link nguồn cho giá và cho game chơi được", "sources"))
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > LONG_SECONDS:
        found = issue("too_long", f"Video ước tính {seconds:.0f} giây, nên 35–45 giây: rút bớt lời", "parts")
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    elif seconds < SHORT_SECONDS:
        message = f"Video ước tính {seconds:.0f} giây, dưới 30 giây sẽ không qua QC: thêm món hoặc thêm lời"
        warnings.append(issue("too_short_video", message, "parts"))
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


def money(thousands: int) -> str:
    return f"{thousands:,}".replace(",", ".") + "K"


def caption_of(script: dict) -> str:
    """The parts with their prices, the total and the closing question. The music's credit is asked by its licence: a
    member who picks another track deletes that line."""
    rows, waiting = [], []
    for part in _list(script, "parts"):
        waiting.append(_line(part.get("name")))
        price = part.get("price") if part.get("price") is not None else _dict(part, "combo").get("price")
        if isinstance(price, int):
            rows.append(f"• {' + '.join(waiting)}: {money(price)}")
            waiting = []
    ask = _dict(script, "ask")
    question = f"{_line(ask.get('line1'))} {_line(ask.get('line2'))}".strip().capitalize()
    total = f"👉 Tổng {money(spent(script))}. {_line(_dict(script, 'total').get('note'))}."
    return "\n".join([f"😏 {title_of(script)}", *rows, total, question, CREDIT])


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Cấu hình bẩn" của nhóm "{topic.name}": video dọc 35–45 giây về một bộ PC giá rẻ ráp từ
đồ cũ, giọng troll, làm người xem phải vào bình luận cãi nhau. Hình do code dựng sẵn; bạn chỉ điền dữ liệu, không viết code.

Ngân sách, cấu hình, giá và nguồn: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

MẠCH: "hook" là câu nghe vô lý ("2 TRIỆU" / "ĐÒI CHƠI LIÊN MINH?") rồi đóng tem trả lời. "parts" đi từng món. Đúng một món (thường là
card) có "guess" cho đoán trước khi lộ mặt. "total" chốt tổng tiền và nói số tiền dư mua được gì. "games" có ít nhất một dòng không
chơi được. "ask" hỏi ngon hay phí tiền, rồi thách người chê để lại cấu hình của họ.

GIÁ: tính bằng nghìn đồng, chỉ dùng giá có trong phần trên, không đoán. Món nào thiếu giá thì để trống "price", app sẽ báo người làm
điền. Vài món bán chung một giá thì để trống "price" của chúng và ghi "combo" ở món cuối. Tổng phải nhỏ hơn "budget".

SỰ THẬT: troll cách nói, không troll thông số. Không hứa FPS nếu không có bài đo. Game chỉ ghi chơi được khi máy đạt cấu hình tối thiểu
hãng công bố, link để vào "sources". Không chê người xem, không chê thương hiệu là lừa đảo, không xúi mua đồ mất an toàn điện.

LỜI ĐỌC ("voice"): câu ngắn, ví von đời thường, châm chọc món đồ và chính mình. Cả tập 150–190 âm tiết. Số viết thành chữ. Biểu cảm đặt
trong ngoặc vuông, chỉ có [cười], [thở dài], [hắng giọng]; cả tập 4–6 chỗ, đặt ngay sau câu đùa.
CHỮ TRÊN MÀN: "line1", "line2", "line", "name", "stamp", "yes", "no" viết hoa. "note" viết thường.
PHỤ ĐỀ ("caption"): 1–4 cụm cách nhau bằng "|", mỗi cụm đúng một nhịp nghỉ của lời đọc, từ khoá đặt giữa hai dấu *, không ghi biểu cảm.
Không điền "image": người làm video tự chọn ảnh.
Tuyệt đối không dùng các từ cấm: {banned}.

Schema (giới hạn từng trường): {json.dumps(schema(), ensure_ascii=False)}

Tập mẫu (viết tập mới theo đúng cấu trúc này, đổi "episode" theo số tập; câu đùa, giá và số liệu của tập mẫu không dùng lại):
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
    "cau_hinh_ban.html",
    "scene.js",
    "config.js",
    "cues.json",
    "schema.json",
    "package.json",
    "package-lock.json",
)
TOOL_FOLDERS = ("fonts", "sfx", "music")


def tool_files() -> list[tuple[str, Path]]:
    """What a render machine needs of the tool folder, as (name in the bundle's tool/, file)."""
    tool = tool_dir()
    found = [(name, tool / name) for name in TOOL_FILES]
    for folder in TOOL_FOLDERS:
        found += [(p.relative_to(tool).as_posix(), p) for p in sorted((tool / folder).rglob("*")) if p.is_file()]
    return found


def remove_leftovers(name: str) -> None:
    """render.mjs keeps nothing in its folder when given --out and --out-dir; nothing to clean."""
