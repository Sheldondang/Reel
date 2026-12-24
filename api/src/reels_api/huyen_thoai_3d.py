"""The "Huyền thoại phần cứng 3D" template of "Video mẫu" (docs/decisions/2026-12-19-template-video-huyen-thoai-3d.md).

A whole video drawn by code: a 3D graphics card (three.js) in one of 18 colour sets, 7 fixed scenes, effect styles (the
opening, the background, the cuts between scenes: `style`, see docs/decisions/2026-12-19-huyen-thoai-3d-themes-effects.md)
and its own sounds. The render core is `tools/video-huyen-thoai-3d` (huyen_thoai.html in headless Chrome and render.mjs,
run with Node). The "script" is the episode's data (the tool's schema.json): this module checks it, has the AI write it, reads one voice
line per scene with the Studio's voice service and runs the worker's steps (`stills`, `draft`, `voice`, `final`). The
queue, the job log, "Tự động" and the send to Chờ duyệt are the ones every template of "Video mẫu" shares (mat_cat.py,
mat_cat_ops.py, template_kinds.py).
"""

import json
import re
import shutil
import subprocess
import sys
import time
import uuid
from collections.abc import Callable
from functools import cache
from pathlib import Path
from types import ModuleType

from sqlalchemy import update
from sqlalchemy.orm import Session as DbSession

from reels_render.ffmpeg import find_tools

from . import config, render_nodes, tts
from .claude import ClaudeError, ScriptOutputError, json_object
from .models import Brand, Job, KnowledgeTopic, MediaItem, MusicTrack, TemplateVideoJob
from .script_rules import DEFAULT_BANNED_WORDS, banned_hits
from .storage import DirectoryStorage

TEMPLATE_KEY = "huyen-thoai-3d"
TEMPLATE_NAME = "Huyền thoại phần cứng 3D"
DESCRIPTION = "Card đồ họa 3D xoay, năm ra mắt, thông số bám vào card, so giá, số liệu lớn, giờ còn ai dùng, điểm danh."
TAGS = ["PC", "3D", "Series Huyền thoại"]

STEPS = ("script", "stills", "draft", "voice", "final", "music")
# The episode's background music can be chosen from Thư viện nhạc (tv.music_key, a copy); changing it remixes only the
# sound of the draft and the final (`music` step, render.mjs --audio-only), never their frames.
MUSIC = True
UPLOAD_VOICE = False  # the voice is one line per scene, read by the Studio; a single uploaded file cannot be split
COVER = ("hook", 3.0)  # template_kinds.cover_second: the product's name and photo
TIMEOUTS = {"stills": 180, "voice": 300, "draft": 600, "final": 840}  # the final 1080×1920 render of ~40 s is 6–9 min
SCENES = ("hook", "launch", "specs", "compare", "big_stat", "today", "poll")
BASE_SECONDS = (4.5, 5, 7, 5, 4.5, 4.5, 4)
LEAD, TAIL = 0.25, 0.35  # as render.mjs: the line starts 0.25 s into its scene and leaves 0.35 s before the next
EXAMPLE = "gtx1060.json"


