"""The "Đoán giá linh kiện" template of "Video mẫu" (docs/decisions/2026-12-24-doan-gia-template.md, brief
docs/briefs/doan-gia.md).

A price quiz: two to four products on a stage, three choices each, a 3-2-1 countdown in which nobody speaks, then the price
rolls and stops. The last scene is the answer board. Drawn by code: `tools/video-doan-gia` (DOM in headless Chrome, and
render.mjs). The steps are huyen_thoai_3d's, which take the template's module as a parameter.

The app reads the choices, the answer and the price from the numbers that are shown, and refuses a text that gives a price
away before it is revealed.
"""

import io
import json
import re
import sys
from collections.abc import Callable
from datetime import date, datetime
from functools import cache
from pathlib import Path
from zoneinfo import ZoneInfo

from PIL import Image, ImageOps
from sqlalchemy.orm import Session as DbSession

from . import config, huyen_thoai_3d
from .claude import ClaudeError, ScriptOutputError, json_object
from .deal_tuan import PRICE_DAYS, price_words
from .hang_re import on_bench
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

TEMPLATE_KEY = "doan-gia"
TEMPLATE_NAME = "Đoán giá linh kiện"
DESCRIPTION = (
    "Trò đoán giá 2–4 món: ảnh sản phẩm không nền trên sân khấu, ba lựa chọn A, B, C, đếm ngược 3-2-1 rồi số giá quay và "
    "dừng đúng lúc đọc. Kéo bình luận. Dài 35–60 giây."
)
TAGS = ["PC", "2D", "Đoán giá"]
BUILD_MODES = ["code"]  # no AI pictures: people guess the price of the real product

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
UPLOAD_VOICE = False  # four voice lines for a product, two of them written by the app
COVER = ("hook", 3)  # template_kinds.cover_second: the opening, which shows no price
TIMEOUTS = {"stills": 180, "voice": 300, "draft": 900, "final": 1800}
EXAMPLE = "doan-gia-01.json"

# The same numbers as tools/video-doan-gia/config.js; a test keeps them equal.
BASE_SECONDS = {"hook": 3.6, "end": 4.2}
LEAD, GAP, TAIL, COUNT = 0.3, 0.2, 0.4, 2.7
SYLLABLES_PER_SECOND = 4.5  # as tier_list.py, for the length estimate before the voice exists
LONG_SECONDS, MAX_SECONDS = 60, 75  # 75: the group's longest video (channel_seconds)
VIETNAM = ZoneInfo("Asia/Ho_Chi_Minh")

LETTERS = ("A", "B", "C")
SPOKEN_LETTERS = ("a", "bê", "xê")
MIN_GAP = 0.15  # two choices are at least this share of the real price apart
BIG = 5_000_000  # from here a price is rounded to a million, below it to a hundred thousand


def tool_dir() -> Path:
    """The folder with render.mjs: DOANGIA_DIR, or tools/video-doan-gia of the repository."""
    raw = config.read_env("DOANGIA_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-doan-gia"


@cache
def _schema(folder: Path) -> dict:
    return json.loads((folder / "schema.json").read_text(encoding="utf-8"))


def schema() -> dict:
    return _schema(tool_dir())


def sample_file(name: str) -> Path | None:
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


def today() -> date:
    return datetime.now(VIETNAM).date()


# ---------- the products' photos (items[].image) ----------

_SAMPLE = re.compile(r"^data/[\w.-]+\.webp$")


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a cut-out photo of Kho tư liệu for this video, sized for the page, and returns its reference."""
    item = db.get(MediaItem, media_id)
    if item is None or item.kind != "photo" or not storage.exists(item.storage_key):
        raise ImageError("Không thấy ảnh này trong Kho tư liệu", 404)
    try:
        with Image.open(storage.path(item.storage_key)) as opened:
            picture = on_bench(ImageOps.exif_transpose(opened))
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
    logo: Path | None = None,
) -> dict:
    """The data for render.mjs: the photos and the brand's logo as files of the step, named by their absolute path, or
    `images/<name>` (beside the data file) for a render machine's bundle."""
    from .mat_cat import MatCatError

    out = json.loads(json.dumps(script))
    out.pop("brand_logo", None)

    def put(source: Path, name: str) -> str:
        target = folder / "images" / name
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source.read_bytes())
        return f"images/{name}" if relative else str(target.resolve())

    if logo is not None:
        out["brand_logo"] = put(logo, "brand_logo.png")
    for n, item in enumerate(out["items"]):
        source = image_file(storage, tv, item["image"])
        if source is None:
            raise MatCatError(f"{_where(f'items[{n}].image')}: ảnh đã bị xoá, hãy chọn lại ảnh")
        item["image"] = put(source, f"item{n + 1}{source.suffix}")
    return out


