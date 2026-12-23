"""The "Ráp PC" template of "Video mẫu" (docs/decisions/2026-12-23-rap-pc-template.md, brief docs/briefs/rap-pc.md).

A 3D video for "Cấu hình cho game mới": the game's official requirements, then eight real parts put together one by one
like a real build (main, CPU, RAM, SSD, cooler, case, PSU, graphics card), the finished PC switched on, a closing question.
Drawn by code like Huyền thoại 3D: `tools/video-rap-pc` (scene.js with three.js in headless Chrome, and render.mjs). The
parts are the makers' own photos on 3D blocks, kept in the tool's `parts/<id>/` (part.json with the measurements that make
them fit); an episode names them by id. The steps are huyen_thoai_3d's, which take the template's module as a parameter.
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
from .huyen_thoai_3d import (  # the parts that do not depend on the template
    STORED,
    ImageError,
    attach,
    image_file,
    issue,
    set_music,
)
from .models import Job, KnowledgeTopic, MediaItem, TemplateVideoJob
from .script_rules import DEFAULT_BANNED_WORDS, banned_hits
from .storage import DirectoryStorage

__all__ = ["ImageError", "attach", "keep_image", "set_music"]

TEMPLATE_KEY = "rap-pc"
TEMPLATE_NAME = "Ráp PC cho game mới"
DESCRIPTION = (
    "Cấu hình cho một game mới bằng cảnh ráp máy 3D: yêu cầu của hãng, rồi 8 linh kiện ảnh thật lần lượt lắp vào nhau như "
    "ráp PC thật (main, CPU, RAM, SSD, tản, case, nguồn, card), bật máy và câu hỏi."
)
TAGS = ["PC", "3D", "Cấu hình game mới"]

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
UPLOAD_VOICE = False  # one voice line per scene, read by the Studio
# Without a graphics card a 1080×1920 minute takes about 15 minutes on 2 cores (two Chromes draw in parallel).
COVER = ("hook", 3.0)  # template_kinds.cover_second: the game's name and the floating parts, before they fly in
TIMEOUTS = {"stills": 240, "voice": 300, "draft": 1200, "final": 2700}
EXAMPLE = "phantom-blade-zero.json"

# The same numbers as tools/video-rap-pc/config.js; a test keeps them equal.
KINDS = ("main", "cpu", "ram", "ssd", "cooler", "case", "psu", "gpu")
KIND_NAMES = {
    "main": "Main",
    "cpu": "CPU",
    "ram": "RAM",
    "ssd": "SSD",
    "cooler": "Tản nhiệt",
    "case": "Vỏ case",
    "psu": "Nguồn",
    "gpu": "Card",
}
SCENES = ("hook", "req", *KINDS, "done", "poll")
BASE_SECONDS = (5, 3.5, 3.5, 4.5, 4, 4.2, 4.3, 4.6, 4.2, 4.5, 5, 3.7)
LEAD, TAIL = 0.25, 0.35
# How many times something clicks into place in a scene: the voice line has that many "|", each just before the words
# that must land on it (tools/video-rap-pc/sync.mjs finds the moments in the audio). The mark is never read out.
HITS = {"main": 1, "cpu": 2, "ram": 2, "ssd": 2, "cooler": 1, "case": 1, "psu": 1, "gpu": 1, "done": 1}
SYNC_MARK = "|"
SYLLABLES_PER_SECOND = 4.5  # as tier_list.py, for the length estimate before the voice exists
LONG_SECONDS, MAX_SECONDS = 70, 90  # the aim is 50–65 s
CAPTION_CHARS = 28  # one phrase of a caption ("a | b | c") on one line
# Where a game's own requirements are published; a warning when no source is one of them or the maker's site.
STORES = (
    "store.steampowered.com",
    "store.epicgames.com",
    "xbox.com",
    "gog.com",
    "battle.net",
    "ea.com",
    "ubisoft.com",
    "rockstargames.com",
)


def tool_dir() -> Path:
    """The folder with render.mjs and parts/: RAPPC_DIR, or tools/video-rap-pc of the repository."""
    raw = config.read_env("RAPPC_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-rap-pc"


@cache
def _load(folder: Path) -> tuple[dict, dict[str, dict]]:
    found = {
        f.parent.name: json.loads(f.read_text(encoding="utf-8")) for f in sorted((folder / "parts").glob("*/part.json"))
    }
    return json.loads((folder / "schema.json").read_text(encoding="utf-8")), found


def parts() -> dict[str, dict]:
    """The parts that can be built with, by id (parts/<id>/part.json)."""
    return _load(tool_dir())[1]


def schema() -> dict:
    """schema.json with the ids of the parts of each kind as choices, so the form offers what exists."""
    out = json.loads(json.dumps(_load(tool_dir())[0]))
    for kind in KINDS:
        rule = out["properties"]["parts"]["properties"][kind]
        rule["enum"] = [id for id, part in parts().items() if part["kind"] == kind]
    return out


def sample_file(name: str) -> Path | None:
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


# ---------- the game's own pictures (game.images, optional) ----------
# Behind the opening, the requirements and the question, and in a small frame in the SSD scene (the game's size).
GAME_IMAGES = {"hook": "Mở đầu", "req": "Bảng cấu hình", "ssd": "SSD", "poll": "Câu hỏi"}
IMAGE_MAX = (3840, 1920)  # a 16:9 picture fills the 1920 px high frame


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a photo of Kho tư liệu for this video as a JPEG and returns its reference for the data. Unlike a product's
    cut-out it is a whole picture, so any photo will do."""
    item = db.get(MediaItem, media_id)
    if item is None or item.kind != "photo" or not storage.exists(item.storage_key):
        raise ImageError("Không thấy ảnh này trong Kho tư liệu", 404)
    try:
        with Image.open(storage.path(item.storage_key)) as opened:
            picture = ImageOps.exif_transpose(opened).convert("RGB")
    except (OSError, Image.DecompressionBombError):
        raise ImageError("Không đọc được ảnh này") from None
    picture.thumbnail(IMAGE_MAX)
    out = io.BytesIO()
    picture.save(out, "JPEG", quality=90)
    key = f"template-videos/{tv.id}/image-{media_id}.jpg"
    storage.save_bytes(key, out.getvalue())
    return STORED + key