def tool_dir() -> Path:
    """The folder with render.mjs and huyen_thoai.html: HT3D_DIR, or tools/video-huyen-thoai-3d of the repository."""
    raw = config.read_env("HT3D_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-huyen-thoai-3d"


def styles_dir() -> Path:
    """The shared style library (style_pack) render.mjs loads: HT3D_STYLES_DIR, or video-styles beside the tool."""
    raw = config.read_env("HT3D_STYLES_DIR")
    return Path(raw) if raw else tool_dir().parent / "video-styles"


@cache
def _schema(folder: Path) -> dict:
    return json.loads((folder / "schema.json").read_text(encoding="utf-8"))


def schema() -> dict:
    return _schema(tool_dir())


def sample_file(name: str) -> Path | None:
    """The catalog's sample video and its poster, kept in the tool folder's `media/`."""
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


# ---------- the episode's own product photos (hero_image, spec_image.src, scene_images.*) ----------
# A photo is one kept for the video ("storage:<key>", copied from Kho tư liệu by keep_image, so deleting the library's item
# never changes the video) or a sample photo of the tool (data/<name>.png,
# beside the sample episode). render.mjs checks the same file again.

STORED = "storage:"
# scene_images: a photo in place of the 3D card in one of the other scenes; a scene without one keeps the card.
SCENE_IMAGES = (
    ("launch", "Ảnh cảnh Ra mắt"),
    ("compare", "Ảnh cảnh So sánh"),
    ("big_stat", "Ảnh cảnh Số liệu lớn"),
    ("today", "Ảnh cảnh Giờ còn ai dùng"),
)
IMAGE_FIELDS = (
    ("hero_image", "Ảnh mở đầu"),
    ("spec_image.src", "Ảnh mặt trước"),
    *((f"scene_images.{key}", name) for key, name in SCENE_IMAGES),
)
_SAMPLE_PHOTO = re.compile(r"^data/[\w.-]+\.png$")


class ImageError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def png_problem(data: bytes) -> str | None:
    """Why a photo is not a cut-out the template can show: not a PNG, or no alpha channel (render.mjs checks the same)."""
    if len(data) < 33 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        return "Ảnh không phải file PNG"
    if data[25] in (4, 6):  # grey or colour, with alpha
        return None
    at = 8
    while at + 8 <= len(data):  # a palette or colour PNG with a tRNS chunk is transparent too
        size, kind = int.from_bytes(data[at : at + 4], "big"), data[at + 4 : at + 8]
        if kind == b"tRNS":
            return None
        if kind in (b"IDAT", b"IEND"):
            break
        at += 12 + size
    return "Ảnh PNG không có nền trong (kênh alpha): hãy dùng ảnh đã tách nền"


def _image_ref(script: dict, field: str) -> str | None:
    node: object = script
    for part in field.split("."):
        node = node.get(part) if isinstance(node, dict) else None
    return node if isinstance(node, str) else None


def image_file(storage: DirectoryStorage, tv: TemplateVideoJob, ref: str) -> Path | None:
    """The file a photo's reference names, for the page's preview and the render: kept for this video, or a sample."""
    if ref.startswith(STORED):
        key = ref.removeprefix(STORED)
        ok = key.startswith(f"template-videos/{tv.id}/image-") and ".." not in key and storage.exists(key)
        return storage.path(key) if ok else None
    if _SAMPLE_PHOTO.match(ref):
        file = tool_dir() / ref
        return file if file.is_file() else None
    return None


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a cut-out photo of Kho tư liệu for this video and returns its reference for the data."""
    item = db.get(MediaItem, media_id)
    if item is None or item.kind != "photo" or not storage.exists(item.storage_key):
        raise ImageError("Không thấy ảnh này trong Kho tư liệu", 404)
    data = storage.path(item.storage_key).read_bytes()
    if problem := png_problem(data):
        raise ImageError(problem)
    key = f"template-videos/{tv.id}/image-{media_id}.png"
    storage.save_bytes(key, data)
    return STORED + key


def series_brand_logo(db: DbSession, storage: DirectoryStorage) -> Path | None:
    """The round badge of the series' brand (Cài đặt › Kênh; the brand the Huyền thoại series is made for), or None when
    the brand or its logo is gone: the video then shows no logo at all, never a stand-in."""
    from .series import PC_NEON

    brand = db.get(Brand, PC_NEON["brand_id"])
    if brand is None or not brand.logo_badge_path or not storage.exists(brand.logo_badge_path):
        return None
    return storage.path(brand.logo_badge_path)


def _with_image_files(
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    script: dict,
    folder: Path,
    relative: bool = False,
    logo: Path | None = None,
) -> dict:
    """The data for render.mjs: each photo kept for the video as a file in the step's folder (a sample stays as it is),
    named by its absolute path, or `images/<name>` (beside the data file) for a render machine's bundle. `logo` (the
    brand's badge) becomes `brand_logo` the same way; without it the key is absent and the video has no logo."""
    from .mat_cat import MatCatError

    out = json.loads(json.dumps(script))
    out.pop("brand_logo", None)
    if logo is not None:
        target = folder / "images" / "brand_logo.png"
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(logo.read_bytes())
        out["brand_logo"] = "images/brand_logo.png" if relative else str(target.resolve())
    for field, name in IMAGE_FIELDS:
        ref = _image_ref(out, field)
        if not ref or not ref.startswith(STORED):
            continue
        source = image_file(storage, tv, ref)
        if source is None:
            raise MatCatError(f"{name}: ảnh đã bị xoá, hãy chọn lại ảnh")
        target = folder / "images" / source.name
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source.read_bytes())
        named = f"images/{source.name}" if relative else str(target.resolve())
        *parents, last = field.split(".")
        node = out
        for part in parents:
            node = node[part]
        node[last] = named
    return out


# ---------- the data: checks ----------


def issue(code: str, message: str, field: str | None = None) -> dict:
    """Same shape as Mặt cắt 2D's (mat_cat.issue), with the field's path in `keyword` so the page can point at it."""
    return {"code": code, "message": message, "sentence": None, "keyword": field}


_TYPES = {"string": str, "integer": int, "number": (int, float), "boolean": bool, "object": dict, "array": list}
LABELS = {
    "product": "Tên sản phẩm",
    "tagline": "Dòng phụ",
    "launch": "Ra mắt",
    "specs": "Thông số",
    "compare": "So sánh",
    "big_stat": "Số liệu lớn",
    "today": "Giờ còn ai dùng",
    "poll": "Điểm danh",
    "voice": "Lời đọc",
    "sources": "Nguồn",
    "style_pack": "Phong cách",
    "scene_images": "Ảnh từng cảnh",
}


