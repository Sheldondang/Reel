"""The "Review 3D" template of "Video mẫu" (docs/decisions/2026-12-24-review-3d-template.md, brief docs/briefs/review-3d.md).

One product, seen through many of the maker's own photos that fly in, tilt and leave: what is good, what is not, who
should buy it. Nothing in it belongs to one kind of product: a scene is a title, its photos, one panel of figures and a
line to read. Drawn by code: `tools/video-review-3d` (scene.js with three.js in headless Chrome, and render.mjs). The
steps are huyen_thoai_3d's, which take the template's module as a parameter; the two QC rounds are template_qc's.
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

from . import config, huyen_thoai_3d, template_qc
from .claude import ClaudeError, ScriptOutputError, json_object
from .huyen_thoai_3d import STORED, ImageError, issue, set_music  # the parts that do not depend on the template
from .models import Job, KnowledgeTopic, MediaItem, TemplateVideoJob
from .script_rules import DEFAULT_BANNED_WORDS, banned_hits
from .storage import DirectoryStorage

__all__ = ["ImageError", "attach", "image_file", "keep_image", "set_music"]

TEMPLATE_KEY = "review-3d"
TEMPLATE_NAME = "Review 3D"
DESCRIPTION = (
    "Review một sản phẩm bằng nhiều ảnh thật của hãng bay vào, nghiêng và đổi góc trong studio tối: điểm hay, điểm chưa "
    "ổn, ai nên mua. Dùng cho mọi loại hàng. Dài 45–80 giây."
)
TAGS = ["PC", "3D", "Review"]
BUILD_MODES = ["code"]

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
OWN_MUSIC = True  # a quiet bed of its own; a track of Thư viện nhạc replaces it
UPLOAD_VOICE = False  # one voice line per scene, read by the Studio
COVER = ("hook", 1.6)  # template_kinds.cover_second: the product and its name
# Without a graphics card a 70 s episode (2,100 frames) takes about 12 minutes on 2 cores (two Chromes draw in parallel).
TIMEOUTS = {"stills": 300, "voice": 300, "draft": 1800, "final": 3600}
EXAMPLE = "aula-f75.json"
QC_SECONDS = (30, 90)  # template_qc.measure; 90 s is the limit of Chờ duyệt and of Facebook Reels
QC_ROUNDS = (
    (
        "Kịch bản và ảnh tĩnh",
        (
            "Lời đọc gần gũi, nghe một lần là hiểu, không khen quá",
            "Mở link nguồn ra thấy đúng từng thông số và từng lời chê",
            "Ảnh đúng mẫu, đúng phiên bản, ảnh nào khớp ý đang nói",
            "Màu và phiên bản trên bức tường ảnh là loại shop đang bán",
        ),
    ),
    (
        "Hình và tiếng của bản cuối",
        (
            "2 giây đầu giữ được mình lại",
            "Ảnh và bảng số hiện đúng lúc lời đọc nhắc tới",
            "Nghe bằng loa điện thoại: giọng rõ hơn nhạc, phát âm đúng",
            "Tắt tiếng vẫn hiểu nội dung",
        ),
    ),
)

# The same numbers as tools/video-review-3d/config.js; a test keeps them equal.
BASE_SECONDS = {"hook": 4, "part": 4, "end": 6}
LEAD, HOOK_LEAD, TAIL, END_TAIL = 0.3, 0.5, 0.25, 1.2
SYLLABLES_PER_SECOND = 4.5
LONG_SECONDS, MAX_SECONDS = 80, 90
FEW_PHOTOS = 8  # different photos; below it the same picture keeps coming back
PRICE_DAYS = 2  # a price older than this must be looked up again
PRICE = "giá"
VIETNAM = ZoneInfo("Asia/Ho_Chi_Minh")
MARKS = re.compile(r"[|/]")  # "|" moves to the next picture and caption, "/" to the next caption only


def tool_dir() -> Path:
    """The folder with render.mjs: REVIEW3D_DIR, or tools/video-review-3d of the repository."""
    raw = config.read_env("REVIEW3D_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-review-3d"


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


# ---------- the data's parts ----------


def _dict(value: object, key: str) -> dict:
    found = value.get(key) if isinstance(value, dict) else None
    return found if isinstance(found, dict) else {}


def _dicts(value: object, key: str) -> list[dict]:
    found = value.get(key) if isinstance(value, dict) else None
    return [x for x in found if isinstance(x, dict)] if isinstance(found, list) else []


def _scenes(script: dict) -> list[tuple[str, str, str, dict]]:
    """(scene key, kind of scene, path, its data) in order: hook, p1..pn, end."""
    parts = [(f"p{n}", "part", f"parts[{n - 1}]", part) for n, part in enumerate(_dicts(script, "parts"), start=1)]
    return [("hook", "hook", "hook", _dict(script, "hook")), *parts, ("end", "end", "end", _dict(script, "end"))]


def _shots(script: dict) -> list[tuple[str, dict]]:
    """Every photo's place in the data, as (path, the object with `photo`)."""
    found = [
        (f"{path}.shots[{n}]", shot)
        for _, _, path, scene in _scenes(script)
        for n, shot in enumerate(_dicts(scene, "shots"))
    ]
    return found + [(f"colors[{n}]", shot) for n, shot in enumerate(_dicts(script, "colors"))]