def _with_image_files(
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    script: dict,
    folder: Path,
    relative: bool = False,
    logo: Path | None = None,
) -> dict:
    """The data for render.mjs: the brand's logo and the game's pictures are files of the video (the parts are in the tool
    folder), named by their absolute path, or `images/<name>` (beside the data file) for a render machine's bundle."""
    from .mat_cat import MatCatError

    out = json.loads(json.dumps(script))
    out.pop("brand_logo", None)
    if logo is not None:
        target = folder / "images" / "brand_logo.png"
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(logo.read_bytes())
        out["brand_logo"] = "images/brand_logo.png" if relative else str(target.resolve())
    images = out["game"].get("images") or {}
    for key, name in GAME_IMAGES.items():
        if key not in images:
            continue
        source = image_file(storage, tv, images[key])
        if source is None:
            raise MatCatError(f"Ảnh game cảnh {name} đã bị xoá, hãy chọn lại ảnh")
        target = folder / "images" / source.name
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source.read_bytes())
        images[key] = f"images/{source.name}" if relative else str(target.resolve())
    return out


# ---------- the data: checks ----------

NAMES = {
    "episode": "Số tập",
    "palette": "Bộ màu",
    "game": "Game",
    "line1": "Dòng 1",
    "line2": "Dòng 2",
    "line3": "Dòng 3",
    "min": "Tối thiểu",
    "rec": "Đề nghị",
    "target": "Mức chạy",
    "storage": "Dung lượng",
    "note": "Dòng nguồn",
    "heading": "Tiêu đề bảng cấu hình",
    "min_label": "Tên bảng trên",
    "rec_label": "Tên bảng dưới",
    "images": "Ảnh game",
    "credit": "Ghi nguồn ảnh",
    "parts": "Linh kiện",
    "captions": "Phụ đề",
    "poll": "Câu kết",
    "button": "Nút",
    "sources": "Nguồn",
    "title": "Tên nguồn",
    "url": "Link",
    "date": "Ngày",
    "voice": "Lời đọc",
    **KIND_NAMES,
}


