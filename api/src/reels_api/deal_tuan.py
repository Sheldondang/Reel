"""The "Deal tuần" template of "Video mẫu" (docs/decisions/2026-12-24-deal-tuan-template.md, brief
docs/briefs/deal-tuan.md).

Three to five products on offer this week, one after another under a string of lights, their cut-out photos straight on the
background; each price tag lands as its price is read; the last scene is the whole week's price list. Little else moves. Drawn by code: `tools/video-deal-tuan`
(DOM in headless Chrome, and render.mjs). The steps are huyen_thoai_3d's, which take the template's module as a parameter.

A price can only be shown when it was looked up today or yesterday, and it is read from the same number that is shown.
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

TEMPLATE_KEY = "deal-tuan"
TEMPLATE_NAME = "Deal tuần"
DESCRIPTION = (
    "3–5 món đang giảm giá trong tuần: ảnh sản phẩm không nền nổi thẳng trên video, tem giá hiện đúng lúc đọc giá, cuối cùng "
    "là bảng giá cả tuần. Giá phải kiểm trong 1 ngày. Dài 35–50 giây."
)
TAGS = ["PC", "2D", "Deal"]
BUILD_MODES = ["code"]  # no AI pictures: a product on sale has to be shown as it is

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
UPLOAD_VOICE = False  # one voice line per scene, two for a product, read by the Studio
COVER = ("hook", 3)  # template_kinds.cover_second: the series, the number of products and the last day
TIMEOUTS = {"stills": 180, "voice": 300, "draft": 900, "final": 1800}
EXAMPLE = "deal-tuan-01.json"

# The same numbers as tools/video-deal-tuan/config.js; a test keeps them equal.
BASE_SECONDS = {"hook": 3.4, "item": 5.0, "end": 5.4}
LEAD, GAP, TAIL = 0.35, 0.2, 0.45
SYLLABLES_PER_SECOND = 4.5  # as tier_list.py, for the length estimate before the voice exists
LONG_SECONDS, MAX_SECONDS = 55, 75  # 75: the group's longest video (channel_seconds)
PRICE_DAYS = 1  # the series asks for a price at most 24 hours old: looked up today or yesterday
VIETNAM = ZoneInfo("Asia/Ho_Chi_Minh")


def tool_dir() -> Path:
    """The folder with render.mjs: DEALTUAN_DIR, or tools/video-deal-tuan of the repository."""
    raw = config.read_env("DEALTUAN_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-deal-tuan"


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


# ---------- a price as it is read ----------

DIGITS = ("không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín")


def _group_words(n: int, full: bool) -> str:
    """0–999 in words; `full` says the hundreds even when there are none ("không trăm linh năm")."""
    hundreds, rest = divmod(n, 100)
    tens, units = divmod(rest, 10)
    words = [f"{DIGITS[hundreds]} trăm"] if hundreds or full else []
    if tens > 1:
        words.append(f"{DIGITS[tens]} mươi")
    elif tens == 1:
        words.append("mười")
    elif units and words:
        words.append("linh")
    if units:
        last = "mốt" if units == 1 and tens > 1 else "lăm" if units == 5 and tens else DIGITS[units]
        words.append(last)
    return " ".join(words)


def price_words(price: int) -> str:
    """A price as people say it: 1179000 → "một triệu một trăm bảy mươi chín nghìn". One that is not a whole number of
    thousands is rounded and said to be so ("khoảng …")."""
    thousands = max(1, (price + 500) // 1000)
    millions, rest = divmod(thousands, 1000)
    words = [f"{_group_words(millions, False)} triệu"] if millions else []
    if rest:
        words.append(f"{_group_words(rest, bool(millions))} nghìn")
    return ("" if price % 1000 == 0 else "khoảng ") + " ".join(words)


# ---------- the products' photos (items[].image) ----------

CANVAS = (1400, 1040)  # the page shows it 860 wide
FIT = (1240, 900)
_SAMPLE = re.compile(r"^data/[\w.-]+\.webp$")


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a cut-out photo of Kho tư liệu for this video, centred and sized for the page, and returns its reference."""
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
    "valid_until": "Hạn deal",
    "hook": "Mở đầu",
    "items": "Món",
    "end": "Kết",
    "kind": "Loại và hãng",
    "name": "Tên",
    "image": "Ảnh",
    "price": "Giá deal",
    "price_ref": "Giá tham khảo",
    "checked": "Ngày kiểm giá",
    "url": "Link",
    "chips": "Nhãn",
    "caption": "Phụ đề",
    "voice": "Lời đọc",
    "voice_price": "Lời đọc giá",
    "question": "Câu hỏi trên màn",
    "sources": "Nguồn",
    "what": "Lấy số liệu gì",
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