# ---------- photos ----------

LONGEST = 1800  # the page draws no photo larger than this
_SAMPLE = re.compile(r"^data/[\w.-]+\.webp$")


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a photo of Kho tư liệu for this video and returns its reference. A photo without a background keeps it
    (the page lets the product stand alone); any other becomes a card with round corners."""
    item = db.get(MediaItem, media_id)
    if item is None or item.kind != "photo" or not storage.exists(item.storage_key):
        raise ImageError("Không thấy ảnh này trong Kho tư liệu", 404)
    try:
        with Image.open(storage.path(item.storage_key)) as opened:
            picture = ImageOps.exif_transpose(opened).convert("RGBA")
    except (OSError, Image.DecompressionBombError):
        raise ImageError("Không đọc được ảnh này") from None
    if picture.getchannel("A").getextrema()[0] > 250:
        picture = picture.convert("RGB")
    picture.thumbnail((LONGEST, LONGEST), Image.Resampling.LANCZOS)
    out = io.BytesIO()
    picture.save(out, "WEBP", quality=90)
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
    `images/<name>` (beside the data file) for a render machine's bundle. A photo used twice is one file."""
    from .mat_cat import MatCatError

    out = json.loads(json.dumps(script))
    out.pop("brand_logo", None)
    kept: dict[str, str] = {}

    def put(source: Path, name: str) -> str:
        target = folder / "images" / name
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source.read_bytes())
        return f"images/{name}" if relative else str(target.resolve())

    if logo is not None:
        out["brand_logo"] = put(logo, "brand_logo.png")
    for path, shot in _shots(out):
        ref = str(shot.get("photo") or "")
        if ref not in kept:
            source = image_file(storage, tv, ref)
            if source is None:
                raise MatCatError(f"{_where(path)}: ảnh đã bị xoá, hãy chọn lại ảnh")
            kept[ref] = put(source, f"photo_{len(kept)}{source.suffix}")
        shot["photo"] = kept[ref]
    return out


# ---------- QC round 1: the data's checks ----------

NAMES = {
    "episode": "Số tập",
    "title": "Tiêu đề",
    "product": "Sản phẩm",
    "name": "Tên ngắn",
    "ask": "Câu hỏi",
    "hook": "Mở đầu",
    "big": "Chữ lớn",
    "colors": "Màu và phiên bản",
    "parts": "Ý",
    "end": "Kết luận",
    "tone": "Khen hay chê",
    "label": "Nhãn",
    "voice": "Lời đọc",
    "caption": "Phụ đề",
    "shots": "Ảnh",
    "photo": "Ảnh",
    "thick": "Dựng khối 3D",
    "at": "Hiện ở câu số",
    "points": "Điểm chỉ trên ảnh",
    "panel": "Bảng số",
    "items": "Dòng",
    "value": "Số liệu",
    "unit": "Đơn vị",
    "yes": "Nên xem nếu",
    "no": "Tìm món khác nếu",
    "source": "Dòng nguồn",
    "sources": "Nguồn",
    "what": "Lấy số liệu gì",
    "url": "Link",
    "checked": "Ngày kiểm",
}


def _where(path: str) -> str:
    words: list[str] = []
    for word, index in re.findall(r"([A-Za-z_0-9]+)|\[(\d+)\]", path):
        if word:
            words.append(NAMES.get(word, word))
        elif words:
            words[-1] += f" {int(index) + 1}"
    return f"{' › '.join(words)} ({path})"