def _where(path: str) -> str:
    head = re.split(r"[.\[]", path, maxsplit=1)[0]
    return f"{LABELS.get(head, head)} ({path})"


def _walk(value: object, rule: dict, path: str, errors: list[dict], where: Callable[[str], str] | None = None) -> None:
    where = where or _where  # a template with its own field names (tier_list.py) passes its own
    kinds = rule.get("type")
    kinds = kinds if isinstance(kinds, list) else [kinds] if kinds else []
    if kinds and not any(
        isinstance(value, _TYPES[k]) and not (k in ("integer", "number") and isinstance(value, bool)) for k in kinds
    ):
        names = {
            "string": "chữ",
            "integer": "số nguyên",
            "number": "số",
            "boolean": "đúng/sai",
            "object": "nhóm",
            "array": "danh sách",
        }
        errors.append(issue("type", f"{where(path)}: phải là {' hoặc '.join(names[k] for k in kinds)}", path))
        return
    if "enum" in rule and value not in rule["enum"]:
        errors.append(issue("enum", f"{where(path)}: chỉ nhận {', '.join(map(str, rule['enum']))}", path))
    if isinstance(value, str):
        if len(value) > rule.get("maxLength", 10**9):
            errors.append(
                issue(
                    "too_long", f"{where(path)}: dài {len(value)} ký tự, tối đa {rule['maxLength']} («{value}»)", path
                )
            )
        if len(value.strip()) < rule.get("minLength", 0):
            errors.append(issue("too_short", f"{where(path)}: còn trống hoặc quá ngắn", path))
    if isinstance(value, int | float) and not isinstance(value, bool):
        if "minimum" in rule and value < rule["minimum"]:
            errors.append(issue("range", f"{where(path)}: nhỏ nhất là {rule['minimum']}", path))
        if "maximum" in rule and value > rule["maximum"]:
            errors.append(issue("range", f"{where(path)}: lớn nhất là {rule['maximum']}", path))
        if "exclusiveMinimum" in rule and value <= rule["exclusiveMinimum"]:
            errors.append(issue("range", f"{where(path)}: phải lớn hơn {rule['exclusiveMinimum']}", path))
    if isinstance(value, dict):
        for key in rule.get("required", []):
            if key not in value:
                errors.append(
                    issue(
                        "missing",
                        f"{where(f'{path}.{key}' if path else key)}: còn thiếu",
                        f"{path}.{key}" if path else key,
                    )
                )
        for key, sub in rule.get("properties", {}).items():
            if key in value:
                _walk(value[key], sub, f"{path}.{key}" if path else key, errors, where)
    if isinstance(value, list):
        if len(value) > rule.get("maxItems", 10**9):
            errors.append(
                issue("too_many", f"{where(path)}: tối đa {rule['maxItems']} mục, đang có {len(value)}", path)
            )
        if len(value) < rule.get("minItems", 0):
            errors.append(issue("too_few", f"{where(path)}: cần ít nhất {rule['minItems']} mục", path))
        for n, item in enumerate(value):
            if "items" in rule:
                _walk(item, rule["items"], f"{path}[{n}]", errors, where)


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words."""
    found: list[tuple[str, str]] = []

    def walk(node: object, path: str) -> None:
        if isinstance(node, str):
            found.append((path, node))
        elif isinstance(node, dict):
            for key, value in node.items():
                if key not in (
                    "sources",
                    "anchor",
                    "series",
                    "theme",
                    "style",
                    "style_pack",
                    "file",
                    "scene",
                    "kind",
                    "hero_image",
                    "spec_image",
                    "scene_images",
                ):
                    walk(value, f"{path}.{key}" if path else key)
        elif isinstance(node, list):
            for n, value in enumerate(node):
                walk(value, f"{path}[{n}]")

    walk(script, "")
    return found


def scene_seconds(script: dict, read: dict[str, float] | None = None) -> list[float]:
    """Each scene's length: its base length, longer when its voice line needs it (`read`: seconds of each scene's line,
    measured; otherwise estimated from the words, about 3.2 a second)."""
    lines = {v.get("scene"): v.get("text", "") for v in script.get("voice") or [] if isinstance(v, dict)}
    out = []
    for key, base in zip(SCENES, BASE_SECONDS, strict=True):
        spoken = (read or {}).get(key)
        if spoken is None and lines.get(key):
            spoken = len(str(lines[key]).split()) / 3.2
        out.append(round(max(base, LEAD + spoken + TAIL) if spoken else base, 2))
    return out


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save, `warnings` are shown and do not. The schema's limits keep every text inside its box; the
    render's own layout check (text outside the safe area, a glyph the font lacks) runs with the stills."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    _walk(script, schema(), "", errors)
    fans = (script.get("model") or {}).get("fans", 2) if isinstance(script.get("model"), dict) else 2
    specs = script.get("specs") if isinstance(script.get("specs"), list) else []
    for n, spec in enumerate(specs):
        if isinstance(spec, dict) and spec.get("anchor") == "fan_m" and fans != 3:
            errors.append(
                issue("anchor", f"Thông số {n + 1}: điểm neo “fan_m” chỉ có ở card 3 quạt", f"specs[{n}].anchor")
            )
    if isinstance(script.get("style"), str) and script["style"] != "auto":
        errors.append(issue("style", "Kiểu hiệu ứng: chỉ nhận “auto” hoặc từng ô hook, bg, transition", "style"))
    for field, name in IMAGE_FIELDS:
        ref = _image_ref(script, field)
        if ref is not None and not (ref.startswith(STORED) or _SAMPLE_PHOTO.match(ref)):
            errors.append(issue("image", f"{name}: hãy chọn ảnh từ Kho tư liệu", field))
    anchors = [s.get("anchor") for s in specs if isinstance(s, dict)]
    if len(set(anchors)) < len(anchors):
        warnings.append(
            issue("anchor_twice", "Hai thông số trỏ cùng một điểm trên card, đường chỉ sẽ chồng nhau", "specs")
        )
    poll = script.get("poll") if isinstance(script.get("poll"), dict) else {}
    title = str(poll.get("title") or "")
    if title.count("\n") > 1 or any(len(line) > 12 for line in title.split("\n")):
        errors.append(issue("poll_title", "Điểm danh: tiêu đề tối đa 2 dòng, mỗi dòng tối đa 12 ký tự", "poll.title"))
    voices = [v for v in script.get("voice") or [] if isinstance(v, dict)]
    scenes = [v.get("scene") for v in voices]
    if len(set(scenes)) < len(scenes):
        errors.append(issue("voice_twice", "Lời đọc: mỗi cảnh chỉ một đoạn", "voice"))
    if not voices:
        warnings.append(issue("no_voice", "Chưa có lời đọc: video sẽ không có giọng", "voice"))
    for v in voices:
        if re.search(r"\d", str(v.get("text") or "")):
            warnings.append(
                issue("spoken_digits", f"Lời đọc cảnh {v.get('scene')}: có chữ số, nên viết theo cách đọc", "voice")
            )
    sources = " ".join(str(s) for s in script.get("sources") or [])
    year = (script.get("launch") or {}).get("year") if isinstance(script.get("launch"), dict) else None
    if year and str(year) not in sources:
        warnings.append(issue("source_year", "Nguồn: chưa thấy nguồn nào nhắc năm ra mắt", "sources"))
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for path, text in _texts(script):
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))
    return {"errors": errors, "warnings": warnings, "seconds": round(sum(scene_seconds(script)), 1)}


def voice_lines(script: dict) -> list[str]:
    """The lines the voice reads, in scene order (one per scene that has one)."""
    by_scene = {
        v.get("scene"): str(v.get("text") or "").strip() for v in script.get("voice") or [] if isinstance(v, dict)
    }
    return [by_scene[key] for key in SCENES if by_scene.get(key)]


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(scene key, line) of each scene that has a line, in scene order: what the voice step reads."""
    by_scene = {
        v.get("scene"): str(v.get("text") or "").strip() for v in script.get("voice") or [] if isinstance(v, dict)
    }
    return [(key, by_scene[key]) for key in SCENES if by_scene.get(key)]


