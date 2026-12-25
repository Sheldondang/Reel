"""The "Giải đáp: đọc tên" template of "Video mẫu" (docs/decisions/2026-12-26-giai-dap-ten-template.md).

How to read a chip's name: one letter of it and what it can cost, then the name split in four (tier, generation, model,
suffix), a famous trap, the same reading of another brand's chip, a recap, a question back. Nine fixed scenes drawn by
`tools/video-giai-dap-ten`, the look and the `|` phrases of Giải đáp. The steps are huyen_thoai_3d's.
"""

import json
import re
import sys
from collections.abc import Callable
from functools import cache
from pathlib import Path

from sqlalchemy.orm import Session as DbSession

from . import config, huyen_thoai_3d
from .claude import ClaudeError, ScriptOutputError, json_object
from .giai_dap import CAPTION_CHARS, MARKS, spoken
from .huyen_thoai_3d import (  # the parts that do not depend on the template
    ImageError,
    attach,
    image_file,
    issue,
    keep_image,
    set_music,
)
from .models import Job, KnowledgeTopic, TemplateVideoJob
from .script_rules import DEFAULT_BANNED_WORDS, banned_hits
from .storage import DirectoryStorage

__all__ = ["ImageError", "attach", "keep_image", "set_music"]

TEMPLATE_KEY = "giai-dap-ten"
TEMPLATE_NAME = "Giải đáp: đọc tên"
DESCRIPTION = (
    "Mổ xẻ tên một con chip thành 4 cụm: hạng, đời, bậc, đuôi. Mở đầu đánh vào một chữ trong tên, giải nghĩa từng cụm, "
    "cú lừa hay gặp, đọc thử một con hãng khác, rồi hỏi người xem đang xài con gì. Phụ đề chạy theo giọng."
)
TAGS = ["PC", "Hỏi đáp", "Kiến thức"]

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
UPLOAD_VOICE = False  # one voice line per scene, read by the Studio
DEFAULT_VOICE = {"voice_id": "vieneu:tri-phuong", "voice_speed": 1.3}
DEFAULT_MUSIC = "Nhạc GG Setup"
COVER = ("hook", 1.1)  # template_kinds.cover_second: the question over the chip's photo, before the screen goes black
TIMEOUTS = {"stills": 240, "voice": 300, "draft": 1200, "final": 1800}
EXAMPLE = "i5-14400f-9800x3d.json"

# The same numbers as tools/video-giai-dap-ten/config.js; a test keeps them equal.
SCENES = ("hook", "a1", "a2", "a3", "trap", "b1", "b2", "recap", "poll")
SCENE_NAMES = (
    "Mở đầu",
    "Hạng",
    "Đời và bậc",
    "Đuôi",
    "Cú lừa",
    "Con thứ hai",
    "Đuôi con thứ hai",
    "Tổng kết",
    "Câu hỏi",
)
BASE_SECONDS = (4.2, 5, 5, 5, 5, 5, 5, 5, 4)
LEAD, TAIL = 0.12, 0.3
TURNS = SCENES[:-1]  # every scene but the closing question has a "||" phrase, on which the picture turns
SYLLABLES_PER_SECOND = 4.5  # at speed 1, for the length estimate before the voice exists
LONG_SECONDS, MAX_SECONDS = 85, 110  # estimated at speed 1; the aim is 50–65 s as read
CHIPS = ("a", "b")


def tool_dir() -> Path:
    """The folder with render.mjs: GIAIDAPTEN_DIR, or tools/video-giai-dap-ten of the repository."""
    raw = config.read_env("GIAIDAPTEN_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-giai-dap-ten"


@cache
def _schema(folder: Path) -> dict:
    return json.loads((folder / "schema.json").read_text(encoding="utf-8"))


def schema() -> dict:
    return _schema(tool_dir())


def sample_file(name: str) -> Path | None:
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


# ---------- pictures: the two chips (cut-outs) ----------


def _with_image_files(
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    script: dict,
    folder: Path,
    relative: bool = False,
) -> dict:
    """The data for render.mjs: every picture is a file of the video, named by its absolute path, or `images/<name>`
    (beside the data file) for a render machine's bundle."""
    from .mat_cat import MatCatError

    out = json.loads(json.dumps(script))

    def put(source: Path, name: str) -> str:
        target = folder / "images" / name
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source.read_bytes())
        return f"images/{name}" if relative else str(target.resolve())

    for path in CHIPS:
        owner = out.get(path)
        if not isinstance(owner, dict) or not owner.get("image"):
            continue
        source = image_file(storage, tv, owner["image"])
        if source is None:
            raise MatCatError(f"{_where(path)}: ảnh đã bị xoá, hãy chọn lại ảnh")
        owner["image"] = put(source, source.name)
    return out


# ---------- the data: checks ----------