def _syllables(text: str) -> float:
    words = [w for w in text.split() if re.search(r"\w", w)]
    return len(words) + 0.4 * len(re.findall(r"[,.!?;:…]", text))


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length before the voice exists, as config.js `timing`."""
    out = []
    for _, kind, _, scene in _scenes(script):
        read = _syllables(MARKS.sub(" ", str(scene.get("voice") or ""))) / SYLLABLES_PER_SECOND
        lead, tail = HOOK_LEAD if kind == "hook" else LEAD, END_TAIL if kind == "end" else TAIL
        out.append(round(max(BASE_SECONDS[kind], lead + read + tail), 2))
    return out


def _signs(text: object) -> str:
    return "".join(MARKS.findall(str(text or "")))


def _voice_checks(script: dict, errors: list[dict], warnings: list[dict]) -> None:
    for _, _, path, scene in _scenes(script):
        line = str(scene.get("voice") or "")
        if re.search(r"\d", line):
            message = f"{_where(f'{path}.voice')}: còn chữ số, phải viết thành chữ"
            errors.append(issue("spoken_digits", message, f"{path}.voice"))
        if found := re.findall(r"\b[A-Z]{2,}\b", line):
            message = f"{_where(f'{path}.voice')}: “{found[0]}” nên viết theo cách đọc"
            warnings.append(issue("spoken_letters", message, f"{path}.voice"))
        if line and _signs(line) != _signs(scene.get("caption")):
            message = f"{_where(f'{path}.caption')}: phụ đề phải chia bằng dấu | và / giống hệt lời đọc"
            errors.append(issue("caption_marks", message, f"{path}.caption"))
        phrases = _signs(line).count("|") + 1
        places = [(f"{path}.shots[{n}].at", shot) for n, shot in enumerate(_dicts(scene, "shots"))]
        places += [(f"{path}.panel.items[{n}].at", x) for n, x in enumerate(_dicts(_dict(scene, "panel"), "items"))]
        for where, item in places:
            if isinstance(item.get("at"), int) and item["at"] > phrases:
                message = f"{_where(where)}: lời đọc chỉ có {phrases} câu (chia bằng dấu |)"
                errors.append(issue("no_phrase", message, where))


def _panel_checks(script: dict, errors: list[dict]) -> None:
    for _, _, path, scene in _scenes(script):
        panel = _dict(scene, "panel")
        kind, items = panel.get("kind"), _dicts(panel, "items")
        most = {"numbers": 3, "big": 1, "rows": 4, "bars": 3}.get(kind, 6)
        if len(items) > most:
            message = f"{_where(f'{path}.panel.items')}: kiểu bảng này tối đa {most} dòng"
            errors.append(issue("panel_full", message, f"{path}.panel.items"))
        for n, item in enumerate(items):
            value, where = item.get("value"), f"{path}.panel.items[{n}].value"
            if kind != "steps" and value in (None, ""):
                errors.append(issue("missing", f"{_where(where)}: chưa điền", where))
            elif kind == "bars" and (isinstance(value, bool) or not isinstance(value, int | float) or value <= 0):
                errors.append(issue("bar_number", f"{_where(where)}: thanh cần một số lớn hơn 0", where))


def _is_price(text: object) -> bool:
    return str(text or "").strip().lower().startswith(PRICE)


def _source_checks(script: dict, errors: list[dict]) -> None:
    sources = _dicts(script, "sources")
    shown = [str(x.get("label") or "") for _, _, _, s in _scenes(script) for x in _dicts(_dict(s, "panel"), "items")]
    if any(_is_price(label) for label in shown) and not any(_is_price(s.get("what")) for s in sources):
        message = "Có dòng Giá mà chưa có nguồn giá: thêm nguồn tên bắt đầu bằng “Giá”"
        errors.append(issue("price_source", message, "sources"))
    for n, source in enumerate(sources):
        what, url, checked = (str(source.get(k) or "").strip() for k in ("what", "url", "checked"))
        if url and not url.startswith("https://"):
            errors.append(issue("source_url", f"Nguồn {n + 1}: link phải bắt đầu bằng https://", f"sources[{n}].url"))
        day, where = None, f"sources[{n}].checked"
        if checked:
            try:
                day = date.fromisoformat(checked)
            except ValueError:
                errors.append(issue("checked_date", f"Nguồn {n + 1}: ngày kiểm viết dạng 2026-12-24", where))
                continue
        if not _is_price(what):
            continue
        if day is None:
            errors.append(issue("price_unchecked", f"{what}: chưa ghi ngày kiểm giá", where))
        elif not 0 <= (today() - day).days <= PRICE_DAYS:
            message = f"{what}: kiểm ngày {day:%d/%m/%Y}, phải kiểm lại trong vòng {PRICE_DAYS} ngày"
            errors.append(issue("price_old", message, where))


def _content_checks(script: dict, warnings: list[dict]) -> None:
    parts = _dicts(script, "parts")
    if parts and not any(part.get("tone") == "bad" for part in parts):
        warnings.append(issue("only_praise", "Chưa có ý chê nào: review chỉ khen thì người xem khó tin", "parts"))
    for n, part in enumerate(parts):
        if not str(part.get("source") or "").strip():
            warnings.append(issue("no_source", f"Ý {n + 1} chưa ghi dòng nguồn", f"parts[{n}].source"))
    photos = {str(shot.get("photo")) for _, shot in _shots(script) if shot.get("photo")}
    if 0 < len(photos) < FEW_PHOTOS:
        message = f"Mới có {len(photos)} ảnh khác nhau, nên có 10–16 ảnh để hình không lặp lại"
        warnings.append(issue("few_photos", message, "parts"))


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words."""
    found: list[tuple[str, str]] = []

    def walk(node: object, path: str) -> None:
        if isinstance(node, str):
            found.append((path, MARKS.sub(" ", node)))
        elif isinstance(node, dict):
            for key, value in node.items():
                if key != "photo":
                    walk(value, f"{path}.{key}" if path else key)
        elif isinstance(node, list):
            for n, value in enumerate(node):
                walk(value, f"{path}[{n}]")

    walk({key: script.get(key) for key in ("title", "product", "hook", "parts", "end")}, "")
    return found


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """QC round 1's machine part. `errors` stop a save and every render, `warnings` are shown and do not."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _voice_checks(script, errors, warnings)
    _panel_checks(script, errors)
    _source_checks(script, errors)
    _content_checks(script, warnings)
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for path, text in _texts(script):
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > LONG_SECONDS:
        message = f"Video ước tính {seconds:.0f} giây, tối đa {MAX_SECONDS} giây: bớt ý hoặc rút lời"
        (errors if seconds > MAX_SECONDS else warnings).append(issue("too_long", message, "parts"))
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(scene key, line) of each scene: what the voice step reads, without the marks for the pictures."""
    pairs = [
        (key, " ".join(MARKS.sub(" ", str(scene.get("voice") or "")).split())) for key, _, _, scene in _scenes(script)
    ]
    return [(key, line) for key, line in pairs if line]


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def item_count(script: dict) -> int:
    return len(voice_lines(script))


