"""The "So sánh 2 sản phẩm" video (docs/decisions/2026-12-14-compare-video.md): two products of one kind, round by
round, with a running score. `videos.compare` holds the data, `scenes.layout` marks the scenes drawn as a split.

Everything here is plain functions of that data: its checking, the score after each round, the text of the title, split
and verdict scenes, the caption and hashtags, and the warnings the editor shows (the codes of the spec's section 9).
"""

import re
import unicodedata
from dataclasses import dataclass

CONTENT_TYPE = "So sánh"
FORMATS = ("value", "faction")
LAYOUTS = ("vs_title", "vs_split", "vs_verdict")
WINNERS = ("a", "b", "tie")
SIDES = ("a", "b")
GROUP_PC_SHOPEE = 14  # the knowledge topic the spec is written for; the preset applies to any group the caller picks
MAX_ROUNDS = 8
_ASCII_WORD = re.compile(r"[A-Za-z0-9]+")
# A Vietnamese syllable written without marks (onset, vowels, final), so "nghin" and "anh" are not foreign words while
# "Intel", "RTX" and "game" are.
_SYLLABLE = re.compile(
    r"(?:ngh|ng|nh|gh|ch|kh|ph|th|tr|gi|qu|[bcdghklmnpqrstvx])?[aeiouy]{1,3}(?:ng|nh|ch|c|m|n|p|t)?", re.I
)


def latin_words(text: str) -> list[str]:
    """The words of `text` a voice would not read right: written in plain letters and digits only (a word with a
    Vietnamese mark is Vietnamese) and not a Vietnamese syllable."""
    found = []
    for match in _ASCII_WORD.finditer(text):
        word = match.group(0)
        before, after = text[match.start() - 1 : match.start()], text[match.end() : match.end() + 1]
        if (before and before.isalpha()) or (after and after.isalpha()):
            continue  # part of a word with a Vietnamese mark
        if len(word) >= 2 and not word.isdigit() and not _SYLLABLE.fullmatch(word):
            found.append(word)
    return found


MARKERS = {"value": "CHỌN CON NÀO?", "faction": "ĐỘI NÀO?"}
SURVEYS = {
    "value": "Anh em sẽ chọn con nào, bình luận A hoặc B cho mình nhé, ai biết sốp nào bán rẻ hơn thì để lại luôn.",
    "faction": "Anh em đội nào, bình luận cho mình biết nhé, ai biết sốp nào bán rẻ hơn thì để lại luôn.",
}
PINNED_SURVEYS = {"value": "Anh em chọn A hay B? Comment nhé 👇", "faction": "Anh em đội nào? Comment nhé 👇"}
PRICE_NOTE = "Giá sau ưu đãi có thể thay đổi."

# The video's settings a new one starts with (spec section 4): the look of the two videos made before it. The channel
# (`brand_id`, picked by the group's Page), the music and the video's mode are not options and are left out.
PRESET = {
    "text_font": "bungee",
    "pc_style": "neon_game",
    "pc_title_style": "neon_game",
    "title_layout": "three_tier",
    "scene_text_layout": "two_tier",
    "text_case": "upper",
    "title_text_case": "upper",
    "text_size": "medium",
    "title_text_size": "large",
    "text_color": "#FFFFFF",
    "accent_color": "#FFD60A",
    "box_color": "#111111",
    "box_opacity": "auto",
    "text_style": "none",
    "title_text_style": "none",
    "title_style": "same",
    "title_effects": True,
    "title_sfx": "reveal_ting",
    "text_hold_sec": 2.0,
    "captions": "phrase",
    "transition": "slide",
    "motion": "zoom_in",
    "zoom": "strong",
    "voice_id": "pNInz6obpgDQGcFmaJgB",
    "voice_speed": 1.05,
    "voice_volume": 100,
    "voice_pause": 0.4,
    "layout_profile": "balanced",
}
PRESET_MUSIC_VOLUME = 15
PRESET_MUSIC = "Lofi Chill"  # the library track's name, matched from its start


class CompareError(ValueError):
    """The message is shown to members."""