def title_of(script: dict) -> str:
    episode = script.get("episode")
    number = f" #{int(episode):02d}" if isinstance(episode, int) else ""
    return f"Huyền thoại{number} {script.get('product') or ''}".strip()


def caption_of(script: dict) -> str:
    poll = script.get("poll") if isinstance(script.get("poll"), dict) else {}
    return " ".join(str(poll.get(k) or "").strip() for k in ("question", "note")).strip()


def item_count(script: dict) -> int:
    return len(voice_lines(script))


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    sample = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    # the sample's own photos would show the GTX 1060 in another episode
    for field in ("hero_image", "spec_image", "scene_images"):
        sample.pop(field, None)
    example = json.dumps(sample, ensure_ascii=False, indent=2)
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    rules = json.dumps(schema(), ensure_ascii=False)
    return f"""Bạn viết dữ liệu cho một tập video "Huyền thoại phần cứng" của nhóm "{topic.name}": video dọc 9:16 dựng sẵn bằng code
(card đồ họa 3D, 7 cảnh cố định). Bạn chỉ điền dữ liệu, không viết code.

Ý tưởng / sản phẩm: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

7 CẢNH: hook (tên + dòng phụ) · launch (năm và giá ra mắt, nguồn) · specs (3–5 thông số, mỗi cái gắn một điểm neo trên card:
fan_l, fan_r, fan_m chỉ khi card 3 quạt, pcie, power, rgb, io) · compare (hai giá trị so sánh, kết luận) · big_stat (một con số
lớn có mốc từ/đến) · today (số liệu "giờ còn ai dùng" + 2–3 dòng ✓/✗ + kết luận) · poll (câu điểm danh, hai nút).

LUẬT:
- Chữ trên màn hình viết HOA, ngắn, đúng giới hạn ký tự của schema (vượt là bị chặn).
- Chỉ dùng số liệu có thật và kiểm chứng được; ghi nguồn cho từng số liệu vào "sources" (tên trang, ngày). Không chắc thì bỏ,
  không bịa giá, thông số, FPS hay thị phần.
- "voice": mỗi cảnh tối đa một đoạn lời đọc, 8–30 chữ, xưng "mình" gọi "anh em"; viết số và tên tiếng Anh theo cách đọc
  ("ghê tê ích mười không sáu mươi", "hai trăm bốn mươi chín đô"). Chữ trên màn hình vẫn viết chuẩn.
- Không phóng đại (số 1, mạnh nhất, thần thánh...), không hứa hẹn, không chê thương hiệu khác.
- Tuyệt đối không dùng các từ cấm: {banned}.
- Không điền "hero_image", "spec_image" và "scene_images": ảnh thật của sản phẩm do người làm video chọn từ Kho tư liệu.

Schema (giới hạn từng trường): {rules}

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

TIMELINE = re.compile(r"^TIMELINE (\{.*\})\s*$", re.M)
LAYOUT = re.compile(r"^LAYOUT (\[.*\])\s*$", re.M)
STILL = re.compile(r"^STILL ([\d.]+) (.+\.jpg)\s*$", re.M)


def _read(pattern: re.Pattern, output: str, default):
    found = pattern.findall(output)
    return json.loads(found[-1]) if found else default


def _voice_folder(storage: DirectoryStorage, tv: TemplateVideoJob, folder: Path) -> Path | None:
    """The scenes' lines made by the voice step (tv.timing_json: [{scene, key, seconds}]) copied as <scene>.mp3."""
    if not tv.timing_json:
        return None
    target = folder / "voice"
    target.mkdir(exist_ok=True)
    for line in tv.timing_json:
        if not isinstance(line, dict) or not storage.exists(line.get("key") or ""):
            from .mat_cat import MatCatError

            raise MatCatError("Giọng đọc đã cũ hoặc bị xoá, hãy tạo lại giọng")
        storage.copy_to(line["key"], target / f"{line['scene']}.mp3")
    return target


