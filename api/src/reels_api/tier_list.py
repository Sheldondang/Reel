"""The "Tier list" template of "Video mẫu" (docs/decisions/2026-12-22-tier-list-template.md, brief docs/briefs/tier-list.md).

A short video that ranks 5–7 products of one kind into an S/A/B/C/D board: opening with the empty board, one scene per
item (shown, stamped, dropped into its row), the whole board and a closing question. Drawn by code like Huyền thoại 3D:
`tools/video-tier-list` (tier_list.html in headless Chrome and render.mjs, run with Node) with the shared style library
(`tier` and `judge`). The "script" is the episode's data (the tool's schema.json): this module checks it, has the AI write
it and runs the worker's steps (`stills`, `draft`, `voice`, `final`, `music`) with huyen_thoai_3d's step code, which takes
the template's module as a parameter. The queue, the job log, "Tự động" and the send to Chờ duyệt are the ones every
template of "Video mẫu" shares (mat_cat.py, mat_cat_ops.py, template_kinds.py).

The rank of an item is never typed: the code computes the score from its five graded criteria and the rubric's weights
(`score_of`) and refuses data whose tier disagrees with it. It does not correct the tier for the member.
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
from .huyen_thoai_3d import (  # the parts that do not depend on the template
    STORED,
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

__all__ = ["ImageError", "attach", "image_file", "keep_image", "set_music"]

TEMPLATE_KEY = "tier-list"
TEMPLATE_NAME = "Tier list"
DESCRIPTION = (
    "Xếp hạng 5–7 món cùng loại vào bảng S/A/B/C/D theo 5 tiêu chí có nguồn: mỗi món hiện ra, đóng dấu hạng rồi "
    "bay vào bảng, cuối cùng là cả bảng và câu hỏi để anh em cãi nhau ở bình luận."
)
TAGS = ["PC", "Xếp hạng", "Tier list"]

STEPS = ("script", "stills", "draft", "voice", "final", "music")
MUSIC = True  # the episode's music from Thư viện nhạc, as Huyền thoại 3D (set_music, the `music` step)
UPLOAD_VOICE = False  # one voice line per scene, read by the Studio
COVER = ("board", 6.0)  # template_kinds.cover_second: the whole board filled in
TIMEOUTS = {"stills": 180, "voice": 300, "draft": 600, "final": 840}
LEAD, TAIL = 0.25, 0.35  # as render.mjs: the line starts 0.25 s into its scene and leaves 0.35 s before the next
EXAMPLE = "vga-15-20tr.json"

TIERS = ("S", "A", "B", "C", "D")
# a tier's lowest score: S from 75, A 60–74, B 50–59, C 35–49, D below
FLOORS = (("S", 75), ("A", 60), ("B", 50), ("C", 35))
GRADE = {"good": 1.0, "ok": 0.5, "bad": 0.0}  # full weight, half, none
LEVEL_NAMES = {"good": "Tốt", "ok": "Được", "bad": "Kém"}
MAX_PER_ROW = 3
# Base seconds of each kind of scene by style (the demo's pace); a scene grows to fit its voice line. The same numbers
# are in the styles' `tierBoard.base` (tools/video-styles/styles/<style>/), a test keeps them equal.
BASE = {
    "tier": {"hook": 3.0, "item": 3.0, "board": 2.6, "poll": 2.0},
    "judge": {"hook": 3.0, "item": 3.7, "board": 2.6, "poll": 2.0},
}
# The limit of a voice line (200 characters) lives in schema.json (`voice.items.maxLength`) only: the form reads it from
# the schema endpoint and `validate` from the same file through `huyen_thoai_3d._walk`.
ITEM_LINE_MIN = 80  # a shorter item line is a warning (the aim is 100–200)
WORDS_PER_SECOND = (
    4.5  # syllables a second the voice reads at (as series.py), for the length estimate before the voice exists
)
MAX_SECONDS = 90  # an estimate above this stops the save
LONG_SECONDS = 80  # an estimate above this is a warning (the aim is 50–65 s for 5–6 items, about 80 s for 7)


def tool_dir() -> Path:
    """The folder with render.mjs and tier_list.html: TIERLIST_DIR, or tools/video-tier-list of the repository."""
    raw = config.read_env("TIERLIST_DIR")
    return Path(raw) if raw else Path(__file__).resolve().parents[3] / "tools" / "video-tier-list"


def styles_dir() -> Path:
    """The shared style library render.mjs loads: TIERLIST_STYLES_DIR, or video-styles beside the tool."""
    raw = config.read_env("TIERLIST_STYLES_DIR")
    return Path(raw) if raw else tool_dir().parent / "video-styles"


@cache
def _schema(folder: Path) -> dict:
    return json.loads((folder / "schema.json").read_text(encoding="utf-8"))


def schema() -> dict:
    return _schema(tool_dir())


def sample_file(name: str) -> Path | None:
    """The catalog's sample video and its poster, kept in the tool folder's `media/` once a person has approved one."""
    file = tool_dir() / "media" / name
    return file if file.is_file() else None


# ---------- score, tier and style (the numbers of the brief) ----------


def score_of(item: dict, rubric: list[dict]) -> float:
    """The weighted sum of the item's five criteria: good = the weight, ok = half, bad = 0."""
    return sum(rubric[n]["weight"] * GRADE[c["level"]] for n, c in enumerate(item["criteria"][: len(rubric)]))