def _where(path: str) -> str:
    words: list[str] = []
    for word, index in re.findall(r"([A-Za-z_0-9]+)|\[(\d+)\]", path):
        if word:
            words.append(NAMES.get(word, word))
        elif words:
            words[-1] += f" {int(index) + 1}"
    return f"{' › '.join(words)} ({path})"


def _fit_checks(script: dict, errors: list[dict]) -> None:
    """The eight parts must go together in a real case: socket, kind of RAM, board size, cooler height, card length."""
    chosen = script.get("parts") if isinstance(script.get("parts"), dict) else {}
    spec = {kind: (parts().get(str(chosen.get(kind))) or {}).get("specs", {}) for kind in KINDS}

    def wrong(kind: str, message: str) -> None:
        errors.append(issue("does_not_fit", message, f"parts.{kind}"))

    socket, ram, board = (spec["main"].get(k) for k in ("socket", "ram_type", "board_size"))
    if socket and spec["cpu"].get("socket") not in (None, socket):
        wrong("cpu", f"CPU dùng socket {spec['cpu']['socket']}, main là {socket}")
    if ram and spec["ram"].get("ram_type") not in (None, ram):
        wrong("ram", f"RAM là {spec['ram']['ram_type']}, main chạy {ram}")
    if socket and socket not in spec["cooler"].get("sockets", [socket]):
        wrong("cooler", f"Tản không ghi hỗ trợ socket {socket}")
    case = spec["case"]
    if board and board not in case.get("boards", [board]):
        wrong("case", f"Case không lắp được main {board}")
    if spec["cooler"].get("height_mm", 0) > case.get("max_cooler_mm", 10**6):
        wrong("cooler", f"Tản cao {spec['cooler']['height_mm']} mm, case chỉ vừa {case['max_cooler_mm']} mm")
    if spec["gpu"].get("length_mm", 0) > case.get("max_gpu_mm", 10**6):
        wrong("gpu", f"Card dài {spec['gpu']['length_mm']} mm, case chỉ vừa {case['max_gpu_mm']} mm")


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words."""
    found: list[tuple[str, str]] = []

    def walk(node: object, path: str) -> None:
        if isinstance(node, str):
            found.append((path, node))
        elif isinstance(node, dict):
            for key, value in node.items():
                walk(value, f"{path}.{key}")
        elif isinstance(node, list):
            for n, value in enumerate(node):
                walk(value, f"{path}[{n}]")

    for key in ("game", "captions", "poll", "voice"):
        walk(script.get(key), key)
    return found


def scene_seconds(script: dict, read: dict[str, float] | None = None) -> list[float]:
    """Each scene's length: its base, longer when its voice line needs it (`read`: measured seconds, else estimated)."""
    voice = script.get("voice") if isinstance(script.get("voice"), list) else []
    out = []
    for n, (key, base) in enumerate(zip(SCENES, BASE_SECONDS, strict=True)):
        seconds = (read or {}).get(key)
        if seconds is None and n < len(voice) and str(voice[n]).strip():
            seconds = len(spoken(str(voice[n])).split()) / SYLLABLES_PER_SECOND
        out.append(round(max(base, LEAD + seconds + TAIL), 2) if seconds else base)
    return out


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save, `warnings` are shown and do not. Text that would leave the frame is found by the render's own
    layout check, which runs with the stills and before the final."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _fit_checks(script, errors)
    captions = script.get("captions") if isinstance(script.get("captions"), list) else []
    for n, caption in enumerate(captions[: len(KINDS)]):
        for phrase in str(caption).split("|"):
            if not phrase.strip() or len(phrase.strip()) > CAPTION_CHARS:
                errors.append(
                    issue(
                        "caption_phrase",
                        f"Phụ đề {KIND_NAMES[KINDS[n]]}: mỗi cụm giữa hai dấu | dài 1–{CAPTION_CHARS} ký tự, "
                        f"đang có «{phrase.strip()}»",
                        f"captions[{n}]",
                    )
                )
    sources = script.get("sources") if isinstance(script.get("sources"), list) else []
    urls = [str(s.get("url") or "") for s in sources if isinstance(s, dict)]
    for n, url in enumerate(urls):
        if url and not url.startswith("https://"):
            errors.append(issue("source_url", f"Nguồn {n + 1}: link phải bắt đầu bằng https://", f"sources[{n}].url"))
    if urls and not any(store in url for url in urls for store in STORES):
        warnings.append(
            issue(
                "source_official",
                "Nguồn: chưa có trang chính thức của game (Steam, Epic, trang nhà phát hành) cho cấu hình yêu cầu",
                "sources",
            )
        )
    game = script.get("game") if isinstance(script.get("game"), dict) else {}
    images = game.get("images") if isinstance(game.get("images"), dict) else {}
    if any(key in images for key in GAME_IMAGES) and not images.get("credit"):
        warnings.append(issue("image_credit", "Ảnh game: chưa ghi nguồn ảnh (hãng game)", "game.images.credit"))
    voice = script.get("voice") if isinstance(script.get("voice"), list) else []
    for n, line in enumerate(voice):
        if re.search(r"\d", str(line)):
            warnings.append(
                issue("spoken_digits", f"Lời đọc đoạn {n + 1}: có chữ số, nên viết theo cách đọc", f"voice[{n}]")
            )
    for n, (key, line) in enumerate(zip(SCENES, voice, strict=False)):
        want, phrases = HITS.get(key, 0), str(line).split(SYNC_MARK)
        name = KIND_NAMES.get(key, {"hook": "Mở đầu", "req": "Yêu cầu của hãng", "done": "Bật máy"}.get(key, "Câu hỏi"))
        if len(phrases) - 1 != want or not all(p.strip() for p in phrases):
            message = (
                f"Lời đọc {name}: cần {want} dấu | trước chữ trùng cú lắp, đang có {len(phrases) - 1}; "
                "hình sẽ không khớp giọng"
                if want
                else f"Lời đọc {name}: cảnh này không có cú lắp, bỏ dấu |"
            )
            warnings.append(issue("voice_sync", message, f"voice[{n}]"))
        elif any(p.rstrip()[-1] not in ",.!?;:…" for p in phrases[:-1]):
            message = f"Lời đọc {name}: nên có dấu phẩy hoặc dấu chấm ngay trước dấu | để giọng nghỉ, khớp chuẩn hơn"
            warnings.append(issue("voice_sync_pause", message, f"voice[{n}]"))
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for path, text in _texts(script):
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > LONG_SECONDS:
        found = issue("too_long", f"Video ước tính {seconds:.0f} giây, nên 50–65 giây: rút lời đọc", "voice")
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def spoken(line: str) -> str:
    """A voice line as it is read: without the marks that tie it to the picture."""
    return " ".join(line.replace(SYNC_MARK, " ").split())


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(scene key, line) of each scene: what the voice step reads."""
    lines = [spoken(v) for v in script.get("voice") or [] if isinstance(v, str)]
    return [(key, line) for key, line in zip(SCENES, lines, strict=False) if line]


def _game(script: dict) -> str:
    game = script.get("game") if isinstance(script.get("game"), dict) else {}
    return " ".join(str(game.get(k) or "").strip() for k in ("line1", "line2")).strip()


def title_of(script: dict) -> str:
    episode = script.get("episode")
    number = f" #{episode:02d}" if isinstance(episode, int) else ""
    return f"GAME MỚI{number} | {_game(script)}: PC cần gì?"


def caption_of(script: dict) -> str:
    chosen = script.get("parts") if isinstance(script.get("parts"), dict) else {}
    rows = [f"{KIND_NAMES[k]}: {parts()[chosen[k]]['name']}" for k in KINDS if chosen.get(k) in parts()]
    return "\n".join(
        [f"🔥 {_game(script)} | PC CẦN GÌ?", *rows, "Máy anh em có chạy nổi không? Bình luận cấu hình nhé."]
    )


def item_count(script: dict) -> int:
    return len(voice_lines(script))


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = (tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8")
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    shelf = "\n".join(
        f'- {KIND_NAMES[p["kind"]]} ({p["kind"]}): "{id}" = {p["name"]}, {p["sub"]}' for id, p in parts().items()
    )
    return f"""Bạn viết dữ liệu cho một tập "Cấu hình cho game mới" của nhóm "{topic.name}": video dọc 50–65 giây, mở đầu bằng tên