def _make_voice(
    db: DbSession,
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    script: dict,
    folder: Path,
    pairs: list[tuple[str, str]] | None = None,
) -> None:
    """One line per scene read by the video's voice (mat_cat.job_voice, its backup when every key is spent); a line read
    before with the same voice, speed and words is taken from storage. Real API calls, once per line, never looped.
    Keeps the lines as tv.timing_json and the whole voice (lines back to back) as tv.voice_key to listen to."""
    from .mat_cat import MatCatError, _speak, job_voice, line_key

    voice, backup, speed = job_voice(db, tv)
    ffmpeg = find_tools().ffmpeg
    if pairs is None:  # (scene key, line) in order; a template whose scenes are not fixed gives its own
        by_scene = {
            v.get("scene"): str(v.get("text") or "").strip() for v in script.get("voice") or [] if isinstance(v, dict)
        }
        pairs = [(key, by_scene.get(key) or "") for key in SCENES]
    failed: set[str] = set()
    lines, parts = [], []
    for key, text in pairs:
        if not text:
            continue
        stored = line_key(tv.id, voice or config.voice_id(), text, speed)
        if storage.exists(stored):
            data = storage.path(stored).read_bytes()
        else:
            try:
                try:
                    data = _speak(db, text, voice, failed, speed)
                except tts.TtsError as err:
                    if not err.key_fault or not backup or backup == (voice or config.voice_id()):
                        raise
                    data = _speak(db, text, backup, failed, speed)
                    stored = line_key(tv.id, backup, text, speed)
            except tts.TtsError as err:
                raise MatCatError(f"Lời đọc cảnh {key}: {err.message}", err.detail) from None
            storage.save_bytes(stored, data)
        mp3 = folder / f"{key}.mp3"
        mp3.write_bytes(data)
        probe = subprocess.run(
            [find_tools().ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)],
            capture_output=True,
            text=True,
        )
        try:
            seconds = round(float(probe.stdout.strip()), 3)
        except ValueError:
            raise MatCatError(f"Lời đọc cảnh {key}: không đọc được file giọng", probe.stderr[-2000:]) from None
        lines.append({"scene": key, "key": stored, "seconds": seconds})
        parts.append(mp3)
    if not parts:
        raise MatCatError("Dữ liệu chưa có lời đọc nào")
    listing = folder / "voice.txt"
    listing.write_text("".join(f"file '{p.name}'\n" for p in parts), encoding="utf-8")
    whole = folder / "voice.wav"
    done = subprocess.run(
        [
            ffmpeg,
            "-v",
            "error",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(listing),
            "-ar",
            "44100",
            "-ac",
            "1",
            str(whole),
        ],
        capture_output=True,
        text=True,
        cwd=folder,
    )
    if done.returncode != 0 or not whole.is_file():
        raise MatCatError("Không ghép được các đoạn giọng", done.stderr[-2000:])
    old = tv.voice_key
    tv.voice_key = f"template-videos/{tv.id}/voice-{tv.script_version}-{whole.stat().st_size}.wav"
    storage.save_file(tv.voice_key, whole)
    if old and old != tv.voice_key:
        storage.delete(old)
    tv.timing_json, tv.final_key = lines, None