def tier_for(score: float) -> str:
    for key, floor in FLOORS:
        if score >= floor:
            return key
    return "D"


def chosen_style(script: dict) -> str:
    """The style `auto` takes: `judge` when two or more items are C or D (the board has something to argue about), else `tier`.
    A style named in the data is kept (tools/video-tier-list/tier_list.html does the same)."""
    pack = script.get("style_pack")
    if pack in BASE:
        return pack
    low = [i for i in script.get("items") or [] if isinstance(i, dict) and i.get("tier") in ("C", "D")]
    return "judge" if len(low) >= 2 else "tier"


def scene_keys(script: dict) -> list[str]:
    """The scenes in order: the opening, one per item, the whole board and the closing question."""
    count = len(script.get("items") or [])
    return ["hook", *(f"item{n}" for n in range(1, count + 1)), "board", "poll"]


def scene_seconds(script: dict, read: dict[str, float] | None = None) -> list[float]:
    """Each scene's length: its base length, longer when its voice line needs it (`read`: seconds of each scene's line,
    measured; otherwise estimated from the words, about 4.5 a second)."""
    base = BASE[chosen_style(script)]
    voice = [str(v) for v in script.get("voice") or []]
    out = []
    for n, key in enumerate(scene_keys(script)):
        kind = "item" if key.startswith("item") else key
        spoken = (read or {}).get(key)
        if spoken is None and n < len(voice) and voice[n].strip():
            spoken = len(voice[n].split()) / WORDS_PER_SECOND
        out.append(round(max(base[kind], LEAD + spoken + TAIL) if spoken else base[kind], 2))
    return out


# ---------- the episode's photos: items[n].image ----------


def image_fields(script: dict) -> list[tuple[str, str]]:
    return [(f"items[{n}].image", f"Ảnh món {n + 1}") for n in range(len(script.get("items") or []))]


def _with_image_files(
    storage: DirectoryStorage,
    tv: TemplateVideoJob,
    script: dict,
    folder: Path,
    relative: bool = False,
    logo: Path | None = None,
) -> dict:
    """The data for render.mjs: each item's photo kept for the video as a file in the step's folder, named by its absolute
    path, or `images/<name>` (beside the data file) for a render machine's bundle. `logo` (the brand's badge) becomes
    `brand_logo` the same way; without it the key is absent and the video has no logo."""
    from .mat_cat import MatCatError

    out = json.loads(json.dumps(script))
    out.pop("brand_logo", None)
    if logo is not None:
        target = folder / "images" / "brand_logo.png"
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(logo.read_bytes())
        out["brand_logo"] = "images/brand_logo.png" if relative else str(target.resolve())
    for item in out.get("items") or []:
        ref = item.get("image")
        if not ref or not str(ref).startswith(STORED):
            item.pop("image", None)
            continue
        source = image_file(storage, tv, ref)
        if source is None:
            raise MatCatError(f"Ảnh món «{item.get('name')}» đã bị xoá, hãy chọn lại ảnh")
        target = folder / "images" / source.name
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source.read_bytes())
        item["image"] = f"images/{source.name}" if relative else str(target.resolve())
    return out


