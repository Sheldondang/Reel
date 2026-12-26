"""The "Tin game" template of "Video mẫu" (docs/decisions/2026-12-25-tin-game-template.md, brief docs/briefs/tin-game.md).

A news bulletin about games: an opening with the date, three to five stories (photos, a two-line headline, one graphic, the
source), then every story numbered for the viewers to vote in the comments. Captions follow the voice, a ticker runs below, a
news bed plays under it. Drawn by code: `tools/video-tin-game` (DOM in headless Chrome, and render.mjs). The steps are
huyen_thoai_3d's, which take the template's module as a parameter.

News can be wrong in a way a product cannot, so every story names a source with a link and a date, and says what its photo is.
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

TEMPLATE_KEY = "tin-game"
TEMPLATE_NAME = "Tin game"
DESCRIPTION = (
    "Bản tin 3–5 tin game: tiêu đề lớn, ảnh chuyển động, số liệu hoặc mốc thời gian hiện đúng lúc đọc, chữ chạy theo lời, "
    "băng tin và nhạc hiệu. Tin nào cũng có nguồn. Dài 40–65 giây."
)
TAGS = ["Game", "2D", "Tin tức"]
BUILD_MODES = ["code"]  # no AI pictures: a made-up picture beside a news story misleads

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
OWN_MUSIC = True  # a news bed of its own; a track of Thư viện nhạc replaces it
UPLOAD_VOICE = False  # several voice lines per scene, one of them written by the app
COVER = ("hook", 10)  # template_kinds.cover_second: as late as it may be, when the opening has all its words
TIMEOUTS = {"stills": 180, "voice": 400, "draft": 900, "final": 2400}
EXAMPLE = "tin-game-01.json"

# The same numbers as tools/video-tin-game/config.js; a test keeps them equal.
BASE_SECONDS = {"hook": 4.6, "story": 7.0, "end": 5.0}
LEAD, GAP, TAIL = 0.35, 0.12, 0.45
DATE_SECONDS = 2.4
SYLLABLES_PER_SECOND = 4.5
LONG_SECONDS, MAX_SECONDS = 65, 75  # 75: the group's longest video (channel_seconds)
NEWS_DAYS = 10  # older than this before the bulletin's date is no longer news
VIETNAM = ZoneInfo("Asia/Ho_Chi_Minh")


def tool_dir() -> Path:
    """The folder with render.mjs: TINGAME_DIR, or tools/video-tin-game of the repository."""
    raw = config.read_env("TINGAME_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-tin-game"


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


# ---------- the stories' photos (stories[].image, image2) ----------

HEIGHT = 1240  # the page's photo band; its width is the frame's 1080 plus room to move
WIDTH = (1240, 2480)
SMALLEST = 700  # px, the photo's shorter side: less than this looks blurred across the whole screen
_SAMPLE = re.compile(r"^data/[\w.-]+\.webp$")
FIELDS = ("image", "image2")


def for_band(picture: Image.Image) -> Image.Image:
    """The photo at the band's height; a very wide one loses its sides, a tall one its foot."""
    picture = picture.convert("RGB")
    width = min(WIDTH[1], max(WIDTH[0], round(picture.width * HEIGHT / picture.height)))
    return ImageOps.fit(picture, (width, HEIGHT), Image.Resampling.LANCZOS, centering=(0.5, 0.25))


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a photo of Kho tư liệu for this video, sized for the page, and returns its reference."""
    item = db.get(MediaItem, media_id)
    if item is None or item.kind != "photo" or not storage.exists(item.storage_key):
        raise ImageError("Không thấy ảnh này trong Kho tư liệu", 404)
    try:
        with Image.open(storage.path(item.storage_key)) as opened:
            short = min(opened.size)
            if short < SMALLEST:
                raise ImageError(f"Ảnh nhỏ quá, lên video sẽ mờ: cạnh ngắn {short} px, cần ít nhất {SMALLEST} px")
            picture = for_band(ImageOps.exif_transpose(opened))
    except (OSError, Image.DecompressionBombError):
        raise ImageError("Không đọc được ảnh này") from None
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
) -> dict:
    """The data for render.mjs: the photos as files of the step, named by their absolute path, or
    `images/<name>` (beside the data file) for a render machine's bundle."""
    from .mat_cat import MatCatError

    out = json.loads(json.dumps(script))
    for n, story in enumerate(out["stories"]):
        for field in FIELDS:
            if not story.get(field):
                continue
            source = image_file(storage, tv, story[field])
            if source is None:
                raise MatCatError(f"{_where(f'stories[{n}].{field}')}: ảnh đã bị xoá, hãy chọn lại ảnh")
            name = f"s{n + 1}_{field}{source.suffix}"
            target = folder / "images" / name
            target.parent.mkdir(exist_ok=True)
            target.write_bytes(source.read_bytes())
            story[field] = f"images/{name}" if relative else str(target.resolve())
    return out