def run_step(
    db: DbSession,
    job: Job,
    tv: TemplateVideoJob,
    step: str,
    storage: DirectoryStorage,
    folder: Path,
    name: str,
    kind: ModuleType | None = None,
) -> str:
    """One step for mat_cat.run (which logs it and marks the video failed on error). `kind` is the template's module
    (default: this one); tier_list.py runs the same steps with its own tool, data and voice lines."""
    from .mat_cat import MatCatError, banned_of, check_message, run_render, settled

    kind = kind or sys.modules[__name__]
    timeouts = kind.TIMEOUTS

    script = tv.script_json
    if not script:
        raise MatCatError("Video chưa có dữ liệu")
    report = kind.validate(script, banned_of(db, tv))
    if report["errors"]:
        raise MatCatError("Dữ liệu chưa qua kiểm tra: " + check_message(report))
    data = folder / f"{name}.json"
    rendered = (
        kind._with_image_files(storage, tv, script, folder, logo=series_brand_logo(db, storage))
        if step != "voice"
        else script
    )
    data.write_text(json.dumps(rendered, ensure_ascii=False), encoding="utf-8")
    base = f"template-videos/{tv.id}"
    tool = kind.tool_dir()
    last = {"at": 0.0}

    def progress(fraction: float) -> None:
        if time.monotonic() - last["at"] < 2:
            return
        last["at"] = time.monotonic()
        db.execute(update(Job).where(Job.id == job.id).values(params={**job.params, "progress": round(fraction, 3)}))
        db.commit()

    if step == "voice":
        _make_voice(db, storage, tv, script, folder, kind.voice_pairs(script))
        tv.status, tv.error = settled(tv), None
        db.commit()
        return "Đã tạo giọng: " + ", ".join(f"{line['scene']} {line['seconds']:g}s" for line in tv.timing_json)

    voices = _voice_folder(storage, tv, folder) if step in ("stills", "final", "music") else None
    voice_args = ["--voice-dir", str(voices)] if voices else []
    music = _music_file(storage, tv, folder) if step in ("draft", "final", "music") else None
    music_args = ["--music", str(music)] if music else []

    if step == "music":
        return _remix(db, storage, tv, data, voice_args, music_args, folder, kind)

    if step == "stills":
        out = folder / "stills"
        output, code = run_render(
            [str(data), "--stills", "auto", "--out-dir", str(out), *voice_args], timeouts["stills"], folder=tool
        )
        files = STILL.findall(output)
        if code != 0 or not files:
            raise MatCatError("Không dựng được ảnh tĩnh", output[-3000:])
        stored = [
            {"t": float(t), "key": _store(storage, f"{base}/still-v{tv.script_version}-{n:02d}.jpg", Path(file))}
            for n, (t, file) in enumerate(files, start=1)
        ]
        timeline = _read(TIMELINE, output, {})
        timeline["layout"] = _read(LAYOUT, output, [])
        tv.stills, tv.timeline_json, tv.status, tv.error = stored, timeline, "stills_ready", None
        db.commit()
        return output[-3000:]

    if step == "final" and not voices:
        raise MatCatError("Video chưa có giọng đọc, hãy tạo giọng trước")
    if step in NODE_STEPS and render_nodes.enabled(db):
        _hand_off(db, storage, job, tv, step, script, voices, music, folder, kind)

    if step == "final":
        output, code = run_render([str(data), "--check", *voice_args], timeouts["stills"], folder=tool)
        blocking = [i for i in _read(LAYOUT, output, []) if i.get("level") == "blocking"]
        if code != 0 or blocking:
            detail = "\n".join(f"{i['scene']}: {i['issue']} «{i['text']}»" for i in blocking)
            raise MatCatError(
                "Bố cục chưa qua kiểm tra: " + (blocking[0]["issue"] if blocking else "lỗi khi kiểm"),
                detail or output[-3000:],
            )
        args = [str(data), "--out", str(folder / "final.mp4"), *voice_args, *music_args]
    else:  # draft: 540×960 without the voice, to watch the motion quickly
        args = [str(data), "--out", str(folder / "draft.mp4"), "--scale", "1", *music_args]
    out = folder / f"{step}.mp4"
    output, code = run_render(args, timeouts[step], progress, folder=tool)
    if code != 0 or not out.is_file():
        raise MatCatError("Dựng video không thành công", output[-3000:])
    timeline = _read(TIMELINE, output, None)
    if timeline is not None:
        tv.timeline_json = {**(tv.timeline_json or {}), **timeline}
    key = _store(storage, f"{base}/{step}-v{tv.script_version}.mp4", out)
    if step == "draft":
        tv.draft_key, tv.status = key, "rendered"
    else:
        tv.final_key, tv.status = key, "final_ready"
    tv.error = None
    noted = _rendered(kind, tv, step, out)
    db.commit()
    return output[-3000:] + noted