# ---------- the data: checks ----------

NAMES = {
    "series": "Series",
    "episode": "Số tập",
    "style_pack": "Phong cách",
    "category": "Hạng mục",
    "price_range": "Tầm giá",
    "question": "Câu hỏi xếp hạng",
    "hook_text": "Câu gây tranh cãi",
    "rubric": "Tiêu chí",
    "tiers": "Hàng",
    "items": "Món",
    "name": "Tên",
    "tier": "Hạng",
    "price": "Giá",
    "brand": "Hãng",
    "reason": "Lý do",
    "criteria": "Tiêu chí",
    "level": "Mức",
    "fact": "Dữ kiện",
    "source": "Nguồn",
    "image": "Ảnh",
    "product_ref": "Sản phẩm affiliate",
    "board": "Cả bảng",
    "top_pick": "Dư tiền",
    "budget_pick": "Sát ví",
    "poll": "Câu kết",
    "a": "Nút A",
    "b": "Nút B",
    "sources": "Nguồn",
    "title": "Tên nguồn",
    "url": "Link",
    "date": "Ngày",
    "voice": "Lời đọc",
    "weight": "Trọng số",
    "label": "Chú thích",
    "key": "Hàng",
}
_TOKEN = re.compile(r"([A-Za-z_]+)|\[(\d+)\]")


def _where(path: str) -> str:
    """A field's path in words: `items[2].criteria[0].fact` → «Món 3 › Tiêu chí 1 › Dữ kiện (items[2].criteria[0].fact)»."""
    parts: list[str] = []
    for word, index in _TOKEN.findall(path):
        if word:
            parts.append(NAMES.get(word, word))
        elif parts:
            parts[-1] = f"{parts[-1]} {int(index) + 1}"
    return f"{' › '.join(parts)} ({path})"


def _clean(script: dict) -> dict:
    """The data without its empty optional fields (a form or the sample writes `"image": null`)."""
    out = json.loads(json.dumps(script))
    for item in out.get("items") or []:
        if isinstance(item, dict):
            for key in ("image", "product_ref", "brand"):
                if item.get(key) is None:
                    item.pop(key, None)
    for source in out.get("sources") or []:
        if isinstance(source, dict) and source.get("date") is None:
            source.pop("date", None)
    return out


def _texts(script: dict) -> list[tuple[str, str]]:
    """Every text that is shown or read, with its path, for the banned words (names of sources and links are not)."""
    found: list[tuple[str, str]] = []

    def walk(node: object, path: str) -> None:
        if isinstance(node, str):
            found.append((path, node))
        elif isinstance(node, dict):
            for key, value in node.items():
                if key not in (
                    "sources",
                    "series",
                    "style_pack",
                    "image",
                    "product_ref",
                    "brand_logo",
                    "tiers",
                    "tier",
                ):
                    walk(value, f"{path}.{key}" if path else key)
        elif isinstance(node, list):
            for n, value in enumerate(node):
                walk(value, f"{path}[{n}]")

    walk(script, "")
    return found