def _text(value: object, name: str, limit: int, required: bool = True) -> str:
    if value is None or value == "":
        if required:
            raise CompareError(f"Thiếu {name}")
        return ""
    if not isinstance(value, (str, int, float)) or isinstance(value, bool):
        raise CompareError(f"{name} phải là chữ")
    text = " ".join(unicodedata.normalize("NFC", str(value)).split())
    if len(text) > limit:
        raise CompareError(f"{name} dài quá {limit} ký tự")
    return text


def _number(value: object, name: str, low: int = 0) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int) or value < low:
        raise CompareError(f"{name} phải là số nguyên từ {low} trở lên")
    return value


def _link(value: object, name: str) -> str:
    link = _text(value, name, 500, required=False)
    if link and not link.startswith(("http://", "https://")):
        raise CompareError(f"{name} phải là link bắt đầu bằng https://")
    return link


def _product(raw: object, side: str) -> dict:
    label = f"Sản phẩm {side.upper()}"
    if not isinstance(raw, dict):
        raise CompareError(f"Thiếu {label}")
    name = _text(raw.get("name"), f"Tên {label}", 200)
    return {
        "affiliate_product_id": _number(raw.get("affiliate_product_id"), f"Mã kho của {label}", 1),
        "name": name,
        "short": _text(raw.get("short"), f"Tên ngắn {label}", 24, required=False) or name[:8].strip(),
        "spoken": _text(raw.get("spoken"), f"Cách đọc {label}", 120, required=False),
        "price_deal": _number(raw.get("price_deal"), f"Giá deal {label}"),
        "price_ref": _number(raw.get("price_ref"), f"Giá tham khảo {label}"),
        "warranty_months": _number(raw.get("warranty_months"), f"Bảo hành {label}"),
        "variant": _text(raw.get("variant"), f"Phân loại {label}", 120, required=False) or None,
    }


def _bench(raw: object, where: str) -> dict | None:
    if raw is None:
        return None
    if not isinstance(raw, dict):
        raise CompareError(f"{where}: bench phải là {{game, resolution, preset, source}}")
    return {
        "game": _text(raw.get("game"), "game", 80, required=False),
        "resolution": _text(raw.get("resolution"), "độ phân giải", 20, required=False),
        "preset": _text(raw.get("preset"), "thiết lập đồ họa", 40, required=False),
        "source": _link(raw.get("source"), f"{where}: link bench"),
    }


def _criterion(raw: object, number: int) -> dict:
    where = f"Hiệp {number}"
    if not isinstance(raw, dict):
        raise CompareError(f"{where} phải là một object")
    winner = raw.get("winner")
    if winner not in WINNERS:
        raise CompareError(f"{where}: winner phải là a, b hoặc tie")
    key = re.sub(r"[^a-z0-9_]+", "_", _text(raw.get("key"), f"Mã {where}", 40).lower()).strip("_")
    if not key:
        raise CompareError(f"{where}: key chỉ gồm chữ không dấu, số và _")
    return {
        "key": key,
        "label": _text(raw.get("label"), f"Nhãn {where}", 24).upper(),
        "a": _text(raw.get("a"), f"Giá trị A của {where}", 30),
        "b": _text(raw.get("b"), f"Giá trị B của {where}", 30),
        "unit": _text(raw.get("unit"), f"Đơn vị {where}", 10, required=False),
        "winner": winner,
        "source_a": _link(raw.get("source_a"), f"{where}: link nguồn A"),
        "source_b": _link(raw.get("source_b"), f"{where}: link nguồn B"),
        "bench": _bench(raw.get("bench"), where),
    }