def title_of(script: dict) -> str:
    return str(script.get("title") or "").strip()


def caption_of(script: dict) -> str:
    end, parts = _dict(script, "end"), _dicts(script, "parts")
    rows = [title_of(script), ""]
    rows += [f"{'⚠️' if p.get('tone') == 'bad' else '✅'} {p.get('label', '')}: {p.get('title', '')}" for p in parts]
    for head, key in (("Nên xem nếu", "yes"), ("Tìm món khác nếu", "no")):
        items = [str(x) for x in end.get(key) or [] if x] if isinstance(end.get(key), list) else []
        if items:
            rows.append(f"{head}: {', '.join(items)}")
    return "\n".join([*rows, "", f"{str(end.get('ask') or '').strip()} Bình luận cho mình biết nhé 👇".strip()])


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    example.pop("colors", None)  # a member picks the photos
    for _, _, _, scene in _scenes(example):
        scene["shots"] = []
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Review 3D" của nhóm "{topic.name}": video dọc 45–80 giây review MỘT sản phẩm, hình là ảnh thật
của hãng do code dựng sẵn. Bạn chỉ điền dữ liệu, không viết code. Người xem đang phân vân có nên mua món này không.

Sản phẩm và NGUỒN (thông số, bài đánh giá, kèm link): {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

SỐ LIỆU: chỉ dùng điều có trong phần NGUỒN ở trên, không thêm, không đoán. Lời khen hay chê lấy từ bài đánh giá thì nói rõ là trang nào.
Đừng giả vờ đã cầm hay đã dùng: người đọc chưa cầm sản phẩm, chỉ gom thông số hãng và bài đánh giá. "source" mỗi ý ghi tên nguồn ngắn.
"sources" ghi từng nguồn: "what" (lấy gì; nguồn giá phải bắt đầu bằng chữ "Giá"), "url" https, "checked" ngày kiểm dạng 2026-12-24 nếu
phần NGUỒN có ghi, không có thì bỏ trường này, không tự bịa ngày.

MẠCH: "hook" nêu món gì và vì sao đáng xem → 3 đến 5 "parts", mỗi ý một điều người mua thật sự hỏi → "end" nói ai nên mua, ai nên tìm món
khác. Phải có ít nhất một ý chê ("tone": "bad"), đặt cuối. Chọn ý theo loại hàng: bàn phím (cảm giác gõ, tiếng, kết nối), chuột (cầm nắm,
cảm biến, pin), card (FPS từng game kèm độ phân giải, kích thước, nguồn), màn hình (tấm nền, tần số quét, cổng), tai nghe, ghế, vỏ máy…

LỜI ĐỌC "voice": xưng mình, gọi anh em, nói như kể cho bạn nghe, câu nào cũng đủ ý, không cộc lốc, không đọc như bảng thông số. Mỗi cảnh 25
đến 45 từ. Số viết thành chữ, tiếng Anh phiên âm (switch = suýt, FPS = ép pê ét, USB-C = tai xi, PBT = pê bê tê, 16GB = mười sáu gờ).
Dấu | tách câu và đổi hình, dấu / chỉ đổi phụ đề trong cùng một câu; hai dấu này không được đọc lên. "caption" là phụ đề viết đúng chính
tả, có số và tên gốc, chia bằng | và / GIỐNG HỆT "voice" (cùng số dấu, cùng thứ tự), mỗi đoạn tối đa 60 ký tự.

BẢNG "panel" (không bắt buộc): "rows" 1–4 dòng tên và giá trị; "bars" 1–3 thanh có số (FPS, điểm); "numbers" 2–3 số lớn; "steps" danh sách
đánh số; "big" một dòng lớn. "at" là số thứ tự câu (theo dấu |) mà dòng đó hiện ra. "tone": "good", "bad" hoặc "neutral".
"product.name" tối đa 14 ký tự. "title" mỗi ý tối đa 26 ký tự. "yes" và "no" mỗi dòng tối đa 18 ký tự.
Để "shots" là [] và không điền "colors": người làm video tự chọn ảnh.

CẤM: "đỉnh cao", "vượt trội", "siêu phẩm", "không chỉ… mà còn", "quá xứng đáng", nói sản phẩm lỗi khi nguồn không nói.
Tuyệt đối không dùng các từ cấm: {banned}.

Schema (giới hạn từng trường): {json.dumps(schema(), ensure_ascii=False)}

Tập mẫu (viết tập mới theo đúng cấu trúc này, đổi "episode" theo số tập; nội dung của tập mẫu không dùng lại):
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


def on_rendered(tv: TemplateVideoJob, step: str, file: Path) -> str:
    """QC round 2's machine part on a draft or a final just made or remixed; the lines for the log."""
    if step != "final":
        return template_qc.record(tv, step, file, seconds=QC_SECONDS)
    read = {line["scene"] for line in tv.timing_json or [] if isinstance(line, dict)}
    missing = [scene for scene, _ in voice_pairs(tv.script_json or {}) if scene not in read]
    value = "đủ" if not missing else "thiếu " + ", ".join(missing)
    extra = [{"name": "Giọng đọc đủ mọi cảnh", "value": value, "ok": not missing}]
    return template_qc.record(tv, step, file, extra, seconds=QC_SECONDS)


def run_step(
    db: DbSession, job: Job, tv: TemplateVideoJob, step: str, storage: DirectoryStorage, folder: Path, name: str
) -> str:
    """One step for mat_cat.run: Huyền thoại 3D's step code with this template's tool, checks and voice lines; a rendered
    video is measured (on_rendered) before it is said to be ready."""
    return huyen_thoai_3d.run_step(db, job, tv, step, storage, folder, name, kind=sys.modules[__name__])


def attach(
    db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, manifest: dict, made: Path, result: dict
) -> str:
    """A render machine's MP4, kept and measured as after a render of the worker."""
    log = huyen_thoai_3d.attach(db, storage, tv, manifest, made, result)
    return f"{log}\n{on_rendered(tv, manifest['step'], made)}"


TOOL_FILES = (
    "render.mjs",
    "review_3d.html",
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
