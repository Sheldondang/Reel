"""The "Giải đáp" template of "Video mẫu" (docs/decisions/2026-12-23-giai-dap-template.md).

One question about a CPU and a graphics card, answered with measured numbers: the question, why one part waits for the
other, two games measured with two CPUs, a cheaper card on the scales, the higher resolution, a check the viewer can do at
home, the answer for each screen, a question back. Nine fixed scenes drawn by `tools/video-giai-dap` (HTML in headless
Chrome, no 3D). The steps are huyen_thoai_3d's, which take the template's module as a parameter.
"""

import json
import re
import sys
from collections.abc import Callable
from functools import cache
from pathlib import Path

from sqlalchemy.orm import Session as DbSession

from . import config, huyen_thoai_3d, rap_pc
from .claude import ClaudeError, ScriptOutputError, json_object
from .huyen_thoai_3d import (  # the parts that do not depend on the template
    ImageError,
    attach,
    image_file,
    issue,
    png_problem,
    set_music,
)
from .models import Job, KnowledgeTopic, MediaItem, TemplateVideoJob
from .script_rules import DEFAULT_BANNED_WORDS, banned_hits
from .storage import DirectoryStorage

__all__ = ["ImageError", "attach", "keep_image", "set_music"]

TEMPLATE_KEY = "giai-dap"
TEMPLATE_NAME = "Giải đáp Build PC"
DESCRIPTION = (
    "Trả lời một câu hỏi về cặp CPU và card bằng số đo thật: khung câu hỏi, vì sao nghẽn, FPS tụt ở 2 game, cán cân với "
    "card rẻ hơn, màn hình lớn hơn, cách tự kiểm tra máy, kết luận và câu hỏi. Phụ đề chạy theo giọng, tiếng động nhẹ."
)
TAGS = ["PC", "Hỏi đáp", "Số đo"]

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
UPLOAD_VOICE = False  # one voice line per scene, read by the Studio
COVER = ("hook", 3.0)  # template_kinds.cover_second: the question card with the two products under it
TIMEOUTS = {"stills": 240, "voice": 300, "draft": 1200, "final": 1800}
EXAMPLE = "ryzen-5600-rtx-5070.json"

# The same numbers as tools/video-giai-dap/config.js; a test keeps them equal.
SCENES = ("hook", "how", "test1", "test2", "twist", "wide", "tip", "verdict", "poll")
SCENE_NAMES = (
    "Mở đầu",
    "Vì sao nghẽn",
    "Game 1",
    "Game 2",
    "Cán cân",
    "Màn lớn hơn",
    "Tự kiểm tra",
    "Kết luận",
    "Câu hỏi",
)
BASE_SECONDS = (4.2, 5, 5.5, 4.6, 5, 5.5, 5, 4.5, 4)
LEAD, TAIL = 0.2, 0.35
# "|" splits a voice line and its caption into the same phrases; "||" is the phrase that lands on the scene's turn (the
# number drops, the scales settle, the stamp). tools/video-giai-dap/sync.mjs finds the moments. Marks are never read out.
MARKS = re.compile(r"\|+")
TURNS = SCENES[:-1]  # every scene but the closing question has one
SYLLABLES_PER_SECOND = 4.5  # at speed 1, for the length estimate before the voice exists
LONG_SECONDS, MAX_SECONDS = 85, 110  # estimated at speed 1; the aim is 50–65 s as read
CAPTION_CHARS = 34  # one phrase of a caption on one line
PRODUCTS = ("cpu", "card", "cpu_ref", "rival")