game, bảng cấu hình hãng yêu cầu, rồi 8 linh kiện lần lượt được lắp vào nhau như ráp PC thật, bật máy và câu hỏi. Hình 3D do
code dựng sẵn; bạn chỉ điền dữ liệu, không viết code. Người xem là game thủ Việt đang xem máy mình có chạy nổi không.

Game / cấu hình hãng công bố / ghi chú: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

SỐ LIỆU: "game.min" và "game.rec" chép đúng cấu hình tối thiểu và đề nghị trên trang chính thức của game (Steam, Epic, nhà
phát hành), kể cả mức chạy (ví dụ "1440p · 60 FPS"). Không đoán số. Không có trong phần ghi chú ở trên và không chắc thì ghi
"Chưa công bố". Hãng chưa công bố bản PC thì không bịa: "game.heading" ghi "CHƯA CÓ BẢN PC", hai bảng là mốc máy console có nguồn đo
("min_label": "PS5", "rec_label": "PS5 PRO"), lời đọc nói rõ là mốc tham chiếu. Không điền "game.images", người làm video tự chọn ảnh. Ghi nguồn vào "sources" (tên trang, link https, tháng/năm) và một dòng ngắn vào "game.note".

LINH KIỆN: "parts" chỉ được dùng các mã sau, mỗi loại một món, và phải lắp được với nhau (socket, loại RAM, cỡ main):
{shelf}