def check_compare(raw: object) -> dict:
    """The data stored as `videos.compare`, checked and tidied; a CompareError names the first problem."""
    if not isinstance(raw, dict):
        raise CompareError("Dữ liệu so sánh phải là một object")
    form = raw.get("format", "value")
    if form not in FORMATS:
        raise CompareError("format phải là value (rẻ vs đắt) hoặc faction (phe phái)")
    teams = raw.get("teams")
    if teams is not None:
        if not isinstance(teams, dict):
            raise CompareError("teams phải là {a, b}")
        teams = {side: _text(teams.get(side), f"Tên đội {side.upper()}", 24).upper() for side in SIDES}
    rounds = raw.get("criteria")
    if not isinstance(rounds, list) or not rounds:
        raise CompareError("Cần ít nhất một tiêu chí (hiệp) trong criteria")
    if len(rounds) > MAX_ROUNDS:
        raise CompareError(f"Tối đa {MAX_ROUNDS} hiệp")
    criteria = [_criterion(item, number) for number, item in enumerate(rounds, start=1)]
    if len({item["key"] for item in criteria}) != len(criteria):
        raise CompareError("Hai hiệp không được trùng key")
    cons = raw.get("cons")
    if cons is not None:
        if not isinstance(cons, dict):
            raise CompareError("cons phải là {a, b}")
        cons = {side: _text(cons.get(side), f"Điểm trừ {side.upper()}", 40, required=False) for side in SIDES}
    verdict = []
    for item in raw.get("verdict") or []:
        if not isinstance(item, dict) or item.get("pick") not in SIDES:
            raise CompareError("Mỗi dòng verdict cần need và pick (a hoặc b)")
        verdict.append({"need": _text(item.get("need"), "Nhu cầu trong verdict", 24).upper(), "pick": item["pick"]})
    if len(verdict) > 2:
        raise CompareError("verdict tối đa 2 dòng")
    scoreboard = raw.get("scoreboard", True)
    if not isinstance(scoreboard, bool):
        raise CompareError("scoreboard chỉ nhận true hoặc false")
    return {
        "format": form,
        "teams": teams if form == "faction" else None,
        "category": _text(raw.get("category"), "Loại sản phẩm", 40, required=False),
        "audience": _text(raw.get("audience"), "Nhu cầu người xem", 120, required=False),
        "product_a": _product(raw.get("product_a"), "a"),
        "product_b": _product(raw.get("product_b"), "b"),
        "criteria": criteria,
        "cons": cons,
        "verdict": verdict,
        "survey": _text(raw.get("survey"), "Câu khảo sát", 300, required=False),
        # "Bảng tỉ số" (spec 5.5): the running score laid over the scenes; off keeps the sub-line of each split scene.
        "scoreboard": scoreboard,
    }


def merged(current: dict, changes: dict) -> dict:
    """`current` with the fields in `changes` replaced (a product's own fields merge into it), checked again."""
    data = {**current}
    for name, value in changes.items():
        if name in ("product_a", "product_b") and isinstance(value, dict):
            data[name] = {**current[name], **value}
        else:
            data[name] = value
    return check_compare(data)


def side_label(compare: dict, side: str) -> str:
    """What the screen calls a side: its team in the faction format, else the product's short name."""
    if compare["format"] == "faction" and compare.get("teams"):
        return compare["teams"][side]
    return compare[f"product_{side}"]["short"].upper()


def scores(criteria: list[dict]) -> list[tuple[int, int]]:
    """The score after each round: a win is a point, a tie a point for both."""
    a = b = 0
    after = []
    for item in criteria:
        a += item["winner"] in ("a", "tie")
        b += item["winner"] in ("b", "tie")
        after.append((a, b))
    return after


def final_score(compare: dict) -> tuple[int, int]:
    return scores(compare["criteria"])[-1]


def round_of(compare: dict, key: str | None) -> tuple[int, dict] | None:
    """The 0-based position and the data of the round with this key."""
    for position, item in enumerate(compare["criteria"]):
        if item["key"] == key:
            return position, item
    return None


def title_text(compare: dict) -> str:
    """The title in three tiers: A, VS B, then the format's marker."""
    a, b = compare["product_a"]["short"].upper(), compare["product_b"]["short"].upper()
    return f"{a}\nVS {b}\n{MARKERS[compare['format']]}"


def _compact_unit(value: str) -> str:
    """ "1,5 triệu" → "1,5TR", "650 nghìn" → "650K": the value and its unit as one word, so a round's second line stays
    within the four words of the two-tier layout."""
    text = value.replace(" triệu", "TR").replace(" nghìn", "K")
    return text.replace(" ", "").upper() if text != value else value.replace(" ", "")