def tool_dir() -> Path:
    """The folder with render.mjs: GIAIDAP_DIR, or tools/video-giai-dap of the repository."""
    raw = config.read_env("GIAIDAP_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-giai-dap"


@cache
def _schema(folder: Path) -> dict:
    return json.loads((folder / "schema.json").read_text(encoding="utf-8"))


def schema() -> dict:
    return _schema(tool_dir())


def sample_file(name: str) -> Path | None:
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


# ---------- pictures: the products (cut-outs) and the two games (whole pictures) ----------


def _pictures(script: dict) -> list[tuple[dict, str, str]]:
    """(the object that may have an `image`, its path in the data, "product" or "game")."""
    found = [(script.get(key), key, "product") for key in PRODUCTS]
    tests = script.get("tests") if isinstance(script.get("tests"), list) else []
    found += [(test, f"tests[{n}]", "game") for n, test in enumerate(tests)]
    return [(owner, path, kind) for owner, path, kind in found if isinstance(owner, dict)]


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a photo of Kho tư liệu for this video: a cut-out PNG stays as it is (a product), any other photo becomes a
    JPEG (a game's picture). `validate` refuses a JPEG where a product goes."""
    item = db.get(MediaItem, media_id)
    there = item is not None and item.kind == "photo" and storage.exists(item.storage_key)
    cut_out = there and png_problem(storage.path(item.storage_key).read_bytes()) is None
    return (huyen_thoai_3d if cut_out else rap_pc).keep_image(db, storage, tv, media_id)


def _with_image_files(
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    script: dict,
    folder: Path,
    relative: bool = False,
    logo: Path | None = None,
) -> dict:
    """The data for render.mjs: every picture is a file of the video, named by its absolute path, or `images/<name>`
    (beside the data file) for a render machine's bundle."""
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
    for owner, path, _ in _pictures(out):
        if not owner.get("image"):
            continue
        source = image_file(storage, tv, owner["image"])
        if source is None:
            raise MatCatError(f"{_where(path)}: ảnh đã bị xoá, hãy chọn lại ảnh")
        owner["image"] = put(source, source.name)
    return out


# ---------- the data: checks ----------

NAMES = {
    "episode": "Số tập",
    "chip": "Nhãn câu hỏi",
    "question": "Câu hỏi",
    "cpu": "CPU đang hỏi",
    "card": "Card đang hỏi",
    "cpu_ref": "CPU mạnh để so",
    "rival": "Card rẻ hơn",
    "how": "Vì sao nghẽn",
    "tests": "Game",
    "tests_note": "Dòng nguồn 2 game",
    "twist": "Cán cân",
    "wide": "Màn lớn hơn",
    "tip": "Tự kiểm tra",
    "verdicts": "Kết luận",
    "poll": "Câu kết",
    "sources": "Nguồn",
    "captions": "Phụ đề",
    "voice": "Lời đọc",
    "name": "Tên",
    "image": "Ảnh",
    "game": "Tên game",
    "ref": "FPS với CPU mạnh",
    "value": "FPS với CPU đang hỏi",
    "url": "Link",
}


def _where(path: str) -> str:
    words: list[str] = []
    for word, index in re.findall(r"([A-Za-z_0-9]+)|\[(\d+)\]", path):
        if word:
            words.append(NAMES.get(word, word))
        elif words:
            words[-1] += f" {int(index) + 1}"
    return f"{' › '.join(words)} ({path})"


def _texts(node: object, path: str = "") -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words (not the sources or the pictures)."""
    if isinstance(node, str):
        return [(path, node)]
    if isinstance(node, list):
        return [hit for n, value in enumerate(node) for hit in _texts(value, f"{path}[{n}]")]
    if isinstance(node, dict):
        rows = [(key, value) for key, value in node.items() if key not in ("sources", "image", "series")]
        return [hit for key, value in rows for hit in _texts(value, f"{path}.{key}" if path else key)]
    return []


def _lines(script: dict, key: str) -> list[str]:
    value = script.get(key)
    return [str(line) for line in value] if isinstance(value, list) else []


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length estimated at speed 1: its base, longer when its voice line needs it."""
    lines = _lines(script, "voice")
    out = []
    for n, base in enumerate(BASE_SECONDS):
        words = len(spoken(lines[n]).split()) if n < len(lines) else 0
        out.append(round(max(base, LEAD + words / SYLLABLES_PER_SECOND + TAIL), 2) if words else base)
    return out


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save, `warnings` are shown and do not. Text that would leave the frame is found by the render's own
    layout check, which runs with the stills and before the final."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    for owner, path, kind in _pictures(script):
        ref = str(owner.get("image") or "")
        if kind == "product" and ref and not ref.endswith(".png"):
            errors.append(issue("not_cut_out", f"{_where(path)}: ảnh sản phẩm phải là PNG nền trong", f"{path}.image"))
        if kind == "game" and ref and not owner.get("credit"):
            warnings.append(issue("image_credit", f"{_where(path)}: chưa ghi nguồn ảnh game", f"{path}.credit"))
        ahead, own = owner.get("ref"), owner.get("value")
        if kind == "game" and isinstance(ahead, int) and isinstance(own, int) and own >= ahead:
            message = f"{_where(path)}: FPS với CPU đang hỏi phải thấp hơn FPS với CPU mạnh"
            errors.append(issue("no_drop", message, f"{path}.value"))
    for n, source in enumerate(script.get("sources") if isinstance(script.get("sources"), list) else []):
        if isinstance(source, dict) and source.get("url") and not str(source["url"]).startswith("https://"):
            errors.append(issue("source_url", f"Nguồn {n + 1}: link phải bắt đầu bằng https://", f"sources[{n}].url"))
    voice, captions = _lines(script, "voice"), _lines(script, "captions")
    for n, (key, name) in enumerate(zip(SCENES, SCENE_NAMES, strict=True)):
        line = voice[n] if n < len(voice) else ""
        caption = captions[n] if n < len(captions) else ""
        read, shown = ([p.strip() for p in MARKS.split(text)] for text in (line, caption))
        if len(read) != len(shown) or not all(read) or not all(shown):
            message = f"{name}: lời đọc có {len(read)} cụm, phụ đề có {len(shown)} cụm; hai bên phải bằng nhau, không để cụm trống"
            errors.append(issue("phrases", message, f"captions[{n}]"))
        for phrase in shown:
            if len(phrase) > CAPTION_CHARS:
                message = f"Phụ đề {name}: cụm «{phrase}» dài {len(phrase)} ký tự, tối đa {CAPTION_CHARS}"
                errors.append(issue("caption_phrase", message, f"captions[{n}]"))
        if (line.count("||") == 1) != (key in TURNS) or "|||" in line:
            want = "cần đúng một dấu ||" if key in TURNS else "không dùng dấu ||"
            message = f"Lời đọc {name}: {want} (trước cụm trùng lúc hình đổi)"
            warnings.append(issue("voice_turn", message, f"voice[{n}]"))
        if re.search(r"\d", line):
            warnings.append(issue("spoken_digits", f"Lời đọc {name}: có chữ số, nên viết theo cách đọc", f"voice[{n}]"))
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for path, text in _texts(script):
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > LONG_SECONDS:
        found = issue("too_long", f"Video ước tính {seconds:.0f} giây ở tốc độ 1, nên rút lời đọc", "voice")
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def spoken(line: str) -> str:
    """A voice line as it is read: without the marks that tie it to the picture."""
    return " ".join(MARKS.sub(" ", line).split())


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(scene key, line) of each scene: what the voice step reads."""
    pairs = zip(SCENES, _lines(script, "voice"), strict=False)
    return [(key, spoken(line)) for key, line in pairs if spoken(line)]


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def item_count(script: dict) -> int:
    return len(voice_lines(script))


def _question(script: dict) -> str:
    return " ".join(line.strip() for line in _lines(script, "question"))


def title_of(script: dict) -> str:
    episode = script.get("episode")
    number = f" #{episode:02d}" if isinstance(episode, int) else ""
    return f"GIẢI ĐÁP{number} | {_question(script)}"


def caption_of(script: dict) -> str:
    verdicts = script.get("verdicts") if isinstance(script.get("verdicts"), list) else []
    rows = [f"✅ {v.get('where')}: {v.get('label')}. {v.get('note')}." for v in verdicts if isinstance(v, dict)]
    return "\n".join([f"🔥 {_question(script)}", *rows, "Anh em đang dùng cặp CPU và card nào? Bình luận nhé."])


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = (tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8")
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Giải đáp Build PC" của nhóm "{topic.name}": video dọc khoảng 60 giây trả lời một câu
hỏi về cặp CPU và card đồ họa bằng số đo thật. Hình do code dựng sẵn; bạn chỉ điền dữ liệu, không viết code.

Câu hỏi / số đo / nguồn / ghi chú: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

SỐ LIỆU: chỉ dùng số có trong phần ghi chú ở trên, kèm trang đo, ngày đăng và độ phân giải; ghi vào "tests_note",
"twist.note", "wide.note" và "sources". Không đoán số, không dùng phần trăm của các trang tính nghẽn cổ chai. Số đo dùng
card hay CPU khác với câu hỏi thì nói rõ trong lời đọc và dòng nguồn. "ref" là FPS với CPU mạnh, "value" với CPU đang hỏi.

CHÍN CẢNH, đúng thứ tự: câu hỏi; vì sao linh kiện này phải chờ linh kiện kia; game 1; game 2; so với card rẻ hơn; màn độ
phân giải cao hơn; cách người xem tự kiểm tra máy mình; kết luận cho từng loại màn; câu hỏi ngược lại người xem.

LỜI ĐỌC: "voice" 9 đoạn. Xưng "mình", gọi "anh em", giọng báo công nghệ: nêu ý chính trước rồi giải thích, câu ngắn, nói rõ
giới hạn của số đo. Viết đúng như cần đọc: số viết thành chữ, tiếng Anh phiên âm (CPU = xi pi u, card = cạc, game = gêm,
FPS = ép pê ét, RTX = rờ tê ích, RX = rờ ích, Ryzen = Rai dần, Full HD = phun hát đê, 2K = hai ca).
CHIA CỤM: đặt "|" giữa các cụm, sau dấu phẩy hoặc dấu chấm khi được để giọng nghỉ. Đúng một dấu "||" trong mỗi đoạn (trừ
đoạn 9), ngay trước cụm trùng lúc hình đổi: số tụt, cán cân đứng yên, đóng dấu, nửa sau của kết luận.
PHỤ ĐỀ: "captions" 9 đoạn, cùng số cụm với lời đọc, chỉ dùng "|", viết bình thường (Ryzen 5 5600, 133), mỗi cụm tối đa
{CAPTION_CHARS} ký tự.

Không điền "image", người làm video tự chọn ảnh. CẤM: "đỉnh cao", "vượt trội", "siêu phẩm", "không chỉ… mà còn", nói giá.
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
    "giai_dap.html",
    "config.js",
    "sync.mjs",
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