def _price_line(item: dict) -> str:
    """What is read as the price tag falls: the member's own line, or the shown price in words."""
    if own := _line(item.get("voice_price")):
        return own
    price = _price(item.get("price"))
    return f"Giá {price_words(price)}." if price else ""


def _read_seconds(line: str) -> float:
    return len(line.split()) / SYLLABLES_PER_SECOND


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length before the voice exists: its own, longer when reading its lines should take longer."""

    def single(key: str) -> float:
        return max(BASE_SECONDS[key], LEAD + _read_seconds(_line(_dict(script, key).get("voice"))) + TAIL)

    items = [
        max(
            BASE_SECONDS["item"],
            LEAD + _read_seconds(_line(item.get("voice"))) + GAP + _read_seconds(_price_line(item)) + TAIL,
        )
        for item in _items(script)
    ]
    return [round(s, 2) for s in (single("hook"), *items, single("end"))]


def _day(value: object) -> date | None:
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        return None


def _deal_checks(script: dict, errors: list[dict], warnings: list[dict]) -> None:
    """The offer still stands, and each price was just looked up."""
    if script.get("valid_until"):
        until = _day(script["valid_until"])
        if until is None:
            errors.append(issue("valid_until", "Hạn deal viết dạng 2026-12-27", "valid_until"))
        elif until < today():
            errors.append(issue("deal_expired", f"Deal đã hết hạn ngày {until:%d/%m/%Y}", "valid_until"))
    seen: dict[str, int] = {}
    for n, item in enumerate(_items(script)):
        path, label = f"items[{n}]", f"Món {n + 1}"
        if item.get("checked"):
            day = _day(item["checked"])
            if day is None:
                errors.append(issue("checked_date", f"{label}: ngày kiểm giá viết dạng 2026-12-24", f"{path}.checked"))
            elif not 0 <= (today() - day).days <= PRICE_DAYS:
                message = f"{label}: giá kiểm ngày {day:%d/%m/%Y}, phải kiểm lại hôm nay hoặc hôm qua"
                errors.append(issue("price_old", message, f"{path}.checked"))
        price, ref = _price(item.get("price")), _price(item.get("price_ref"))
        if price and ref and ref <= price:
            message = f"{label}: giá tham khảo phải cao hơn giá deal, không thì bỏ trống"
            errors.append(issue("price_ref", message, f"{path}.price_ref"))
        url = _line(item.get("url"))
        if url and not url.startswith("https://"):
            errors.append(issue("item_url", f"{label}: link phải bắt đầu bằng https://", f"{path}.url"))
        if url and url in seen:
            errors.append(issue("same_product", f"{label} trùng link với món {seen[url]}", f"{path}.url"))
        seen.setdefault(url, n + 1)
        if _line(item.get("voice_price")) and price:
            message = f"{label}: lời đọc giá tự viết, kiểm lại cho khớp giá trên màn"
            warnings.append(issue("own_price_line", message, f"{path}.voice_price"))


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words."""
    found = [("title", _line(script.get("title")))]
    for key in ("hook", "end"):
        found += [(f"{key}.{k}", _line(v)) for k, v in _dict(script, key).items()]
    for n, item in enumerate(_items(script)):
        found += [(f"items[{n}].{k}", _line(item.get(k))) for k in ("kind", "name", "caption", "voice", "voice_price")]
        chips = item.get("chips")
        found += [(f"items[{n}].chips[{i}]", _line(c)) for i, c in enumerate(chips if isinstance(chips, list) else [])]
    return [(path, text) for path, text in found if text]


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save and every render, `warnings` are shown and do not."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _deal_checks(script, errors, warnings)
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for path, text in _texts(script):
        if path.rsplit(".", 1)[-1].startswith("voice"):
            if re.search(r"\d", text):
                errors.append(issue("spoken_digits", f"{_where(path)}: còn chữ số, phải viết thành chữ", path))
            if letters := re.findall(r"\b[A-Z]{2,}\b", text):
                message = f"{_where(path)}: “{letters[0]}” nên viết theo cách đọc"
                warnings.append(issue("spoken_letters", message, path))
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > LONG_SECONDS:
        found = issue("too_long", f"Video ước tính {seconds:.0f} giây, nên 35–50 giây: bớt món hoặc rút lời", "items")
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(key, line) in the order they are read: hook, i1, i1_price, …, end. render.mjs drops a price tag as its price
    line starts, so the two never drift apart."""
    pairs = [("hook", _line(_dict(script, "hook").get("voice")))]
    for n, item in enumerate(_items(script), start=1):
        pairs += [(f"i{n}", _line(item.get("voice"))), (f"i{n}_price", _price_line(item))]
    pairs.append(("end", _line(_dict(script, "end").get("voice"))))
    return [(key, line) for key, line in pairs if line]


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def item_count(script: dict) -> int:
    return len(voice_lines(script))


def title_of(script: dict) -> str:
    return _line(script.get("title"))


def caption_of(script: dict) -> str:
    """As the series' caption_template: the last day, the prices, the reminder that they may change, the question."""
    until = _day(script.get("valid_until"))
    rows = [f"🔥 {title_of(script)}" + (f" | đến {until:%d/%m}" if until else "")]
    for item in _items(script):
        if price := _price(item.get("price")):
            shown = f"{price:,}".replace(",", ".")
            rows.append(f"• {_line(item.get('kind'))} {_line(item.get('name'))}: {shown}đ")
    rows.append("Giá sau ưu đãi có thể thay đổi.")
    rows.append(f"{_line(_dict(script, 'end').get('caption'))} (có link tiếp thị)".strip())
    return "\n".join(rows)


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    for item in example["items"]:  # a member picks the photos
        item.pop("image", None)
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Deal tuần" của nhóm "{topic.name}": video dọc 35–50 giây, giới thiệu 3 đến 5 món đang có
giá tốt trong tuần. Hình do code dựng sẵn; bạn chỉ điền dữ liệu, không viết code. Hôm nay là {today().isoformat()}.