def split_text(compare: dict, item: dict) -> str:
    """A round's scene: its label, then `A 4 B 2` with the winner's value marked (four words at most, one line of the
    scene's two tiers)."""
    a, b = _compact_unit(f"{item['a']}{item['unit']}"), _compact_unit(f"{item['b']}{item['unit']}")
    if item["winner"] == "a":
        a = f"*{a}*"
    elif item["winner"] == "b":
        b = f"*{b}*"
    return f"{item['label']}\nA {a} B {b}"


def _fit(need: str, max_chars: int, max_words: int) -> str:
    """The need cut at a word boundary to fit the line the layout allows."""
    words = need.split()[:max_words]
    while words and len(" ".join(words)) > max_chars:
        words.pop()
    return " ".join(words) or need[:max_chars]


def verdict_text(compare: dict) -> str:
    """Up to two lines `NEED → A`, the picked letter marked."""
    lines = []
    for number, row in enumerate(compare["verdict"]):
        # The first line is the scene's main line (16 characters), the next ones its sub line (four words together).
        need = _fit(row["need"], 12 if number == 0 else 24, 12 if number == 0 else 2)
        lines.append(f"{need} → *{row['pick'].upper()}*")
    return "\n".join(lines)


def scene_text(compare: dict, layout: str | None, key: str | None) -> str | None:
    """The text a scene of this layout is generated with; None for a layout that has none of its own."""
    if layout == "vs_title":
        return title_text(compare)
    if layout == "vs_split" and (found := round_of(compare, key)):
        return split_text(compare, found[1])
    if layout == "vs_verdict" and compare["verdict"]:
        return verdict_text(compare)
    return None


def price_text(value: int | None) -> str:
    """1890000 → "1,89 triệu"; 650000 → "650 nghìn"."""
    if value is None:
        return ""
    if value >= 1_000_000:
        return f"{round(value / 1_000_000, 2):g}".replace(".", ",") + " triệu"
    return f"{round(value / 1000):g} nghìn"


def _plain(text: str) -> str:
    stripped = unicodedata.normalize("NFD", text.replace("đ", "d").replace("Đ", "D"))
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in stripped if not unicodedata.combining(c)).lower())


def hashtags(compare: dict) -> list[str]:
    tags = ["#sosanh", f"#{_plain(compare['category'])}"]
    for side in SIDES:
        brand = _plain(compare[f"product_{side}"]["name"].split(" ")[0])
        tags.append(f"#{brand}")
    tags.append("#pcgaming")
    seen, kept = set(), []
    for tag in tags:
        if len(tag) > 1 and tag not in seen:
            seen.add(tag)
            kept.append(tag)
    return kept


def verdict_sentence(compare: dict) -> str:
    parts = [f"{row['need'].capitalize()} chọn {side_label(compare, row['pick'])}" for row in compare["verdict"]]
    return ", ".join(parts)


def caption(compare: dict) -> str:
    a, b = compare["product_a"], compare["product_b"]
    prices = " · ".join(
        f"{p['short']} {price_text(p['price_deal'])}".strip() for p in (a, b) if p["price_deal"] is not None
    )
    sentence = verdict_sentence(compare)
    question = SURVEYS[compare["format"]] if not compare["survey"] else compare["survey"]
    lines = [
        f"🔥 SO SÁNH NHANH | {a['short']} vs {b['short']} – {'chọn con nào?' if compare['format'] == 'value' else 'đội nào?'}",
        " ".join(
            part for part in (f"{prices}." if prices else "", f"{sentence}." if sentence else "", PRICE_NOTE) if part
        ),
        f"{question} (có link tiếp thị)",
    ]
    return "\n".join(lines)


def survey_line(compare: dict) -> str:
    return PINNED_SURVEYS[compare["format"]]


@dataclass(frozen=True)
class Warning:
    code: str
    message: str
    scene_id: int | None = None

    def as_dict(self) -> dict:
        return {"code": self.code, "message": self.message, "scene_id": self.scene_id}


def _early_decided(compare: dict) -> bool:
    """Whether the side behind after some round before the last cannot catch up any more."""
    after = scores(compare["criteria"])
    total = len(after)
    for round_number, (a, b) in enumerate(after[:-1], start=1):
        left = total - round_number
        if abs(a - b) > left:
            return True
    return False