# ---------- the data's checks ----------

NAMES = {
    "episode": "Số tập",
    "title": "Tiêu đề",
    "hook": "Mở đầu",
    "items": "Món",
    "name": "Tên",
    "hint": "Gợi ý",
    "image": "Ảnh",
    "fans": "Quạt trên ảnh",
    "price": "Giá thật",
    "checked": "Ngày kiểm giá",
    "url": "Link",
    "choices": "Lựa chọn",
    "reveal": "Sau khi mở giá",
    "end": "Kết",
    "caption": "Phụ đề",
    "voice": "Lời đọc",
    "question": "Câu hỏi trên màn",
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


def _items(script: dict) -> list[dict]:
    found = script.get("items")
    return [x if isinstance(x, dict) else {} for x in found] if isinstance(found, list) else []


def _price(value: object) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else None


def _line(value: object) -> str:
    return " ".join(str(value or "").split())


def _read_seconds(line: str) -> float:
    return len(line.split()) / SYLLABLES_PER_SECOND


def _choices(item: dict) -> list[int]:
    """The three choices, or nothing when they are not three prices."""
    found = item.get("choices")
    prices = [p for p in (_price(c) for c in found) if p] if isinstance(found, list) else []
    return prices if len(prices) == len(LETTERS) and len(found) == len(LETTERS) else []


def answer_of(item: dict) -> int | None:
    """The place of the right choice: the one nearest the real price (config.js answerOf)."""
    price, choices = _price(item.get("price")), _choices(item)
    return min(range(len(choices)), key=lambda n: abs(choices[n] - price)) if price and choices else None


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length before the voice exists, as config.js counts it once the lines are read."""
    took = {key: _read_seconds(line) for key, line in voice_pairs(script)}

    def single(key: str) -> float:
        return max(BASE_SECONDS[key], LEAD + took.get(key, 0) + TAIL)

    items = [
        LEAD + sum(took.get(f"g{n}{part}", 0) for part in ("", "_choices", "_price", "_after")) + 3 * GAP + COUNT + TAIL
        for n in range(1, len(_items(script)) + 1)
    ]
    return [round(s, 2) for s in (single("hook"), *items, single("end"))]


def _day(value: object) -> date | None:
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        return None


def _quiz_checks(script: dict, errors: list[dict]) -> None:
    """Each price was just looked up, one choice only is right, and the right letter moves."""
    answers = []
    for n, item in enumerate(_items(script)):
        path, label = f"items[{n}]", f"Món {n + 1}"
        if item.get("checked"):
            day = _day(item["checked"])
            if day is None:
                errors.append(issue("checked_date", f"{label}: ngày kiểm giá viết dạng 2026-12-24", f"{path}.checked"))
            elif not 0 <= (today() - day).days <= PRICE_DAYS:
                message = f"{label}: giá kiểm ngày {day:%d/%m/%Y}, phải kiểm lại hôm nay hoặc hôm qua"
                errors.append(issue("price_old", message, f"{path}.checked"))
        if _line(item.get("url")) and not _line(item["url"]).startswith("https://"):
            errors.append(issue("item_url", f"{label}: link phải bắt đầu bằng https://", f"{path}.url"))
        price, choices, answer = _price(item.get("price")), _choices(item), answer_of(item)
        if price is None or answer is None:
            continue
        answers.append(answer)
        step = 1_000_000 if price >= BIG else 100_000
        if abs(choices[answer] - price) > step / 2:
            unit = "triệu" if price >= BIG else "trăm nghìn"
            message = f"{label}: phải có một lựa chọn là giá thật làm tròn tới {unit}"
            errors.append(issue("no_answer", message, f"{path}.choices"))
        ordered = sorted(choices)
        if min(b - a for a, b in zip(ordered, ordered[1:], strict=False)) < MIN_GAP * price:
            message = f"{label}: các lựa chọn phải cách nhau ít nhất 15% giá thật"
            errors.append(issue("choices_close", message, f"{path}.choices"))
    if len(answers) > 1 and len(set(answers)) == 1:
        message = f"Món nào cũng ra đáp án {LETTERS[answers[0]]}: đổi chỗ đáp án ở ít nhất một món"
        errors.append(issue("same_answer", message, "items[0].choices"))


def _gives_away(text: str, price: int) -> bool:
    """Whether a text says the price: its full digits, millions as "17,39" or "17tr39", or the words the app reads."""
    millions, rest = divmod(price, 1_000_000)
    tail = f"{rest:06d}".rstrip("0")
    shorts = [rf"{millions}\s*(?:[.,]|tr(?:iệu)?\s*){tail[:2]}"] if millions and tail else []
    if not millions:
        shorts = [rf"{price // 1000}\s*(?:k\b|nghìn|ngàn)"]
    elif not tail:
        shorts = [rf"{millions}\s*(?:tr\b|triệu)"]
    digits = re.sub(r"(?<=\d)[.,\s](?=\d{3})", "", text)
    if re.search(rf"(?<!\d){price}(?!\d)", digits):
        return True
    if any(re.search(rf"(?<!\d){s}", text, re.IGNORECASE) for s in shorts):
        return True
    return price_words(price).removeprefix("khoảng ") in text.lower()


def _leak_checks(script: dict, errors: list[dict]) -> None:
    """The series' rule guess_cards_hidden: no price is seen or heard before its own scene reveals it."""
    items = _items(script)
    early = [("title", _line(script.get("title"))), *_shown("hook", _dict(script, "hook"))]
    for n, item in enumerate(items):
        price = _price(item.get("price"))
        if price is None:
            continue
        own = [(p, t) for p, t in _shown(f"items[{n}]", item) if p != f"items[{n}].url"]
        before = [x for i, other in enumerate(items[:n]) for x in _shown(f"items[{i}].reveal", _dict(other, "reveal"))]
        for path, text in (*early, *own, *before):
            if _gives_away(text, price):
                errors.append(issue("price_leak", f"{_where(path)}: lộ giá món {n + 1} trước lúc mở giá", path))


def _shown(path: str, part: dict) -> list[tuple[str, str]]:
    found = [(f"{path}.{key}", _line(part.get(key))) for key in ("name", "hint", "question", "caption", "voice")]
    return [(where, text) for where, text in found if text]


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words."""
    found = [("title", _line(script.get("title"))), *_shown("hook", _dict(script, "hook"))]
    for n, item in enumerate(_items(script)):
        found += [*_shown(f"items[{n}]", item), *_shown(f"items[{n}].reveal", _dict(item, "reveal"))]
    found += _shown("end", _dict(script, "end"))
    return [(path, text) for path, text in found if text]


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save and every render, `warnings` are shown and do not."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _quiz_checks(script, errors)
    _leak_checks(script, errors)
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for path, text in _texts(script):
        if path.rsplit(".", 1)[-1] == "voice":
            if re.search(r"\d", text):
                errors.append(issue("spoken_digits", f"{_where(path)}: còn chữ số, phải viết thành chữ", path))
            if letters := re.findall(r"\b[A-Z]{2,}\b", text):
                message = f"{_where(path)}: “{letters[0]}” nên viết theo cách đọc"
                warnings.append(issue("spoken_letters", message, path))
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > LONG_SECONDS:
        found = issue(
            "too_long",
            f"Video ước tính {seconds:.0f} giây, nên dưới {LONG_SECONDS} giây: bớt món hoặc rút lời",
            "items",
        )
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def _choices_line(choices: list[int]) -> str:
    """ "A, mười hai triệu. Bê, mười bảy triệu. Hay xê, hai mươi hai triệu?" """
    spoken = [f"{letter}, {price_words(c)}" for letter, c in zip(SPOKEN_LETTERS, choices, strict=True)]
    return f"{spoken[0].capitalize()}. {spoken[1].capitalize()}. Hay {spoken[2]}?"


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(key, line) in the order they are read. `gN_choices` and `gN_price` are the app's own, from the numbers on the
    screen; render.mjs counts down in silence between them and rolls the price as `gN_price` starts."""
    pairs = [("hook", _line(_dict(script, "hook").get("voice")))]
    for n, item in enumerate(_items(script), start=1):
        price, choices, answer = _price(item.get("price")), _choices(item), answer_of(item)
        pairs.append((f"g{n}", _line(item.get("voice"))))
        pairs.append((f"g{n}_choices", _choices_line(choices) if choices else ""))
        told = f"Đáp án {SPOKEN_LETTERS[answer]}, {price_words(price)}." if price and answer is not None else ""
        pairs.append((f"g{n}_price", told))
        pairs.append((f"g{n}_after", _line(_dict(item, "reveal").get("voice"))))
    pairs.append(("end", _line(_dict(script, "end").get("voice"))))
    return [(key, line) for key, line in pairs if line]


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def item_count(script: dict) -> int:
    return len(voice_lines(script))


def title_of(script: dict) -> str:
    return _line(script.get("title"))


def caption_of(script: dict) -> str:
    """The title, the products and the question. No price and no answer: people read the caption before they guess."""
    rows = [f"🔥 {title_of(script)}"]
    rows += [f"{n}. {_line(item.get('name'))}" for n, item in enumerate(_items(script), start=1)]
    rows.append("Giá có thể thay đổi.")
    rows.append(f"{_line(_dict(script, 'end').get('caption'))} (có link tiếp thị)".strip())
    return "\n".join(rows)


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    for item in example["items"]:  # a member picks the photos and marks the fans
        item.pop("image", None)
        item.pop("fans", None)
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Đoán giá linh kiện" của nhóm "{topic.name}": video dọc 35–60 giây, trò đoán giá 2 đến 4 món,
nên là 3. Hình do code dựng sẵn; bạn chỉ điền dữ liệu, không viết code. Hôm nay là {today().isoformat()}.

Các món, giá, ngày kiểm giá và link: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

SỐ LIỆU: chỉ dùng món, giá, link, thông số có trong phần trên, không thêm, không đoán. "price" là giá thật bằng đồng. "checked" là ngày
kiểm giá đã ghi ở trên; không có thì bỏ trường này, không tự bịa ngày. Món nhiều phân loại thì "name" hoặc "hint" ghi đúng phân loại.

LỰA CHỌN ("choices"): đúng 3 số bằng đồng. Một số là giá thật làm tròn: món từ 5 triệu làm tròn tới triệu, món rẻ hơn làm tròn tới trăm
nghìn. Hai số còn lại nghe có lý, cách nhau và cách đáp án ít nhất 15% giá thật. Đáp án không được luôn ở cùng một chỗ.

KHÔNG LỘ GIÁ: "title", "hook", "name", "hint", "caption" và "voice" của món không được nói giá, kể cả giá gần đúng. "reveal" là câu bình
sau khi mở giá món đó, cũng không nhắc giá món sau.

CHỮ TRÊN MÀN: "name" và "end.question" viết hoa. "hint" là một thông số thật. "caption" là phụ đề, tối đa 60 ký tự.

LỜI ĐỌC ("voice"): xưng mình, gọi anh em. Câu ngắn, nói như đang kể cho bạn nghe. Mở đầu nói luật trong một câu. Mỗi món một câu dưới 12 từ.
Không đọc ba lựa chọn, đáp án và giá: app tự đọc. "reveal.voice" là một câu bình dưới 8 từ. Câu cuối hỏi đoán đúng mấy món. Số viết thành
chữ, tiếng Anh phiên âm (RTX = rờ tê ích, SSD = ét ét đê, main = men, card = cạc, AMD = a em đê, 16GB = mười sáu gờ).
CẤM: "rẻ nhất", "đỉnh cao", "vượt trội", "siêu phẩm", "không chỉ… mà còn".
Tuyệt đối không dùng các từ cấm: {banned}.
Không điền "image" và "fans": người làm video tự chọn ảnh.

Schema (giới hạn từng trường): {json.dumps(schema(), ensure_ascii=False)}

Tập mẫu (viết tập mới theo đúng cấu trúc này, đổi "episode" theo số tập; món và giá của tập mẫu không dùng lại):
{json.dumps(example, ensure_ascii=False)}"""


def generate(
    topic: KnowledgeTopic, idea: str, label: str, count_call: Callable[[], None], call: Callable[[str, str], str]
) -> dict:
    """One call, never looped. Data that fails the checks is still kept so a member fixes it on the page (it always
    lacks the photos)."""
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
    "doan_gia.html",
    "scene.js",
    "config.js",
    "cues.json",
    "schema.json",
    "package.json",
    "package-lock.json",
)
TOOL_FOLDERS = ("fonts", "sfx")


def tool_files() -> list[tuple[str, Path]]:
    """What a render machine needs of the tool folder, as (name in the bundle's tool/, file)."""
    tool = tool_dir()
    found = [(name, tool / name) for name in TOOL_FILES]
    for folder in TOOL_FOLDERS:
        found += [(p.relative_to(tool).as_posix(), p) for p in sorted((tool / folder).rglob("*")) if p.is_file()]
    return found


def remove_leftovers(name: str) -> None:
    """render.mjs keeps nothing in its folder when given --out and --out-dir; nothing to clean."""
