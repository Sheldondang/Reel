"""The "Đại chiến VS" template of "Video mẫu" (docs/decisions/2026-12-23-dai-chien-vs-template.md, brief
docs/briefs/dai-chien-vs.md).

Two products as two camps of two colours, split by a bolt of lightning, take turns to taunt each other; every taunt has
its figures as bars and its source. No score and no winner: it ends on a question for the comments. Drawn by code:
`tools/video-dai-chien-vs` (scene.js with three.js in headless Chrome, and render.mjs). The steps are huyen_thoai_3d's,
which take the template's module as a parameter; the two QC rounds are template_qc's.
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

TEMPLATE_KEY = "dai-chien-vs"
TEMPLATE_NAME = "Đại chiến VS"
DESCRIPTION = (
    "Hai sản phẩm chia hai phe hai màu, thay nhau tung câu khịa kèm thanh số liệu có nguồn, sét lấn qua lấn lại. Không "
    "chấm điểm, kết bằng câu hỏi cho người xem cãi tiếp. Dài 35–45 giây."
)
TAGS = ["PC", "3D", "So sánh"]
BUILD_MODES = ["code"]  # no AI pictures: they get the model, the logo and the figures wrong (brief, section 1)

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True
OWN_MUSIC = True  # the template has a beat of its own; a track of Thư viện nhạc replaces it
UPLOAD_VOICE = False  # one voice line per scene, read by the Studio
COVER = ("hook", 2.8)  # template_kinds.cover_second: both products and the board with the conflict
# Without a graphics card a frame takes about 0.8 s on 2 cores (two Chromes draw in parallel).
TIMEOUTS = {"stills": 240, "voice": 300, "draft": 1500, "final": 3000}
EXAMPLE = "amd-vs-rtx.json"
QC_ROUNDS = (
    (
        "Kịch bản và ảnh tĩnh",
        (
            "Câu khịa làm mình muốn cãi, câu sau bẻ được câu trước",
            "Mở link nguồn ra thấy đúng từng con số trên thanh",
            "Ảnh đúng mẫu, đúng phiên bản sản phẩm",
            "Ảnh tĩnh mỗi cảnh: chữ rõ, không đè lên sản phẩm",
        ),
    ),
    (
        "Hình và tiếng của bản cuối",
        (
            "2 giây đầu giữ được mình lại",
            "Hình khớp lời đọc, thanh chạy đúng lúc đọc số",
            "Nghe bằng loa điện thoại: giọng rõ hơn nhạc, phát âm đúng",
            "Tắt tiếng vẫn hiểu nội dung",
        ),
    ),
)

# The same numbers as tools/video-dai-chien-vs/config.js; a test keeps them equal.
BASE_SECONDS = {"hook": 3.6, "turn": 4.4, "end": 4.8}
LEAD, TAIL = 0.15, 0.25
SYLLABLES_PER_SECOND = 4.5  # as tier_list.py, for the length estimate before the voice exists
LONG_SECONDS, MAX_SECONDS = 55, 70  # the finished video must be 30–60 s (template_qc.SECONDS); the estimate is rough
PRICE_DAYS = 2  # a price older than this must be looked up again
PRICE = "giá"
VIETNAM = ZoneInfo("Asia/Ho_Chi_Minh")
SIDES = ("a", "b")
FACES = ("front", "back")


def tool_dir() -> Path:
    """The folder with render.mjs: DAICHIEN_DIR, or tools/video-dai-chien-vs of the repository."""
    raw = config.read_env("DAICHIEN_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-dai-chien-vs"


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


# ---------- the two products' photos (teams.a|b.front, .back) ----------

CANVAS = 1600  # the page draws a photo as an 800×800 square; fans are given in those 800
FIT = (1490, 1120)  # the product's room in it: its width sets the size, a tall one keeps clear of the text
_SAMPLE = re.compile(r"^data/[\w.-]+\.webp$")


def normalized(
    picture: Image.Image, canvas: tuple[int, int] = (CANVAS, CANVAS), fit: tuple[int, int] = FIT
) -> Image.Image:
    """The cut-out product centred on a transparent canvas, always at the same size, so products side by side look
    balanced (also Deal tuần's, with its own canvas)."""
    picture = picture.convert("RGBA")
    box = picture.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if box is None or box == (0, 0, *picture.size) and picture.getchannel("A").getextrema()[0] > 250:
        raise ImageError("Ảnh không có nền trong: hãy dùng ảnh PNG đã tách nền")
    cut = picture.crop(box)
    scale = min(fit[0] / cut.width, fit[1] / cut.height)
    cut = cut.resize((max(1, round(cut.width * scale)), max(1, round(cut.height * scale))), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", canvas)
    out.paste(cut, ((canvas[0] - cut.width) // 2, (canvas[1] - cut.height) // 2))
    return out


def keep_image(db: DbSession, storage: DirectoryStorage, tv: TemplateVideoJob, media_id: int) -> str:
    """Copies a cut-out photo of Kho tư liệu for this video, centred and sized, and returns its reference."""
    item = db.get(MediaItem, media_id)
    if item is None or item.kind != "photo" or not storage.exists(item.storage_key):
        raise ImageError("Không thấy ảnh này trong Kho tư liệu", 404)
    try:
        with Image.open(storage.path(item.storage_key)) as opened:
            picture = normalized(ImageOps.exif_transpose(opened))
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
    for side in SIDES:
        team = out["teams"][side]
        for face in FACES:
            if face not in team:
                continue
            source = image_file(storage, tv, team[face])
            if source is None:
                raise MatCatError(f"{_where(f'teams.{side}.{face}')}: ảnh đã bị xoá, hãy chọn lại ảnh")
            team[face] = put(source, f"{side}_{face}{source.suffix}")
    return out


# ---------- QC round 1: the data's checks ----------

NAMES = {
    "episode": "Số tập",
    "title": "Tiêu đề",
    "teams": "Phe",
    "color": "Bộ màu",
    "name": "Tên",
    "tag": "Nhãn phe",
    "camp": "Tên phe ở cảnh kết",
    "front": "Ảnh mặt trước",
    "back": "Ảnh mặt sau",
    "fans": "Quạt",
    "hook": "Mở đầu",
    "turns": "Lượt",
    "end": "Kết",
    "side": "Phe nói",
    "line1": "Dòng 1",
    "line2": "Dòng 2",
    "bars": "Thanh",
    "label": "Tên chỉ số",
    "unit": "Đơn vị",
    "badge1": "Huy hiệu dòng nhỏ",
    "badge2": "Huy hiệu dòng lớn",
    "source": "Dòng nguồn",
    "seconds": "Số giây",
    "voice": "Lời đọc",
    "sources": "Nguồn",
    "what": "Lấy số liệu gì",
    "url": "Link",
    "checked": "Ngày kiểm",
    "a": "A",
    "b": "B",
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


def _dicts(value: object, key: str) -> list[dict]:
    found = value.get(key) if isinstance(value, dict) else None
    return [x for x in found if isinstance(x, dict)] if isinstance(found, list) else []


def _scenes(script: dict) -> list[tuple[str, str, str, dict]]:
    """(scene key, kind of scene, path, its data) in order: hook, t1..tn, end."""
    turns = [(f"t{n}", "turn", f"turns[{n - 1}]", turn) for n, turn in enumerate(_dicts(script, "turns"), start=1)]
    return [("hook", "hook", "hook", _dict(script, "hook")), *turns, ("end", "end", "end", _dict(script, "end"))]


def scene_seconds(script: dict) -> list[float]:
    """Each scene's length before the voice exists: its own, longer when reading its line should take longer."""
    out = []
    for _, kind, _, scene in _scenes(script):
        given = scene.get("seconds")
        base = given if isinstance(given, int | float) and not isinstance(given, bool) else BASE_SECONDS[kind]
        read = len(str(scene.get("voice") or "").split()) / SYLLABLES_PER_SECOND
        out.append(round(max(base, LEAD + read + TAIL), 2))
    return out


def _is_price(text: object) -> bool:
    return str(text or "").strip().lower().startswith(PRICE)


def _debate_checks(script: dict, errors: list[dict], warnings: list[dict]) -> None:
    """The two camps must be able to argue: different colours, turns shared, and each really ahead in something."""
    teams = _dict(script, "teams")
    colors = [_dict(teams, side).get("color") for side in SIDES]
    if colors[0] and colors[0] == colors[1]:
        errors.append(issue("same_color", "Hai phe đang trùng bộ màu, hãy chọn hai màu khác nhau", "teams.b.color"))
    turns = _dicts(script, "turns")
    spoke = [turn.get("side") for turn in turns]
    counts = [spoke.count(side) for side in SIDES]
    if min(counts) < 2 or abs(counts[0] - counts[1]) > 1:
        errors.append(
            issue("turns_uneven", f"Lượt nói lệch: phe A {counts[0]}, phe B {counts[1]}; chênh tối đa 1", "turns")
        )
    for n in range(1, len(spoke)):
        if spoke[n] == spoke[n - 1]:
            warnings.append(
                issue("same_side_twice", f"Lượt {n} và {n + 1} cùng một phe nói liền nhau", f"turns[{n}].side")
            )
    ahead = {side: 0 for side in SIDES}
    priced = False
    for turn in turns:
        for bar in _dicts(turn, "bars"):
            if _is_price(bar.get("label")):
                priced = True
                continue
            values = [bar.get(side) for side in SIDES]
            if any(isinstance(v, bool) or not isinstance(v, int | float) for v in values) or values[0] == values[1]:
                continue
            ahead["a" if (values[0] > values[1]) != (bar.get("low_wins") is True) else "b"] += 1
    if turns and not all(ahead.values()):
        loser = "A" if not ahead["a"] else "B"
        errors.append(
            issue(
                "one_sided", f"Phe {loser} không hơn ở chỉ số nào ngoài giá, không còn gì để cãi: thêm chỉ số", "turns"
            )
        )
    if priced and not any(_is_price(s.get("what")) for s in _dicts(script, "sources")):
        errors.append(
            issue("price_source", "Có thanh Giá mà chưa có nguồn giá: thêm nguồn tên bắt đầu bằng “Giá”", "sources")
        )


def _source_checks(script: dict, errors: list[dict], warnings: list[dict]) -> None:
    for n, source in enumerate(_dicts(script, "sources")):
        what, url, checked = (str(source.get(k) or "").strip() for k in ("what", "url", "checked"))
        if url and not url.startswith("https://"):
            errors.append(issue("source_url", f"Nguồn {n + 1}: link phải bắt đầu bằng https://", f"sources[{n}].url"))
        if "dẫn lại" in what.lower():
            warnings.append(
                issue("second_hand", f"Nguồn {n + 1} là bài dẫn lại, nên mở và ghi bài gốc", f"sources[{n}].url")
            )
        day = None
        if checked:
            try:
                day = date.fromisoformat(checked)
            except ValueError:
                errors.append(
                    issue("checked_date", f"Nguồn {n + 1}: ngày kiểm viết dạng 2026-12-23", f"sources[{n}].checked")
                )
                continue
        if not _is_price(what):
            continue
        if day is None:
            errors.append(issue("price_unchecked", f"{what}: chưa ghi ngày kiểm giá", f"sources[{n}].checked"))
        elif not 0 <= (today() - day).days <= PRICE_DAYS:
            errors.append(
                issue(
                    "price_old",
                    f"{what}: kiểm ngày {day:%d/%m/%Y}, phải kiểm lại trong vòng {PRICE_DAYS} ngày",
                    f"sources[{n}].checked",
                )
            )


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words."""
    found: list[tuple[str, str]] = []

    def walk(node: object, path: str) -> None:
        if isinstance(node, str):
            found.append((path, node))
        elif isinstance(node, dict):
            for key, value in node.items():
                if key not in FACES:
                    walk(value, f"{path}.{key}" if path else key)
        elif isinstance(node, list):
            for n, value in enumerate(node):
                walk(value, f"{path}[{n}]")

    walk({key: script.get(key) for key in ("title", "teams", "hook", "turns", "end")}, "")
    return found


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """QC round 1's machine part. `errors` stop a save and every render, `warnings` are shown and do not."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _debate_checks(script, errors, warnings)
    _source_checks(script, errors, warnings)
    for _, _, path, scene in _scenes(script):
        line = str(scene.get("voice") or "")
        if re.search(r"\d", line):
            errors.append(
                issue("spoken_digits", f"{_where(f'{path}.voice')}: còn chữ số, phải viết thành chữ", f"{path}.voice")
            )
        if found := re.findall(r"\b[A-Z]{2,}\b", line):
            message = f"{_where(f'{path}.voice')}: “{found[0]}” nên viết theo cách đọc"
            warnings.append(issue("spoken_letters", message, f"{path}.voice"))
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for path, text in _texts(script):
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > LONG_SECONDS:
        found = issue("too_long", f"Video ước tính {seconds:.0f} giây, nên 35–45 giây: bớt lượt hoặc rút lời", "turns")
        (errors if seconds > MAX_SECONDS else warnings).append(found)
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


# ---------- what the shared flow reads from the data ----------


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(scene key, line) of each scene: what the voice step reads."""
    pairs = [(key, " ".join(str(scene.get("voice") or "").split())) for key, _, _, scene in _scenes(script)]
    return [(key, line) for key, line in pairs if line]


def voice_lines(script: dict) -> list[str]:
    return [line for _, line in voice_pairs(script)]


def item_count(script: dict) -> int:
    return len(voice_lines(script))


def title_of(script: dict) -> str:
    return str(script.get("title") or "").strip()


def caption_of(script: dict) -> str:
    hook, end, teams = _dict(script, "hook"), _dict(script, "end"), _dict(script, "teams")

    def said(board: dict) -> str:
        text = " ".join(str(board.get(k) or "").strip() for k in ("line1", "line2")).strip()
        return text[:1].upper() + text[1:]

    rows = [f"⚔️ {title_of(script)}", said(hook)]
    rows += [f"{_dict(teams, side).get('camp', '')}: {_dict(teams, side).get('name', '')}" for side in SIDES]
    days = [str(s["checked"]) for s in _dicts(script, "sources") if _is_price(s.get("what")) and s.get("checked")]
    if days:
        try:
            rows.append(f"Giá kiểm ngày {date.fromisoformat(min(days)):%d/%m/%Y}, có thể thay đổi.")
        except ValueError:
            pass
    return "\n".join(row for row in [*rows, f"{said(end)} Vào bình luận cãi tiếp 👇"] if row)


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    example = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    for side in SIDES:  # a member picks the photos and places the fans
        for key in (*FACES, "fans"):
            example["teams"][side].pop(key, None)
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    return f"""Bạn viết dữ liệu cho một tập "Đại chiến VS" của nhóm "{topic.name}": video dọc 35–45 giây, hai sản phẩm chia hai phe,
thay nhau tung câu khịa kèm số liệu. Hình do code dựng sẵn; bạn chỉ điền dữ liệu, không viết code. Người xem là anh em chơi PC
Việt Nam, đang định mua hoặc có sẵn phe.

Hai sản phẩm và NGUỒN (số liệu kèm link): {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

SỐ LIỆU: chỉ dùng số có trong phần NGUỒN ở trên, không thêm số nào khác, không đoán. FPS ghi rõ game, độ phân giải và điều kiện
(ray tracing, tạo khung hình) ở "source". Hai số trên cùng một thanh phải cùng một bài đo. Số tự tính thì thêm dấu ≈ ở huy hiệu.
Không dùng số "nghẽn X%". "sources" ghi từng nguồn: "what" (lấy số gì; nguồn giá phải bắt đầu bằng chữ "Giá"), "url" https,
"checked" ngày kiểm dạng 2026-12-23 nếu phần NGUỒN có ghi, không có thì bỏ trường này, không tự bịa ngày.

MẠCH CÃI: "hook" nêu chuyện vô lý nhất giữa hai món. Sau đó 6 đến 7 "turns", hai phe xen kẽ, câu sau bẻ câu trước: giá → thông số →
FPS → điểm mạnh riêng của phe kia → phản đòn → đòn mạnh nhất → lật kèo. Mỗi phe phải hơn thật ít nhất một chỉ số ngoài giá.
Không chấm điểm, không kết luận phe nào hơn. "end" là câu hỏi khiến hai phe muốn vào cãi tiếp.

CHỮ TRÊN MÀN: "line1", "line2" của mỗi lượt khoảng 14 đến 21 ký tự, viết hoa, dòng 2 là câu đâm. "bars" 1 đến 2 thanh; "low_wins": true
khi số thấp hơn là tốt hơn (giá, nhiệt độ, điện). "style": "o" cho thứ đếm được (VRAM, số khe). "badge1" và "badge2" là huy hiệu ngắn,
mỗi dòng tối đa 12 ký tự.
MÀU: AMD và RTX: a "do", b "xanh_la". AMD và Intel: a "do", b "xanh_duong". Tản khí và tản nước: a "cam", b "xanh_duong".
Không điền "front", "back", "fans": người làm video tự chọn ảnh.

LỜI ĐỌC: "voice" mỗi cảnh một câu 12 đến 17 từ, mỗi phe là một nhân vật cố chấp, nói ngắn, khịa vào lựa chọn. Số viết thành chữ,
tiếng Anh phiên âm (AMD = a em đê, RTX = rờ tê ích, RX = rờ ích, FPS = ép pê ét, ray tracing = rây trây xing, 16GB = mười sáu gờ,
game = ghêm).
CẤM: xúc phạm người xem, nói sản phẩm lỗi khi nguồn không nói, "đỉnh cao", "vượt trội", "siêu phẩm", "không chỉ… mà còn".
Tuyệt đối không dùng các từ cấm: {banned}.

Schema (giới hạn từng trường): {json.dumps(schema(), ensure_ascii=False)}

Tập mẫu (viết tập mới theo đúng cấu trúc này, đổi "episode" theo số tập; số liệu của tập mẫu không dùng lại):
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
        return template_qc.record(tv, step, file)
    read = {line["scene"] for line in tv.timing_json or [] if isinstance(line, dict)}
    missing = [scene for scene, _ in voice_pairs(tv.script_json or {}) if scene not in read]
    value = "đủ" if not missing else "thiếu " + ", ".join(missing)
    return template_qc.record(tv, step, file, [{"name": "Giọng đọc đủ mọi cảnh", "value": value, "ok": not missing}])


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
    "dai_chien_vs.html",
    "scene.js",
    "config.js",
    "palettes.json",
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