def _item_checks(script: dict, errors: list[dict], warnings: list[dict]) -> None:
    items = [i for i in script.get("items") or [] if isinstance(i, dict)]
    rubric = [r for r in script.get("rubric") or [] if isinstance(r, dict)]
    if len(rubric) == 5 and all(isinstance(r.get("weight"), int) for r in rubric):
        total = sum(r["weight"] for r in rubric)
        if total != 100:
            errors.append(issue("weights", f"Tiêu chí: tổng trọng số phải bằng 100, đang là {total}", "rubric"))
    keys = [t.get("key") for t in script.get("tiers") or [] if isinstance(t, dict)]
    if sorted(map(str, keys)) != sorted(TIERS):
        errors.append(issue("tiers", "Hàng: phải có đủ năm hàng S, A, B, C, D, mỗi hàng một lần", "tiers"))
    scored: list[tuple[int, dict, float | None]] = []
    for n, item in enumerate(script.get("items") or []):
        if not isinstance(item, dict):
            continue
        levels = [c.get("level") for c in item.get("criteria") or [] if isinstance(c, dict)]
        if (
            len(rubric) == 5
            and len(levels) == 5
            and all(lv in GRADE for lv in levels)
            and not any(not isinstance(r.get("weight"), int) for r in rubric)
        ):
            score = score_of(item, rubric)
            scored.append((n, item, score))
            expected = tier_for(score)
            if item.get("tier") in TIERS and item["tier"] != expected:
                errors.append(
                    issue(
                        "tier_mismatch",
                        f"Món {n + 1} «{item.get('name')}»: điểm {score:g} thuộc hạng {expected}, "
                        f"đang ghi hạng {item['tier']} (sửa điểm các tiêu chí hoặc đổi hạng, hệ thống không tự sửa)",
                        f"items[{n}].tier",
                    )
                )
            if item.get("tier") in ("C", "D") and "bad" not in levels:
                errors.append(
                    issue(
                        "low_needs_bad",
                        f"Món {n + 1} «{item.get('name')}»: món hạng {item['tier']} phải có ít nhất một tiêu chí Kém",
                        f"items[{n}].criteria",
                    )
                )
        else:
            scored.append((n, item, None))
    if items:
        if items[-1].get("tier") != "S":
            errors.append(
                issue(
                    "last_is_s", "Món cuối cùng phải là món hạng S (món đáng mua nhất)", f"items[{len(items) - 1}].tier"
                )
            )
        if not any(i.get("tier") in ("C", "D") for i in items):
            errors.append(issue("needs_low", "Cần ít nhất một món hạng C hoặc D", "items"))
        for key in TIERS:
            count = sum(1 for i in items if i.get("tier") == key)
            if count > MAX_PER_ROW:
                errors.append(issue("row_full", f"Hàng {key} có {count} món, tối đa {MAX_PER_ROW}", "items"))
        names = [str(i.get("name") or "").strip().lower() for i in items]
        if len(set(names)) < len(names):
            warnings.append(issue("same_name", "Hai món trùng tên", "items"))


def validate(script: object, banned_words: list[str] | None = None) -> dict:
    """`errors` stop a save, `warnings` are shown and do not. The schema's limits keep every text inside its box; the
    render's own layout check (text outside the safe area, a glyph the font lacks) runs with the stills."""
    if not isinstance(script, dict):
        return {"errors": [issue("shape", "Dữ liệu phải là một object JSON")], "warnings": [], "seconds": 0}
    script = _clean(script)
    errors: list[dict] = []
    warnings: list[dict] = []
    huyen_thoai_3d._walk(script, schema(), "", errors, _where)
    _item_checks(script, errors, warnings)
    for field, name in image_fields(script):
        n = int(re.search(r"\[(\d+)\]", field).group(1))  # type: ignore[union-attr]
        item = script["items"][n]
        ref = item.get("image") if isinstance(item, dict) else None
        if ref is not None and not (isinstance(ref, str) and ref.startswith(STORED)):
            errors.append(issue("image", f"{name}: hãy chọn ảnh từ Kho tư liệu", field))
    voice = [str(v) for v in script.get("voice") or [] if isinstance(v, str)]
    want = len(script.get("items") or []) + 3
    if "voice" in script and len(script["voice"]) != want:
        errors.append(
            issue(
                "voice_count",
                f"Lời đọc: cần {want} đoạn (mở đầu, {want - 3} món, cả bảng, kết), đang có {len(script['voice'])}",
                "voice",
            )
        )
    for n, line in enumerate(voice):
        if re.search(r"\d", line):
            warnings.append(
                issue("spoken_digits", f"Lời đọc đoạn {n + 1}: có chữ số, nên viết theo cách đọc", f"voice[{n}]")
            )
    banned = DEFAULT_BANNED_WORDS if banned_words is None else banned_words
    for path, text in _texts(script):
        for word in banned_hits(text, banned):
            errors.append(issue("banned_word", f"{_where(path)}: có từ cấm “{word}”", path))
    for n, key in enumerate(scene_keys(script)):
        if key.startswith("item") and n < len(voice) and len(voice[n]) < ITEM_LINE_MIN:
            warnings.append(
                issue(
                    "voice_short",
                    f"Lời đọc đoạn {n + 1}: chỉ {len(voice[n])} ký tự, món nên có 100–200 ký tự (dưới {ITEM_LINE_MIN} là quá ngắn)",
                    f"voice[{n}]",
                )
            )
    seconds = round(sum(scene_seconds(script)), 1)
    if seconds > MAX_SECONDS:
        errors.append(
            issue(
                "too_long",
                f"Video ước tính {seconds:.0f} giây, quá {MAX_SECONDS} giây: bớt món hoặc rút lời đọc",
                "voice",
            )
        )
    elif seconds > LONG_SECONDS:
        warnings.append(
            issue(
                "too_long",
                f"Video ước tính {seconds:.0f} giây, dài hơn {LONG_SECONDS} giây: bớt món hoặc rút lời đọc",
                "voice",
            )
        )
    return {"errors": errors, "warnings": warnings, "seconds": seconds}


