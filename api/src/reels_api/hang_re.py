"""The "Hàng rẻ có dùng được không" template of "Video mẫu" (docs/decisions/2026-12-24-hang-re-template.md, brief
docs/briefs/hang-re.md).

One cheap product standing on an inspection bench: three or four points are checked one after another, each getting its ✓ or
✕ as the verdict is read, then one big stamp says whether it is worth buying. Little moves. Drawn by code:
`tools/video-hang-re` (DOM in headless Chrome, and render.mjs). The steps are huyen_thoai_3d's, which take the template's
module as a parameter.

The price and every verdict are read by the app from the same fields that are shown, so voice and picture cannot differ.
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
from .deal_tuan import PRICE_DAYS, price_words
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

TEMPLATE_KEY = "hang-re"
TEMPLATE_NAME = "Hàng rẻ có dùng được không"
DESCRIPTION = (
    "Một món giá rẻ đặt lên bàn kiểm: 3–4 mục kiểm có nguồn, dấu ✓ hoặc ✕ hiện đúng lúc đọc, cuối cùng đóng dấu ĐÁNG MUA, "
    "TẠM ĐƯỢC hoặc BỎ QUA. Ảnh sản phẩm không nền. Dài 35–55 giây."
)
TAGS = ["PC", "2D", "Hàng rẻ"]
BUILD_MODES = ["code"]  # no AI pictures: a product being judged has to be shown as it is

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
UPLOAD_VOICE = False  # two voice lines per scene, one of them written by the app
COVER = ("hook", 10)  # template_kinds.cover_second: as late as it may be, so that the price is on the bench
TIMEOUTS = {"stills": 180, "voice": 300, "draft": 900, "final": 1800}
EXAMPLE = "hang-re-01.json"

# The same numbers as tools/video-hang-re/config.js; a test keeps them equal.
BASE_SECONDS = {"hook": 4.4, "check": 5.4, "final": 6.0, "end": 3.6}
LEAD, GAP, TAIL = 0.3, 0.2, 0.4
SYLLABLES_PER_SECOND = 4.5  # as tier_list.py, for the length estimate before the voice exists
LONG_SECONDS, MAX_SECONDS = 60, 75  # the series asks for 35–55 s; 75: the group's longest video (channel_seconds)
VIETNAM = ZoneInfo("Asia/Ho_Chi_Minh")

MARK_LINES = {"pass": "Đạt.", "fail": "Không đạt."}
FINAL_LINES = {
    "ĐÁNG MUA": "Kết luận, đáng mua.",
    "TẠM ĐƯỢC": "Kết luận, tạm được.",
    "BỎ QUA": "Kết luận, bỏ qua.",
}
SKIP = "BỎ QUA"
TRIED = "tự thử"  # the source of a point the team tried itself; any other source is a link
_CLAIMS_TRIED = re.compile(r"(dùng|test|chạy|lắp) thử|đã thử|tự thử|mình thử", re.IGNORECASE)


def tool_dir() -> Path:
    """The folder with render.mjs: HANGRE_DIR, or tools/video-hang-re of the repository."""
    raw = config.read_env("HANGRE_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-hang-re"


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


# ---------- the product's photos (product.image, checks[].image) ----------

CANVAS = (1400, 1000)  # the page shows it 860 wide, its lower edge on the bench
FIT = (1300, 980)
_SAMPLE = re.compile(r"^data/[\w.-]+\.webp$")


def on_bench(picture: Image.Image) -> Image.Image:
    """The cut-out product at the page's size, standing on the lower edge of the canvas."""
    centred = normalized(picture, CANVAS, FIT)
    left, top, right, bottom = centred.getchannel("A").getbbox()
    out = Image.new("RGBA", CANVAS)
    out.paste(centred.crop((left, top, right, bottom)), (left, CANVAS[1] - (bottom - top)))
    return out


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
    parts = [("product", "product", out["product"])]
    parts += [(f"checks[{n}]", f"check{n + 1}", c) for n, c in enumerate(out["checks"]) if c.get("image")]
    for path, name, part in parts:
        source = image_file(storage, tv, part["image"])
        if source is None:
            raise MatCatError(f"{_where(f'{path}.image')}: ảnh đã bị xoá, hãy chọn lại ảnh")
        part["image"] = put(source, f"{name}{source.suffix}")
    return out


# ---------- the data's checks ----------