Các món, giá, ngày kiểm giá, link và hạn deal: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

SỐ LIỆU: chỉ dùng món, giá, link, thông số có trong phần trên, không thêm, không đoán. "price" là giá deal bằng đồng. "price_ref" chỉ
điền khi phần trên có ghi giá tham khảo, và gọi là giá tham khảo, không gọi là giá gốc. "checked" là ngày kiểm giá đã ghi ở trên; không
có thì bỏ trường này, không tự bịa ngày. "valid_until" là ngày cuối của deal. Món nhiều phân loại thì "name" ghi đúng phân loại của giá.

CHỮ TRÊN MÀN: "kind" là loại và hãng, "name" là tên món, viết hoa. "chips" 1 đến 2 nhãn ngắn viết hoa: thông số đáng tiền nhất, hoặc
điều phải biết trước khi mua (chưa kèm quạt, cần card rời). "caption" là phụ đề, viết bình thường, tối đa 60 ký tự. "end.question" là
câu hỏi ngắn viết hoa.

LỜI ĐỌC ("voice"): xưng mình, gọi anh em. Câu ngắn, nói như đang kể cho bạn nghe. Mở đầu nói luôn số món và hạn deal. Mỗi món một câu 10
đến 20 từ: món gì, hợp với ai, và nói thật điều cần lưu ý nếu có. Không đọc giá trong "voice": app tự đọc đúng giá ngay sau câu đó, nên
cũng không điền "voice_price". Câu cuối nhắc link ở bình luận rồi hỏi tuần sau muốn săn món gì. Số viết thành chữ, tiếng Anh phiên âm
(RTX = rờ tê ích, SSD = ét ét đê, DDR4 = đê đê rờ bốn, main = men, card = cạc, deal = điu, case = kết, MSI = em ét i).
CẤM: "rẻ nhất", nói giảm bao nhiêu phần trăm khi không có giá tham khảo, "đỉnh cao", "vượt trội", "siêu phẩm", "không chỉ… mà còn".
Tuyệt đối không dùng các từ cấm: {banned}.
Không điền "image": người làm video tự chọn ảnh.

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
    "deal_tuan.html",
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