def board(script: dict) -> dict:
    """What the form shows beside the data: each item's computed score and the tier it belongs to, the tier written, whether
    they agree, and the style `auto` would take."""
    rubric = [r for r in script.get("rubric") or [] if isinstance(r, dict) and isinstance(r.get("weight"), int)]
    rows = []
    for item in script.get("items") or []:
        score = None
        levels = (
            [c.get("level") for c in (item.get("criteria") or []) if isinstance(c, dict)]
            if isinstance(item, dict)
            else []
        )
        if len(rubric) == 5 and len(levels) == 5 and all(lv in GRADE for lv in levels):
            score = score_of(item, rubric)
        rows.append(
            {
                "score": score,
                "tier": tier_for(score) if score is not None else None,
                "written": item.get("tier") if isinstance(item, dict) else None,
            }
        )
    return {"items": rows, "style": chosen_style(script)}


# ---------- what the shared flow reads from the data ----------


def voice_lines(script: dict) -> list[str]:
    """The lines the voice reads, in scene order (the data's `voice` is one line per scene)."""
    return [str(v).strip() for v in script.get("voice") or [] if isinstance(v, str) and v.strip()]


def voice_pairs(script: dict) -> list[tuple[str, str]]:
    """(scene key, line) of each scene that has a line: what the voice step reads."""
    lines = [str(v).strip() for v in script.get("voice") or [] if isinstance(v, str)]
    return [(key, lines[n]) for n, key in enumerate(scene_keys(script)) if n < len(lines) and lines[n]]


def title_of(script: dict) -> str:
    episode = script.get("episode")
    number = f"#{int(episode):02d}" if isinstance(episode, int) else ""
    head = " ".join(
        p for p in ("TIER LIST", number, str(script.get("category") or ""), str(script.get("price_range") or "")) if p
    )
    hook = str(script.get("hook_text") or "").strip()
    return f"{hook} | {head}".strip(" |") if hook else head


def caption_of(script: dict) -> str:
    poll = script.get("poll") if isinstance(script.get("poll"), dict) else {}
    head = (
        f"Xếp hạng {len(script.get('items') or [])} món {script.get('category') or ''} tầm {script.get('price_range') or ''} "
        f"theo 5 tiêu chí: {script.get('question') or ''}."
    )
    return f"{head} {poll.get('question') or ''}".strip()


def item_count(script: dict) -> int:
    return len(voice_lines(script))


# ---------- the AI writes the data ----------