CHỮ TRÊN MÀN: tên game chia thành "line1" và "line2", viết hoa, mỗi dòng tối đa 14 ký tự (tên một từ thì "line2" để rỗng).
"captions" là 8 phụ đề đúng thứ tự main, CPU, RAM, SSD, tản, case, nguồn, card; ngắt cụm bằng " | ", mỗi cụm tối đa
{CAPTION_CHARS} ký tự, viết bình thường (i5-14400F, 16GB). "palette": "do" võ hiệp, hành động, kinh dị; "xanh" bắn súng, khoa học viễn
tưởng, thể thao; "hong" thế giới mở, phố biển, đua xe; "sang" nhẹ nhàng, hoạt hình; "tim" còn lại.

LỜI ĐỌC: "voice" là 12 đoạn đúng thứ tự: mở đầu, yêu cầu của hãng, 8 linh kiện, bật máy, câu hỏi. Mỗi đoạn một câu ngắn 3–6 giây,
khớp việc đang lắp trên hình. Xưng "mình", gọi "anh em", thật thà, không khoe. Viết đúng như cần đọc: số viết thành chữ, số hiệu
đọc từng chữ số, tên tiếng Anh phiên âm (CPU = xi pi u, RAM = ram, SSD = ét ét đê, PC = pi xi, card = cạc, game = gêm, RTX = rờ tê
ích, RX = rờ ích, GB = ghi ga bai, TB = tê bê, W = oát, Core i5 = co i năm).
KHỚP GIỌNG VỚI CÚ LẮP: đặt dấu "|" ngay trước cụm từ phải trùng lúc món đồ cắm vào, và ngay sau một dấu phẩy hoặc dấu chấm
(dấu "|" không được đọc). Đoạn 3 main: 1 dấu (main đáp xuống). Đoạn 4 CPU: 2 dấu (đặt CPU xuống, gạt khóa). Đoạn 5 RAM: 2 dấu
(khe hai, khe bốn). Đoạn 6 SSD: 2 dấu (cắm ổ, úp tản). Đoạn 7 tản, 8 case, 9 nguồn, 10 card: mỗi đoạn 1 dấu (lúc lắp vào).
Đoạn 11: 1 dấu (trước "bật máy"). Các đoạn khác không có dấu. "captions" chia cụm giống hệt lời đọc của món đó: số cụm bằng số
dấu "|" cộng một.
CẤM: "đỉnh cao", "vượt trội", "siêu phẩm", "không chỉ… mà còn", "còn chần chờ gì nữa", nói giá, hứa FPS mà không có nguồn.
Tuyệt đối không dùng các từ cấm: {banned}.

Schema (giới hạn từng trường): {json.dumps(schema(), ensure_ascii=False)}

Tập mẫu đầy đủ (viết tập mới theo đúng cấu trúc này, đổi "episode" theo số tập):
{example}"""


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
    "rap_pc.html",
    "scene.js",
    "config.js",
    "sync.mjs",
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