def warnings(compare: dict, scenes: list, title, product_count: int = 2) -> list[Warning]:
    """The "So sánh" warnings of the editor; none stops a render. `scenes` are the content scenes in order and `title`
    the title scene; each needs `.text`, `.layout`, `.image_b_key` and `.id` (`.image_key` / `.video_key` for photos)."""
    found: list[Warning] = []
    a, b = compare["product_a"], compare["product_b"]
    deals = [p["price_deal"] for p in (a, b) if p["price_deal"]]
    if len(deals) == 2 and max(deals) > min(deals) * 1.3:
        found.append(
            Warning(
                "compare_price_gap", f"Giá deal chênh {max(deals) / min(deals) - 1:.0%}, nên dưới 30% giá con rẻ hơn"
            )
        )
    criteria = compare["criteria"]
    form = compare["format"]
    if not 3 <= len(criteria) <= 5:
        found.append(Warning("compare_round_count", f"Có {len(criteria)} hiệp, nên 3–5 hiệp"))
    for side in SIDES:
        if criteria and not any(item["winner"] in (side, "tie") for item in criteria):
            found.append(Warning("compare_no_round_win", f"Con {side.upper()} không thắng (hoặc hoà) hiệp nào"))
    cons = compare.get("cons") or {}
    for side, other in (("a", "b"), ("b", "a")):
        if criteria and all(i["winner"] == side for i in criteria) and not cons.get(other):
            found.append(
                Warning(
                    "compare_one_sided", f"Con {side.upper()} thắng mọi hiệp mà con {other.upper()} chưa có điểm trừ"
                )
            )
    if criteria and _early_decided(compare):
        found.append(Warning("compare_early_decided", "Tỉ số đã ngã ngũ trước hiệp cuối, thử đổi thứ tự hiệp"))
    for item in criteria:
        if not item["source_a"] or not item["source_b"]:
            found.append(Warning("compare_missing_source", f"Hiệp “{item['label']}” thiếu link nguồn của một bên"))
        bench = item.get("bench") or {}
        if item["key"].startswith(("fps", "perf")) and not all(bench.get(f) for f in ("game", "resolution", "source")):
            found.append(
                Warning("compare_bench_missing", f"Hiệp “{item['label']}” thiếu game, độ phân giải hoặc link bench")
            )
    if form == "value" and not any(i["key"] in ("price", "value") for i in criteria):
        found.append(Warning("compare_value_no_price_round", "Dạng rẻ vs đắt cần một hiệp có key price hoặc value"))
    if form == "faction" and not compare.get("teams"):
        found.append(Warning("compare_faction_no_teams", "Dạng phe phái cần tên hai đội (teams)"))
    if title is not None:
        if "VS" not in title.text.upper():
            found.append(Warning("compare_no_vs_title", "Chữ cảnh tiêu đề chưa có “VS”", title.id))
        if MARKERS[form] not in title.text.upper() and not (
            form == "value" and "ĐÁNG TIỀN KHÔNG?" in title.text.upper()
        ):
            found.append(Warning("compare_title_marker", f"Tiêu đề thiếu chữ nhận diện “{MARKERS[form]}”", title.id))
    if scenes and "?" not in scenes[-1].text:
        found.append(Warning("compare_no_survey", "Cảnh nội dung cuối chưa phải câu hỏi khảo sát", scenes[-1].id))
    for scene in [title, *scenes]:
        if scene is not None and scene.layout in ("vs_title", "vs_split") and not scene.image_b_key:
            found.append(Warning("compare_missing_media_b", "Cảnh chia đôi chưa có ảnh nửa phải (B)", scene.id))
    for scene in [title, *scenes]:
        voice = getattr(scene, "voice_text", "") if scene is not None else ""
        if latin_words(voice or ""):
            found.append(Warning("compare_latin_in_voice", "Lời đọc còn chữ Latin chưa phiên âm", scene.id))
    if product_count < 2:
        found.append(
            Warning(
                "compare_product_missing",
                "Sản phẩm B chưa gắn link" if product_count == 1 else "Chưa gắn link cho cả hai sản phẩm",
            )
        )
    return found