def _rendered(kind: ModuleType, tv: TemplateVideoJob, step: str, file: Path) -> str:
    """The template's look at a video just made, before it is said to be ready (Đại chiến VS measures it: template_qc.py);
    lines for the log."""
    hook = getattr(kind, "on_rendered", None)
    return f"\n{hook(tv, step, file)}" if hook else ""


# ---------- on a render machine (render_nodes.py) ----------
# With "render trên máy render" on, the draft and the final (the long renders) are packed for a machine: the data with
# its photos named `images/<name>`, the voice lines, and the tool folder (TOOL_FILES, without node_modules, which the
# machine installs once per tool version). The voice and the stills stay on the VPS: they are short or call ElevenLabs.

NODE_STEPS = ("draft", "final")
TOOL_FILES = ("render.mjs", "huyen_thoai.html", "cues.json", "schema.json", "package.json", "package-lock.json")
TOOL_FOLDERS = ("fonts", "sfx")
TOOL_SAMPLES = "data/*.png"  # the sample photos a data file may name (data/<name>.png)
STYLES_FOLDER = "video-styles"  # the style library, carried inside tool/ where render.mjs looks first


def tool_files() -> list[tuple[str, Path]]:
    """What a machine needs of the tool folder, as (name in the bundle's tool/, file)."""
    tool = tool_dir()
    found = [(name, tool / name) for name in TOOL_FILES]
    for folder in TOOL_FOLDERS:
        found += [(p.relative_to(tool).as_posix(), p) for p in sorted((tool / folder).rglob("*")) if p.is_file()]
    found += [(p.relative_to(tool).as_posix(), p) for p in sorted(tool.glob(TOOL_SAMPLES))]
    styles = styles_dir()
    if styles.is_dir():
        files = sorted(p for p in styles.rglob("*") if p.is_file() and p.name != "README.md")
        found += [(f"{STYLES_FOLDER}/{p.relative_to(styles).as_posix()}", p) for p in files]
    return found