NAMES = {
    "episode": "Số tập",
    "title": "Tiêu đề",
    "product": "Món",
    "kind": "Loại và hãng",
    "name": "Tên",
    "image": "Ảnh",
    "price": "Giá",
    "fan": "Quạt trên ảnh",
    "x": "Tâm ngang",
    "y": "Tâm dọc",
    "w": "Bề ngang",
    "h": "Bề cao",
    "tilt": "Độ nghiêng",
    "hub_x": "Trục ngang",
    "hub_y": "Trục dọc",
    "checked": "Ngày kiểm giá",
    "url": "Link",
    "hook": "Mở đầu",
    "checks": "Mục kiểm",
    "label": "Tên mục",
    "verdict": "Kết quả",
    "detail": "Chi tiết",
    "source": "Nguồn",
    "no_fail_reason": "Vì sao không có điểm trừ",
    "final": "Kết luận",
    "who_for": "Hợp với",
    "not_for": "Không hợp với",
    "replacement": "Món thay thế",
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


def _checks(script: dict) -> list[dict]:
    found = script.get("checks")
    return [x if isinstance(x, dict) else {} for x in found] if isinstance(found, list) else []


def _price(value: object) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else None


def _line(value: object) -> str:
    return " ".join(str(value or "").split())


def _read_seconds(line: str) -> float:
    return len(line.split()) / SYLLABLES_PER_SECOND


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length before the voice exists: its own, longer when reading its lines should take longer."""
    lines = dict(voice_pairs(script))

    def scene(base: str, *keys: str) -> float:
        spoken = [_read_seconds(lines.get(key, "")) for key in keys]
        return round(max(BASE_SECONDS[base], LEAD + sum(spoken) + GAP * (len(keys) - 1) + TAIL), 2)

    checks = [scene("check", f"c{n}", f"c{n}_mark") for n in range(1, len(_checks(script)) + 1)]
    return [scene("hook", "hook", "hook_price"), *checks, scene("final", "final_mark", "final"), scene("end", "end")]


def _day(value: object) -> date | None:
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        return None


def _is_link(value: object) -> bool:
    return _line(value).startswith("https://")


def _product_checks(script: dict, errors: list[dict]) -> None:
    """The price was just looked up, and the links can be opened."""
    product = _dict(script, "product")
    if product.get("checked"):
        day = _day(product["checked"])
        if day is None:
            errors.append(issue("checked_date", "Ngày kiểm giá viết dạng 2026-12-24", "product.checked"))
        elif not 0 <= (today() - day).days <= PRICE_DAYS:
            message = f"Giá kiểm ngày {day:%d/%m/%Y}, phải kiểm lại hôm nay hoặc hôm qua"
            errors.append(issue("price_old", message, "product.checked"))
    for path, part in (("product.url", product), ("replacement.url", _dict(script, "replacement"))):
        if _line(part.get("url")) and not _is_link(part["url"]):
            errors.append(issue("item_url", f"{_where(path)}: link phải bắt đầu bằng https://", path))


def _verdict_checks(script: dict, errors: list[dict], warnings: list[dict]) -> None:
    """The series' own rules (has_fail_or_reason, skip_not_main), a source for each point, and no claim of having tried
    the product when nobody did."""
    points = _checks(script)
    fails = sum(c.get("verdict") == "fail" for c in points)
    verdict = _dict(script, "final").get("verdict")
    if points and not fails and not _line(script.get("no_fail_reason")):
        message = "Chưa có mục nào không đạt: thêm một điểm trừ thật, hoặc ghi vì sao không có"
        errors.append(issue("no_fail", message, "no_fail_reason"))
    for n, point in enumerate(points):
        source = _line(point.get("source"))
        if source and source.lower() != TRIED and not _is_link(source):
            message = f"Mục kiểm {n + 1}: nguồn phải là link https:// hoặc ghi “{TRIED}”"
            errors.append(issue("check_source", message, f"checks[{n}].source"))
    if not any(_line(p.get("source")).lower() == TRIED for p in points):
        for path, text in _texts(script):
            if _CLAIMS_TRIED.search(text):
                message = f"{_where(path)}: nói đã thử mà không mục nào có nguồn “{TRIED}”"
                errors.append(issue("not_tried", message, path))
    if verdict == SKIP and not _line(_dict(script, "replacement").get("name")):
        message = "Kết luận BỎ QUA: caption không gắn link món này, nên ghi thêm món thay thế"
        warnings.append(issue("no_replacement", message, "replacement"))
    if points and (verdict == "ĐÁNG MUA" and fails * 2 >= len(points) or verdict == SKIP and not fails):
        message = f"Kết luận {verdict} không khớp với {fails}/{len(points)} mục không đạt, xem lại"
        warnings.append(issue("verdict_mismatch", message, "final.verdict"))


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words."""
    shown = ("kind", "name", "label", "detail", "who_for", "not_for", "question", "caption", "voice")
    parts = [(key, _dict(script, key)) for key in ("product", "hook", "final", "replacement", "end")]
    parts += [(f"checks[{n}]", point) for n, point in enumerate(_checks(script))]
    found = [("title", _line(script.get("title")))]
    found += [(f"{path}.{key}", _line(part.get(key))) for path, part in parts for key in shown]
    return [(path, text) for path, text in found if text]


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save and every render, `warnings` are shown and do not."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _product_checks(script, errors)
    _verdict_checks(script, errors, warnings)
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
        found = issue("too_long", f"Video ước tính {seconds:.0f} giây, nên 35–55 giây: rút bớt lời", "checks")
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(key, line) in the order they are read. `hook_price`, `cN_mark` and `final_mark` are the app's own lines, from the
    price and verdicts on the screen; render.mjs shows each of those exactly as its line starts."""
    price = _price(_dict(script, "product").get("price"))
    verdict = _dict(script, "final").get("verdict")
    pairs = [("hook", _line(_dict(script, "hook").get("voice")))]
    pairs.append(("hook_price", f"Giá {price_words(price)}." if price else ""))
    for n, point in enumerate(_checks(script), start=1):
        mark = point.get("verdict")
        pairs += [(f"c{n}", _line(point.get("voice"))), (f"c{n}_mark", MARK_LINES.get(str(mark), ""))]
    pairs.append(("final_mark", FINAL_LINES.get(str(verdict), "")))
    pairs += [(key, _line(_dict(script, key).get("voice"))) for key in ("final", "end")]
    return [(key, line) for key, line in pairs if line]


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def item_count(script: dict) -> int:
    return len(voice_lines(script))


def title_of(script: dict) -> str:
    return _line(script.get("title"))


def caption_of(script: dict) -> str:
    """The title, each point with its mark, the verdict and the question. A product to skip is never offered with a link:
    only its replacement is (the series' rule skip_not_main)."""
    final, product = _dict(script, "final"), _dict(script, "product")
    price = _price(product.get("price"))
    shown = f": {price:,}đ".replace(",", ".") if price else ""
    rows = [f"🔥 {title_of(script)}", f"{_line(product.get('kind'))} {_line(product.get('name'))}{shown}".strip()]
    rows += [f"{'✅' if c.get('verdict') == 'pass' else '❌'} {_line(c.get('detail'))}" for c in _checks(script)]
    rows.append(f"Kết luận: {_line(final.get('verdict'))}. Hợp: {_line(final.get('who_for'))}.")
    replacement = _line(_dict(script, "replacement").get("name"))
    skipped = final.get("verdict") == SKIP
    if skipped and replacement:
        rows.append(f"Thay bằng: {replacement}")
    rows.append("Giá có thể thay đổi.")
    has_link = not skipped or bool(replacement)
    rows.append(f"{_line(_dict(script, 'end').get('caption'))}{' (có link tiếp thị)' if has_link else ''}".strip())
    return "\n".join(rows)


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    for part in (example["product"], *example["checks"]):  # a member picks the photos
        part.pop("image", None)
        part.pop("fan", None)
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Hàng rẻ có dùng được không" của nhóm "{topic.name}": video dọc 35–55 giây, kiểm một món giá
rẻ xem có đáng mua không. Hình do code dựng sẵn; bạn chỉ điền dữ liệu, không viết code. Hôm nay là {today().isoformat()}.

Món, giá, ngày kiểm giá, link và thông số kèm nguồn: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

SỐ LIỆU: chỉ dùng giá, link, thông số có trong phần trên, không thêm, không đoán. "price" bằng đồng. "checked" là ngày kiểm giá đã ghi
ở trên; không có thì bỏ trường này, không tự bịa ngày.

MỤC KIỂM ("checks"): 3 đến 4 mục, chọn điều người mua hay lo nhất. "verdict" là pass hoặc fail. "source" là link lấy số liệu, hoặc "{TRIED}"
khi phần trên ghi rõ là đã tự thử; không có nguồn thì bỏ mục đó. Phải có ít nhất một mục fail là điểm yếu thật. Thật sự không có thì để
tất cả pass và ghi "no_fail_reason". Không nói đã dùng thử nếu không mục nào tự thử.

KẾT LUẬN ("final"): "verdict" là ĐÁNG MUA, TẠM ĐƯỢC hoặc BỎ QUA, khớp với các mục kiểm. "who_for" hợp với ai, "not_for" ai không nên mua.
BỎ QUA thì điền "replacement" nếu phần trên có món thay thế.

CHỮ TRÊN MÀN: "kind" là loại và hãng, "name" là tên món, "label" là tên mục, "end.question" là câu hỏi ngắn: viết hoa. "detail", "who_for",
"not_for" viết thường. "caption" là phụ đề, tối đa 60 ký tự.

LỜI ĐỌC ("voice"): xưng mình, gọi anh em. Câu ngắn, nói như đang kể cho bạn nghe. Mở đầu nói món gì, hỏi có dùng được không. Mỗi mục kiểm 1
đến 2 câu, giải thích thuật ngữ trong nửa câu, nói thẳng điểm yếu. Không đọc giá, không nói "đạt", "không đạt" hay chữ của dấu kết luận:
app tự đọc các câu đó theo dữ liệu. Câu cuối hỏi anh em từng mua món nào rẻ mà xịn. Số viết thành chữ, tiếng Anh phiên âm (CPU = xê pê u,
RTX = rờ tê ích, SSD = ét ét đê, main = men, card = cạc, Intel = In teo, AMD = A em đê, game = ghêm).
CẤM: "rẻ nhất", "đỉnh cao", "vượt trội", "siêu phẩm", "không chỉ… mà còn".
Tuyệt đối không dùng các từ cấm: {banned}.
Không điền "image" và "fan": người làm video tự chọn ảnh.

Schema (giới hạn từng trường): {json.dumps(schema(), ensure_ascii=False)}

Tập mẫu (viết tập mới theo đúng cấu trúc này, đổi "episode" theo số tập; món và số liệu của tập mẫu không dùng lại):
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
    "hang_re.html",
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