# ---------- the data's checks ----------

NAMES = {
    "episode": "Số bản tin",
    "title": "Tiêu đề",
    "date": "Ngày",
    "hook": "Mở đầu",
    "stories": "Tin",
    "tag": "Nhãn",
    "tone": "Loại tin",
    "headline1": "Tiêu đề dòng 1",
    "headline2": "Tiêu đề dòng 2",
    "image": "Ảnh 1",
    "image2": "Ảnh 2",
    "photo_note": "Ghi chú ảnh",
    "graphic": "Hình minh hoạ",
    "kind": "Kiểu",
    "at": "Hiện ở câu",
    "value": "Con số",
    "unit": "Đơn vị",
    "points": "Mốc",
    "label": "Mốc ghi",
    "rows": "Dòng",
    "mark": "Dấu",
    "text": "Chữ",
    "source": "Nguồn",
    "name": "Tên nguồn",
    "url": "Link",
    "lines": "Câu",
    "end": "Kết",
    "question": "Câu hỏi trên màn",
    "caption": "Phụ đề",
    "voice": "Lời đọc",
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


def _list(value: object, key: str) -> list[dict]:
    found = value.get(key) if isinstance(value, dict) else None
    return [x if isinstance(x, dict) else {} for x in found] if isinstance(found, list) else []


def _stories(script: dict) -> list[dict]:
    return _list(script, "stories")


def _line(value: object) -> str:
    return " ".join(str(value or "").split())


def _day(value: object) -> date | None:
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        return None


_ONES = ("", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín")


def day_words(day: date) -> str:
    """24/12 as it is read: "hai mươi tư tháng mười hai"."""

    def number(n: int) -> str:
        tens, ones = divmod(n, 10)
        if not tens:
            return _ONES[ones]
        last = {1: "mốt" if tens > 1 else "một", 4: "tư" if tens > 1 else "bốn", 5: "lăm"}.get(ones, _ONES[ones])
        return f"{'mười' if tens == 1 else f'{_ONES[tens]} mươi'} {last}".strip()

    return f"{number(day.day)} tháng {'tư' if day.month == 4 else number(day.month)}"


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length before the voice exists: its own, longer when reading its lines should take longer."""
    read: dict[str, list[float]] = {}
    for key, line in voice_pairs(script):
        seconds = DATE_SECONDS if key == "hook_date" else len(line.split()) / SYLLABLES_PER_SECOND
        read.setdefault(key.split("_")[0], []).append(seconds)

    def scene(base: str, key: str) -> float:
        spoken = read.get(key, [])
        return round(max(BASE_SECONDS[base], LEAD + sum(spoken) + GAP * (len(spoken) - 1) + TAIL), 3)

    return [
        scene("hook", "hook"),
        *(scene("story", f"s{n}") for n in range(1, len(_stories(script)) + 1)),
        scene("end", "end"),
    ]


# What each kind of graphic needs, as (field, message when it is missing).
_GRAPHIC = {
    "number": (("value", "Con số lớn: chưa có con số"), ("unit", "Con số lớn: chưa có đơn vị")),
    "timeline": (("points", "Mốc thời gian: cần 2–3 mốc"),),
    "list": (("rows", "Danh sách: cần 2–3 dòng"),),
    "note": (("text", "Câu chốt: chưa có chữ"),),
}


def _story_checks(script: dict, errors: list[dict], warnings: list[dict]) -> None:
    """A link and a date for each story, news that is still new, and a graphic with what its kind needs."""
    issued = _day(script.get("date"))
    if script.get("date") and issued is None:
        errors.append(issue("date", "Ngày viết dạng 2026-12-25", "date"))
    elif issued and issued < today():
        message = f"Bản tin đề ngày {issued:%d/%m/%Y}, đã qua: đổi ngày nếu đăng hôm nay"
        warnings.append(issue("date_past", message, "date"))
    for n, story in enumerate(_stories(script)):
        source, path = _dict(story, "source"), f"stories[{n}].source"
        if _line(source.get("url")) and not _line(source["url"]).startswith("https://"):
            errors.append(issue("source_url", f"Tin {n + 1}: link nguồn phải bắt đầu bằng https://", f"{path}.url"))
        if source.get("date"):
            day = _day(source["date"])
            if day is None:
                errors.append(issue("date", f"Tin {n + 1}: ngày của nguồn viết dạng 2026-12-24", f"{path}.date"))
            elif issued and day > issued:
                errors.append(issue("source_later", f"Tin {n + 1}: nguồn ra sau ngày của bản tin", f"{path}.date"))
            elif issued and (issued - day).days > NEWS_DAYS:
                message = f"Tin {n + 1}: tin từ {day:%d/%m/%Y}, đã {(issued - day).days} ngày, còn mới không?"
                warnings.append(issue("old_news", message, f"{path}.date"))
        graphic, path = _dict(story, "graphic"), f"stories[{n}].graphic"
        for field, message in _GRAPHIC.get(str(graphic.get("kind")), ()):
            value = graphic.get(field)
            missing = len(value) < 2 if isinstance(value, list) else value is None or value == ""
            if missing:
                errors.append(issue("graphic", f"Tin {n + 1}, {message}", f"{path}.{field}"))
        at, lines = graphic.get("at"), len(_list(story, "lines"))
        if isinstance(at, int) and lines and at > lines:
            errors.append(issue("graphic_at", f"Tin {n + 1}: hình hiện ở câu {at} mà tin có {lines} câu", f"{path}.at"))


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words."""
    found = [("title", script.get("title")), ("end.question", _dict(script, "end").get("question"))]
    spoken = [(key, _dict(script, key)) for key in ("hook", "end")]
    for n, story in enumerate(_stories(script)):
        path, graphic = f"stories[{n}]", _dict(story, "graphic")
        found += [(f"{path}.{key}", story.get(key)) for key in ("tag", "headline1", "headline2")]
        found += [(f"{path}.graphic.{key}", graphic.get(key)) for key in ("unit", "text")]
        found += [(f"{path}.graphic.points[{i}].text", p.get("text")) for i, p in enumerate(_list(graphic, "points"))]
        found += [(f"{path}.graphic.rows[{i}].text", r.get("text")) for i, r in enumerate(_list(graphic, "rows"))]
        spoken += [(f"{path}.lines[{i}]", line) for i, line in enumerate(_list(story, "lines"))]
    found += [(f"{path}.{key}", part.get(key)) for path, part in spoken for key in ("caption", "voice")]
    return [(path, _line(text)) for path, text in found if _line(text)]


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save and every render, `warnings` are shown and do not."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _story_checks(script, errors, warnings)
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
        found = issue("too_long", f"Video ước tính {seconds:.0f} giây, nên 40–65 giây: rút bớt lời", "stories")
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(key, line) in the order they are read. `hook_date` is the app's own line, from the date on the screen."""
    day = _day(script.get("date"))
    pairs = [("hook_date", f"Bản tin ghêm ngày {day_words(day)}." if day else "")]
    pairs.append(("hook", _line(_dict(script, "hook").get("voice"))))
    for n, story in enumerate(_stories(script), start=1):
        pairs += [(f"s{n}_{i}", _line(line.get("voice"))) for i, line in enumerate(_list(story, "lines"), start=1)]
    pairs.append(("end", _line(_dict(script, "end").get("voice"))))
    return [(key, line) for key, line in pairs if line]


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def item_count(script: dict) -> int:
    return len(voice_lines(script))


def title_of(script: dict) -> str:
    return _line(script.get("title"))


def caption_of(script: dict) -> str:
    """The title, each story numbered as on the last scene, the question, then the sources."""
    stories = _stories(script)
    rows = [f"🎮 {title_of(script)}"]
    rows += [
        f"{n}. {_line(s.get('headline1'))} {_line(s.get('headline2'))}".strip() for n, s in enumerate(stories, start=1)
    ]
    rows.append(_line(_dict(script, "end").get("caption")))
    names = dict.fromkeys(_line(_dict(s, "source").get("name")) for s in stories)
    rows.append("Nguồn: " + "; ".join(name for name in names if name))
    return "\n".join(rows)


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    for story in example["stories"]:  # a member picks the photos and says what they are
        for key in (*FIELDS, "photo_note"):
            story.pop(key, None)
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn là biên tập viên bản tin game của nhóm "{topic.name}", viết dữ liệu cho một video dọc 40–65 giây gồm 3–5 tin. Hình do code
dựng sẵn; bạn chỉ điền dữ liệu, không viết code. Hôm nay là {today().isoformat()}.

Các tin, kèm link và ngày của nguồn: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của bản tin mẫu ở cuối, không kèm chữ nào khác.

SỰ THẬT: chỉ dùng thông tin có trong phần trên, không thêm chi tiết, con số, ngày hay phát ngôn. Tin chưa được hãng xác nhận thì nói rõ là
"chưa được xác nhận". Tin không có link nguồn thì bỏ, không tự bịa link hay ngày. Không gán tội, không bôi xấu người chơi, tuyển thủ, streamer.

THỨ TỰ ("stories"): tin nóng nhất trước, tin vui để cuối. "tone": canh_bao (đỏ) cho lừa đảo, mã độc, khoá tài khoản; su_kien (vàng) cho sự
kiện, quà tặng; cap_nhat (xanh dương) cho bản cập nhật, thay đổi luật chơi; tin_vui (xanh lá) cho tin tốt. "tag" là nhãn ngắn viết hoa.
"headline1", "headline2" là tiêu đề hai dòng viết hoa: dòng 1 nói game hoặc hãng nào, dòng 2 nói chuyện gì. Không giật tít sai nội dung.

HÌNH MINH HOẠ ("graphic"): mỗi tin một kiểu, các tin nên khác kiểu nhau. number: "value" và "unit" khi tin có con số đáng nhớ. timeline:
"points" 2–3 mốc. list: "rows" 2–3 dòng, "mark" là ok, bad hoặc none. note: "text" một câu chốt. "at" là hình hiện lúc đọc câu thứ mấy.

LỜI ĐỌC ("voice"): giọng phát thanh viên, khách quan, câu ngắn, gọi người xem là "bạn", không xưng "mình", không cảm thán. Mỗi tin 2–4 câu: chuyện
gì, chi tiết chính, người chơi cần biết hay làm gì. Mở đầu ("hook") chỉ nói bản tin có mấy tin: app tự đọc ngày trước đó. Số viết thành
chữ, tên tiếng Anh phiên âm (game = ghêm, Steam = Stim, mod = mót, Riot = Rai ốt, update = cập nhật). "caption" là phụ đề của đúng câu đó,
viết tên gốc và chữ số, tối đa 56 ký tự.
Tuyệt đối không dùng các từ cấm: {banned}.
Không điền "image", "image2" và "photo_note": người làm video tự chọn ảnh.

Schema (giới hạn từng trường): {json.dumps(schema(), ensure_ascii=False)}

Bản tin mẫu (viết bản mới theo đúng cấu trúc này, đổi "episode" và "date"; tin của bản mẫu không dùng lại):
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
    "tin_game.html",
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