def _hand_off(
    db: DbSession,
    storage: DirectoryStorage,
    job: Job,
    tv: TemplateVideoJob,
    step: str,
    script: dict,
    voices: Path | None,
    music: Path | None,
    folder: Path,
    kind: ModuleType | None = None,
) -> None:
    """Pack the step for a render machine and stop: the job stays running until the machine sends the MP4
    (routes_render_nodes.done → attach)."""
    from .mat_cat import MatCatError

    kind = kind or sys.modules[__name__]

    bundle = folder / "bundle"
    (bundle / "tool").mkdir(parents=True)
    read = []
    for name, file in kind.tool_files():
        if not file.is_file():
            raise MatCatError(f"Máy dựng thiếu tools/{kind.tool_dir().name}/{name}")
        target = bundle / "tool" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file, target)
        read.append((name, file.read_bytes()))
    data = kind._with_image_files(storage, tv, script, bundle, relative=True, logo=series_brand_logo(db, storage))
    (bundle / "data.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    if voices:
        shutil.copytree(voices, bundle / "voice")
    # Beside the data, so render.mjs finds it from there (an older machine passes the args as they are).
    music_args = []
    if music:
        shutil.copyfile(music, bundle / f"music{music.suffix}")
        music_args = ["--music", f"music{music.suffix}"]
    manifest = {
        "kind": "template",
        "template": kind.TEMPLATE_KEY,
        "step": step,
        "tv": tv.id,
        "version": tv.script_version,
        "tool_hash": render_nodes.tool_hash(read),
        "data": "data.json",
        "voice_dir": "voice" if voices else None,
        "check": step == "final",
        "args": (["--scale", "1"] if step == "draft" else []) + music_args,
        "timeout": kind.TIMEOUTS[step],
        "check_timeout": kind.TIMEOUTS["stills"],
    }
    render_nodes.pack(db, storage, job, manifest, bundle)
    raise render_nodes.HandedOff


def attach(
    db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, manifest: dict, made: Path, result: dict
) -> str:
    """A machine's MP4 saved as the draft or the final, as run_step does after its own render; the log line."""
    from .mat_cat import MatCatError

    if tv.script_version != manifest["version"]:
        raise MatCatError("Kịch bản đã đổi trong lúc chờ máy render, hãy dựng lại")
    step = manifest["step"]
    if isinstance(result.get("timeline"), dict):
        tv.timeline_json = {**(tv.timeline_json or {}), **result["timeline"]}
    key = _store(storage, f"template-videos/{tv.id}/{step}-v{tv.script_version}.mp4", made)
    if step == "draft":
        tv.draft_key, tv.status = key, "rendered"
    else:
        tv.final_key, tv.status = key, "final_ready"
    tv.error = None
    return str(result.get("log") or "")


# ---------- the episode's background music ----------


def _music_file(storage: DirectoryStorage, tv: TemplateVideoJob, folder: Path) -> Path | None:
    """The episode's music copied into the step's folder, or None for no music (the template has none of its own)."""
    from .mat_cat import MatCatError

    if not tv.music_key:
        return None
    if not storage.exists(tv.music_key):
        raise MatCatError("Nhạc nền của video đã bị xoá, hãy chọn lại nhạc hoặc bỏ nhạc")
    target = folder / f"music{Path(tv.music_key).suffix or '.mp3'}"
    storage.copy_to(tv.music_key, target)
    return target


def _remix(
    db: DbSession,
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    data: Path,
    voice_args: list[str],
    music_args: list[str],
    folder: Path,
    kind: ModuleType | None = None,
) -> str:
    """The draft and the final keep their frames and get the sound mixed again with the music now chosen: render.mjs
    --audio-only (the same sounds, voice ducking and −14 LUFS as a render), then FFmpeg copies the video stream."""
    from .mat_cat import MatCatError, run_render, settled

    kind = kind or sys.modules[__name__]
    done, logs = [], []
    for step, field in (("draft", "draft_key"), ("final", "final_key")):
        old = getattr(tv, field)
        if not old or not storage.exists(old):
            continue
        if step == "final" and not voice_args:
            raise MatCatError("Video chưa có giọng đọc, hãy tạo giọng trước")
        audio = folder / f"{step}-audio.wav"
        args = [str(data), "--audio-only", "--out", str(audio), *(voice_args if step == "final" else []), *music_args]
        output, code = run_render(args, kind.TIMEOUTS["stills"], folder=kind.tool_dir())
        logs.append(output[-1500:])
        if code != 0 or not audio.is_file():
            raise MatCatError("Không trộn lại được tiếng", output[-3000:])
        video, mixed = folder / f"{step}-old.mp4", folder / f"{step}-mixed.mp4"
        storage.copy_to(old, video)
        mux = subprocess.run(
            [
                find_tools().ffmpeg, "-v", "error", "-y", "-i", str(video), "-i", str(audio),
                "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                "-shortest", "-movflags", "+faststart", str(mixed),
            ],
            capture_output=True,
            text=True,
        )  # fmt: skip
        if mux.returncode != 0 or not mixed.is_file():
            raise MatCatError("Không ghép được tiếng mới vào video", mux.stderr[-2000:])
        # A new name each time, so the page and the browser's cache never play the old sound.
        key = f"template-videos/{tv.id}/{step}-v{tv.script_version}-{uuid.uuid4().hex[:8]}.mp4"
        _store(storage, key, mixed)
        setattr(tv, field, key)
        logs.append(_rendered(kind, tv, step, mixed))
        storage.delete(old)
        done.append("bản nháp" if step == "draft" else "bản cuối")
    if not done:
        raise MatCatError("Chưa có bản nháp hay bản cuối để trộn lại tiếng")
    tv.status, tv.error = settled(tv), None
    db.commit()
    return f"Đã trộn lại tiếng {' và '.join(done)} với {tv.music_name or 'không có nhạc nền'}\n" + "\n".join(logs)


def set_music(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, track: MusicTrack | None) -> None:
    """The episode's music: a copy of the library track (editing or deleting it later never changes the video), or
    None for the template's own music. The caller checks the track may be used (music_claims) and queues the remix."""
    old = tv.music_key
    if track is None:
        tv.music_key, tv.music_name = None, None
    else:
        tv.music_key = f"template-videos/{tv.id}/music-{track.id}-{uuid.uuid4().hex[:6]}.mp3"
        tv.music_name = track.name[:200]
        storage.save_file(tv.music_key, storage.path(track.storage_key))
    if old and old != tv.music_key:
        storage.delete(old)


def _store(storage: DirectoryStorage, key: str, source: Path) -> str:
    storage.save_file(key, source)
    return key


def remove_leftovers(name: str) -> None:
    """render.mjs keeps nothing in its folder when given --out and --out-dir; nothing to clean."""