def prompt(topic: KnowledgeTopic, idea: str) -> str:
    sample = json.loads((tool_dir() / "data" / EXAMPLE).read_text(encoding="utf-8"))
    for item in sample["items"]:  # the sample's own photos would show its products in another episode
        item.pop("image", None)
    example = json.dumps(sample, ensure_ascii=False, indent=2)
    banned = ", ".join(topic.banned_words or DEFAULT_BANNED_WORDS)
    rules = json.dumps(schema(), ensure_ascii=False)
    return f"""Bạn viết dữ liệu cho một tập "Tier list" của nhóm "{topic.name}": video dọc 50–65 giây (tối đa khoảng 80 giây nếu 7 món) xếp hạng 5–6 sản phẩm (tối đa 7) cùng loại,
cùng tầm giá vào bảng S/A/B/C/D, dựng sẵn bằng code. Người xem là game thủ và người đang định mua đồ công nghệ, hay so giá
trên Shopee. Mục tiêu: họ cãi nhau ở bình luận về thứ hạng. Bạn chỉ điền dữ liệu, không viết code.

Hạng mục / tầm giá / tiêu chí / sản phẩm gợi ý: {idea.strip()}

Trả về ĐÚNG MỘT object JSON theo đúng cấu trúc của tập mẫu ở cuối, không kèm chữ nào khác.

HÀNG CỦA BẢNG (mặc định, đổi được nếu chủ đề cần): S = Đáng mua nhất · A = Ổn trong tầm giá · B = Tạm được · C = Phí tiền ·
D = Không nên mua.

HÀNG CỦA BẢNG (mặc định, đổi được nếu chủ đề cần): S = Đáng mua nhất · A = Ổn trong tầm giá · B = Tạm được · C = Phí tiền ·
D = Không nên mua. Lời đọc "voice" là mảng chữ đúng thứ tự: mở đầu, từng món, cả bảng, kết. Chọn 5–6 món, tối đa 7.

BƯỚC 1. GOM DỮ KIỆN TRƯỚC, VIẾT SAU
Với từng món, ghi ra trước khi viết lời:
- Giá đang bán (cửa hàng, tháng năm).
- 1–2 số đo chính từ cùng một bài test cho cả bảng (FPS trung bình ở độ phân giải nào, game nào; hoặc chỉ số chính của loại sản phẩm).
- Một điểm mạnh và một điểm yếu cụ thể, mỗi điểm có nguồn.
Món nào không đủ dữ kiện có nguồn thì bỏ món đó, chọn món khác. Không đoán số.

BƯỚC 2. CHẤM ĐIỂM
Chấm 5 tiêu chí của loại sản phẩm (bảng trong brief), mỗi tiêu chí Tốt / Được / Kém theo một dữ kiện ở bước 1. Hiệu năng trên giá chấm so với các món khác trong bảng: chậm hơn mà đắt hơn món khác thì Kém. Cộng điểm theo trọng số: S từ 75, A 60–74, B 50–59, C 35–49, D dưới 35. Hạng là kết quả của điểm, không chọn hạng trước rồi tìm lý do.

BƯỚC 3. VIẾT LỜI ĐỌC
Cấu trúc:
1. hook (tối đa 200 ký tự): hạng mục, tầm giá, câu hỏi xếp hạng, và MỘT dữ kiện gây bất ngờ có thật trong bảng (ví dụ con phổ biến lại đắt hơn bản cao hơn).
2. items (5–7 cảnh, mỗi cảnh 100–200 ký tự): món đầu là món gây tranh cãi nhất; giữa xen kẽ hạng cao và thấp; món cuối là hạng S.
3. board (tối đa 200 ký tự): chốt theo nhu cầu, gọi tên món hạng S và món đáng mua nhất khi ít tiền, kèm lý do bằng một con số.
4. poll (tối đa 200 ký tự): hỏi đúng chỗ dễ cãi nhất của bảng (món nào bị xếp oan), nhắc bảng điểm và link món hạng S ở bình luận ghim.

CÔNG THỨC MỖI MÓN (theo thứ tự):
- Tên + hạng.
- Lý do chính = tiêu chí kéo điểm nhiều nhất, nói bằng MỘT con số hoặc MỘT phép so sánh với món khác trong bảng ("đắt hơn A bốn trăm nghìn mà chậm hơn", "Cyberpunk mười tám tám mươi pê bốn mốt ép pi ét, con kia năm hai").
- Một câu bù trừ: điểm cộng của món hạng thấp, hoặc điểm trừ của món hạng cao (để nghe công bằng).
- Kết bằng lời khuyên ngắn cho ai nên hoặc không nên mua.

VÍ DỤ ĐÚNG:
"Rờ ích chín không sáu không ích tê tám ghi ga bai, hạng xê. Đắt hơn năm không sáu không ti ai bốn trăm nghìn mà chậm hơn, game nặng tụt rõ. Bù lại mát nhất bảng, năm mốt độ. Có tiền thì lên bản mười sáu ghi ga bai."
VÍ DỤ SAI (không được viết):
"Rờ ích chín không sáu không ích tê, hạng xê. Hiệu năng ổn nhưng giá chưa thực sự hợp lý, chưa phải lựa chọn tối ưu." (không có số, không so với ai, không ai cãi được)

CẤM (sáo rỗng):
- Tính từ không kèm số: "hiệu năng ấn tượng", "mạnh mẽ", "đáng gờm", "ổn định", "tuyệt vời", "đáng đồng tiền bát gạo".
- Câu lửng: "chưa phải lựa chọn tối ưu", "còn tùy nhu cầu", "mỗi người một ý", "phù hợp với nhiều người".
- Câu mở/khóa rỗng: "cùng tìm hiểu nhé", "không làm anh em thất vọng", "xứng đáng có mặt trong danh sách".
- Lặp lại cùng một kiểu lý do cho nhiều món; tối đa 2 món dùng lý do giá thuần.
- Câu tuyệt đối không có nguồn: "tốt nhất thị trường", "ai cũng chê", "hàng triệu người".
- Xúc phạm hãng hay người mua, "lừa đảo", "hàng dỏm".

GIỌNG VĂN: một người anh em rành đồ, phán thẳng như đang cà phê: dứt khoát, vui, hơi gắt. Xưng "mình", gọi "anh em". Câu ngắn, mỗi câu một dữ kiện.

CHỮ TRÊN MÀN: tên món ≤ 24 ký tự; reason ≤ 40 ký tự (rút từ lý do chính, giữ con số); 5 dòng tiêu chí, mỗi fact ≤ 34 ký tự, có số khi có thể; hook_text ≤ 40. Viết bình thường: RTX 5060, 8GB, card.

LỜI ĐỌC VIẾT ĐÚNG NHƯ CẦN ĐỌC:
- Số viết thành chữ: "tám triệu rưỡi", "hai mươi phần trăm", "một trăm bốn mươi bốn héc".
- Số hiệu đọc từng chữ số: RTX 5060 = "rờ tê ích năm không sáu không", RX 9060 XT = "rờ ích chín không sáu không ích tê"; 1080p = "mười tám tám mươi pê".
- Hạng: "hạng ét", "hạng a", "hạng bê", "hạng xê", "hạng đê".
- Phiên âm: GTX=gờ tê ích, RTX=rờ tê ích, RX=rờ ích, card=cạc, PC=pi xi, NVIDIA=en vi đi a, AMD=a em đê, Intel=in teo, Ryzen=rai dần, Core i5=co i năm, CPU=xi pi u, VGA=vê gờ a, GB=ghi ga bai, TB=tê bê, VRAM=vê ram, RAM=ram, SSD=ét ét đê, NVMe=en vi em i, FPS=ép pi ét, Hz=héc, DPI=đê pi ai, W=oát, PSU=pi ét du, game=gêm, gaming=ghêm minh, gear=gia, wireless=oai lét, Logitech=lô gi tếch, Razer=rây dơ, Shopee=sốp pi, laptop=láp tốp, iPhone=ai phôn, AAA=tríp bồ ây, DLSS=đê e lờ ét ét, FSR=ép ét a, Cyberpunk=xai bơ pắn, tier list=tia lít, Ti=ti ai. Từ mới: phiên âm theo cách anh em Việt hay nói.

CHỮ TRÊN MÀN: tên món ≤ 24 ký tự; "reason" ≤ 40 ký tự (rút từ lý do chính, giữ con số); 5 dòng tiêu chí, mỗi "fact" ≤ 34 ký tự, có số
khi có thể; "hook_text" ≤ 40. Viết bình thường: RTX 5060, 8GB, card. Mỗi hàng tối đa 3 món. "rubric" là 5 tiêu chí, trọng số cộng đúng
100; mỗi món chấm đúng thứ tự tiêu chí đó bằng "good" (đủ điểm), "ok" (nửa điểm), "bad" (0). Hạng PHẢI khớp điểm, nếu không dữ liệu
bị từ chối; món hạng C, D có ít nhất một tiêu chí "bad" ngoài giá. "style_pack": "auto".

GIỌNG VĂN: một người anh em rành đồ, phán thẳng như đang cà phê: dứt khoát, vui, hơi gắt. Xưng "mình", gọi "anh em". Câu ngắn, mỗi
câu một dữ kiện.

LỜI ĐỌC VIẾT ĐÚNG NHƯ CẦN ĐỌC: số viết thành chữ ("tám triệu rưỡi"); số hiệu đọc từng chữ số (RTX 5060 = "rờ tê ích năm không sáu
không", 1080p = "mười tám tám mươi pê"); hạng đọc là "hạng ét", "hạng a", "hạng bê", "hạng xê", "hạng đê"; tên tiếng Anh phiên âm
theo cách anh em Việt hay nói (GB = ghi ga bai, FPS = ép pi ét, VRAM = vê ram, game = gêm, DLSS = đê e lờ ét ét, FSR = ép ét a).

SỐ LIỆU VÀ NGUỒN: giá từ GearVN, Phong Vũ, An Phát, Shopee Mall chính hãng (ghi tháng năm); hiệu năng từ Tom's Hardware, TechPowerUp, TechSpot, Gamers Nexus, PC Gamer, PCWorld; màn hình, tai nghe từ RTINGS; thông số từ trang hãng. Ghi từng nguồn vào sources (tên bài, link, tháng năm) và nguồn ngắn của từng món vào source. Không dùng diễn đàn hay bình luận lẻ.

TỰ RÀ TRƯỚC KHI TRẢ KẾT QUẢ (sửa đến khi đúng hết):
1. Mỗi món có ít nhất một con số hoặc một phép so sánh với món khác trong bảng, và con số đó có trong sources.
2. Hạng khớp tổng điểm; món cuối hạng S; có ít nhất một món C hoặc D, và món đó có một tiêu chí Kém ngoài giá.
3. Không câu nào chứa cụm trong danh sách CẤM; không hai món nào dùng cùng một kiểu lý do.
4. Mỗi lời đọc món 100–200 ký tự, mở/chốt/kết ≤ 200; chữ trên màn đúng giới hạn.
5. Không còn từ tiếng Anh hay số hiệu chưa phiên âm trong lời đọc.

TỰ RÀ TRƯỚC KHI TRẢ KẾT QUẢ (sửa đến khi đúng hết): mỗi món có một con số hoặc một phép so sánh có trong sources; hạng khớp tổng điểm,
món cuối hạng S, có ít nhất một món C hoặc D; không câu nào chứa cụm trong danh sách CẤM; mỗi lời đọc món 100–200 ký tự, mở/chốt/kết ≤ 200;
không còn từ tiếng Anh hay số hiệu chưa phiên âm trong lời đọc.
- Không điền "image" và "product_ref": ảnh và sản phẩm affiliate do người làm video chọn.
- Tuyệt đối không dùng các từ cấm: {banned}.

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


def run_step(
    db: DbSession, job: Job, tv: TemplateVideoJob, step: str, storage: DirectoryStorage, folder: Path, name: str
) -> str:
    """One step for mat_cat.run: Huyền thoại 3D's step code with this template's tool, checks and voice lines."""
    return huyen_thoai_3d.run_step(db, job, tv, step, storage, folder, name, kind=sys.modules[__name__])


# On a render machine (render_nodes.py) the tool folder is packed like Huyền thoại 3D's: the page, the fonts, the sounds and
# the style library carried inside tool/.
TOOL_FILES = ("render.mjs", "tier_list.html", "cues.json", "schema.json", "package.json", "package-lock.json")
TOOL_FOLDERS = ("fonts", "sfx")
STYLES_FOLDER = "video-styles"


def tool_files() -> list[tuple[str, Path]]:
    """What a machine needs of the tool folder, as (name in the bundle's tool/, file)."""
    tool = tool_dir()
    found = [(name, tool / name) for name in TOOL_FILES]
    for folder in TOOL_FOLDERS:
        found += [(p.relative_to(tool).as_posix(), p) for p in sorted((tool / folder).rglob("*")) if p.is_file()]
    styles = styles_dir()
    if styles.is_dir():
        files = sorted(p for p in styles.rglob("*") if p.is_file() and p.name != "README.md")
        found += [(f"{STYLES_FOLDER}/{p.relative_to(styles).as_posix()}", p) for p in files]
    return found


def remove_leftovers(name: str) -> None:
    """render.mjs keeps nothing in its folder when given --out and --out-dir; nothing to clean."""