NAMES = {
    "episode": "Số tập",
    "question": "Câu mở đầu",
    "a": "Con chip mổ xẻ",
    "b": "Con chip thứ hai",
    "parts": "Cụm",
    "labels": "Nhãn cụm",
    "rank": "Hạng",
    "gen": "Đời",
    "sku": "Bậc",
    "tail": "Đuôi",
    "trap": "Cú lừa",
    "old": "Con đời cũ",
    "new": "Con đời mới",
    "pair": "Con thứ hai",
    "stack": "Đuôi con thứ hai",
    "recap": "Tổng kết",
    "poll": "Câu kết",
    "pick": "Ô đang nói",
    "list": "Các ô",
    "steps": "Các hạng",
    "others": "Các đuôi khác",
    "rows": "Dòng",
    "value": "Điểm",
    "sources": "Nguồn",
    "captions": "Phụ đề",
    "voice": "Lời đọc",
    "name": "Tên",
    "image": "Ảnh",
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


def _dict(node: object, key: str) -> dict:
    value = node.get(key) if isinstance(node, dict) else None
    return value if isinstance(value, dict) else {}


def _chip_checks(script: dict) -> list[dict]:
    found: list[dict] = []
    for key in CHIPS:
        ref = str(_dict(script, key).get("image") or "")
        if ref and not ref.endswith(".png"):
            message = f"{_where(key)}: ảnh sản phẩm phải là PNG nền trong"
            found.append(issue("not_cut_out", message, f"{key}.image"))
    for key, cells in (("rank", "steps"), ("gen", "list"), ("sku", "list")):
        block = _dict(script, key)
        shown, pick = block.get(cells), block.get("pick")
        if isinstance(shown, list) and isinstance(pick, int) and pick > len(shown):
            message = f"{_where(key)}: chỉ có {len(shown)} ô, không có ô thứ {pick}"
            found.append(issue("no_cell", message, f"{key}.pick"))
    trap = _dict(script, "trap")
    old, new = _dict(trap, "old").get("value"), _dict(trap, "new").get("value")
    if isinstance(old, int) and isinstance(new, int) and new <= old:
        message = "Cú lừa: con đời mới phải có điểm cao hơn con đời cũ, nếu không cảnh này nói sai"
        found.append(issue("no_gain", message, "trap.new.value"))
    return found


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save, `warnings` are shown and do not. Text that would leave the frame is found by the render's own
    layout check, which runs with the stills and before the final."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    errors += _chip_checks(script)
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
    parts, labels = _lines(_dict(script, "a"), "parts"), _lines(script, "labels")
    rows = _lines(_dict(script, "recap"), "rows")
    lines = [f"👉 {part}: {label.lower()}, {row}" for part, label, row in zip(parts, labels, rows, strict=False)]
    hint = _dict(script, "poll").get("hint") or ""
    return "\n".join([f"🔥 {_question(script)}", *lines, f"Anh em đang xài con chip gì? {hint}."])


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = (tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8")
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Giải đáp: đọc tên" của nhóm "{topic.name}": video dọc khoảng 60 giây chỉ cách đọc tên
một con chip (hoặc card, main, RAM) bằng cách tách tên thành 4 cụm. Hình do code dựng sẵn; bạn chỉ điền dữ liệu, không viết code.

Con cần đọc tên / số đo / nguồn / ghi chú: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

SỐ LIỆU: chỉ dùng số và ý nghĩa tên có trong phần ghi chú ở trên, ưu tiên trang của hãng; ghi vào "trap.note" và "sources".
Không đoán. Quy ước tên khác nhau giữa máy bàn và laptop, giữa các đời thì nói rõ ở "recap.note".

CHÍN CẢNH, đúng thứ tự: mở đầu; hạng; đời rồi bậc; đuôi; cú lừa (tên oai mà thua); con thứ hai đọc y như vậy; đuôi của con
thứ hai; tổng kết 4 cụm; hỏi người xem đang xài con gì.
MỞ ĐẦU là quan trọng nhất: câu đầu nói ngay HẬU QUẢ của một chữ trong tên (đen màn, mất tiền, mua nhầm), có thật, không chào hỏi.

LỜI ĐỌC: "voice" 9 đoạn. Xưng "mình", gọi "anh em", hài nhưng đủ ý, câu nối nhau tự nhiên. Viết đúng như cần đọc: số viết
thành chữ, tiếng Anh phiên âm (chip = chíp, i5 = i năm, F = ép phờ, K = ca, card = cạc, game = ghêm, AMD = A em đê, Ryzen = Rai dần).
CHIA CỤM: đặt "|" giữa các cụm, sau dấu phẩy hoặc dấu chấm khi được. Đoạn 2 đến 8 có đúng 4 cụm vì hình đổi theo từng cụm.
Đúng một dấu "||" trong mỗi đoạn (trừ đoạn 9), ngay trước cụm trùng lúc hình đổi.
PHỤ ĐỀ: "captions" 9 đoạn, cùng số cụm với lời đọc, chỉ dùng "|", viết bình thường (i5-14400F), mỗi cụm tối đa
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
    "giai_dap_ten.html",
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
