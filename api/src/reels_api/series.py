"""The catalog of video series ("Series", docs/decisions/2026-12-14-series-catalog.md).

A series is a configuration, not a kind of video of its own: a look (`PC_NEON`), a scene frame, a title marker with an
episode number, a survey, data of its own (`series_data`, checked by a pydantic model) and checks. `CATALOG` holds the
definitions (in git); the `series` table holds what members change (on or off, first episode number, overrides).
Phase 1 series use the layouts the app already has, so a video of one is an ordinary "Tự viết" video plus its data.
"""

import re
import unicodedata
from datetime import UTC, date, datetime, timedelta
from typing import Literal

from pydantic import BaseModel, ConfigDict, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session as DbSession

from . import outro
from .errors import ApiError
from .models import KnowledgeTopic, Publication, Scene, Series, TopicPlanItem, Video, VideoAffiliateProduct
from .script_text import ScriptScene
from .series_kinds import EXTERNAL

CURRENT_PHASE = 3  # series of a later phase are listed but cannot be made yet
PC_SHOPEE_TOPIC_ID = 14  # "PC Shopee", the group the catalog is made for (set on a series row when it exists)

# The look every PC series shares (video #886 and #1135): `options` go through the video's PATCH like the Thiết lập tab.
PC_NEON = {
    "options": {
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
    },
    "music_track_id": 15,  # Lofi Chill
    "music_volume": 15,
    "brand_id": 9,  # "Săn Deal Shopee - PC & Đồ Công Nghệ": only for the member who owns it
}

VOICE_WORDS_PER_SECOND = 4.5  # syllables a second at the preset's speed, for the duration estimate
PRICE_HOURS = 48
FAIL = "warning"


class Data(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Part(Data):
    role: str
    name: str
    price_deal: int | None = None
    checked_at: datetime | None = None
    affiliate_product_id: int | None = None


class Verdict(Data):
    case: str
    result: str


class Bench(Data):
    game: str
    resolution: str = ""
    preset: str = ""
    source: str = ""


class Suggest(Data):
    text: str
    affiliate_product_id: int | None = None


class GiaiDap(Data):
    question: str
    parts: list[Part] = []
    verdicts: list[Verdict] = []
    bench: list[Bench] = []
    suggest: Suggest | None = None
    source_comment_id: int | None = None


class BudgetBuild(Data):
    budget: int
    purpose: str = ""
    parts: list[Part]
    total: int | None = None
    can_play: list[str] = []


class Upgrade(Data):
    order: int
    role: str
    name: str
    price_deal: int | None = None
    reason: str = ""
    checked_at: datetime | None = None
    affiliate_product_id: int | None = None


class Skip(Data):
    name: str
    reason: str


class OldMachine(Data):
    current: list[Part]
    budget: int
    upgrades: list[Upgrade]
    skip: list[Skip] = []


class Step(Data):
    title: str
    detail: str = ""
    risk: Literal["none", "low", "power"] = "none"


class Repair(Data):
    symptom: str
    steps: list[Step]
    when_to_stop: str = ""
    safety_note: str = ""
    affiliate_product_id: int | None = None


class Legend(Data):
    product: str
    launch_year: int
    launch_price: str
    launch_price_source: str = ""
    why: list[str] = []
    today_verdict: str = ""
    affiliate_product_id: int | None = None


class ByJob(Data):
    job: str
    software: list[str] = []
    software_source: str = ""
    priorities: list[str] = []
    parts: list[Part] = []
    total: int | None = None
    budget: int | None = None


class Requirements(Data):
    cpu: str = ""
    gpu: str = ""
    ram: str = ""
    storage: str = ""


class NewGame(Data):
    game: str
    release_date: str = ""
    min: Requirements
    recommended: Requirements
    source: str
    checked_at: datetime
    affiliate_product_ids: list[int] = []


class Tip(Data):
    tip: str
    steps: list[str] = []


class Check(Data):
    label: str
    verdict: Literal["pass", "fail"]
    detail: str = ""
    source: str = ""


class CheapGear(Data):
    product: str
    product_ref: int | None = None
    price_deal: int | None = None
    checks: list[Check]
    no_fail_reason: str = ""
    final: Literal["ĐÁNG MUA", "TẠM ĐƯỢC", "BỎ QUA"]
    who_for: str = ""
    affiliate_product_id: int | None = None
    replacement_product_id: int | None = None


class WeekItem(Data):
    product_ref: int
    name: str = ""
    price_deal: int
    price_ref: int | None = None
    voucher_note: str = ""
    checked_at: datetime | None = None


class WeeklyDeal(Data):
    week_of: str
    valid_until: str
    items: list[WeekItem]


class DeskItem(Data):
    product_ref: int
    role: str
    name: str = ""
    price_deal: int
    checked_at: datetime | None = None


class DeskSetup(Data):
    budget: int
    items: list[DeskItem]
    total: int | None = None


class GuessItem(Data):
    product_ref: int
    name: str = ""
    price_deal: int
    hint: str = ""


class PriceGuess(Data):
    mode: Literal["guess_price", "which_pricier"] = "guess_price"
    items: list[GuessItem]


class TierEntry(Data):
    name: str
    tier: Literal["S", "A", "B", "C", "D"]
    reason: str = ""
    product_ref: int | None = None
    source: str = ""


class TierList(Data):
    category: str
    price_range: str = ""
    criteria: str = ""
    items: list[TierEntry]


def _slots(*items: tuple) -> list[dict]:
    """(key, required, hint, repeat) tuples as the frame's slots."""
    return [{"key": k, "required": r, "hint": h, **({"repeat": rep} if rep else {})} for k, r, h, rep in items]


SURVEY = ("survey", True, "Câu khảo sát, là cảnh nội dung cuối (app tự thêm cảnh kết sau đó)", None)

CATALOG: dict[str, dict] = {
    "giai_dap": {
        "name": "Giải đáp thắc mắc Build PC",
        "goal": "search",
        "phase": 1,
        "weekdays": [1],
        "title_marker": "GIẢI ĐÁP #{n}",
        "title_example": "GIẢI ĐÁP #01 / I5 12400F / GÁNH NỔI 5070?",
        "scenes": {"min": 5, "max": 9},
        "slots": _slots(
            ("hook", True, "Một câu hỏi cụ thể có tên model, không đặt tiêu đề khái niệm", None),
            ("context", False, "Vì sao nhiều người hỏi", None),
            ("answer", True, "Trả lời theo từng độ phân giải hoặc nhu cầu", [2, 4]),
            ("suggest", False, "Gợi ý cặp hợp lý hơn kèm link", None),
            SURVEY,
        ),
        "products": [0, 2],
        "duration_sec": [35, 55],
        "caption_template": "🔥 GIẢI ĐÁP BUILD PC #{n} | {question}\n{answer_short}\n{survey} (có link tiếp thị)",
        "hashtags": ["#buildpc", "#hoidappc", "#pcgaming"],
        "survey_default": "Anh em muốn mình giải đáp vấn đề gì ở tập tiếp theo?",
        "comment_harvest": True,
        "data": GiaiDap,
        "checks": ["title_has_model", "no_bottleneck_percent", "bench_has_source"],
    },
    "cau_hinh_ngan_sach": {
        "name": "Cấu hình theo ngân sách",
        "goal": "affiliate",
        "phase": 1,
        "weekdays": [],
        "title_marker": "NGÂN SÁCH #{n}",
        "title_example": "NGÂN SÁCH #01 / PC 15 TRIỆU / CHƠI ĐƯỢC GÌ?",
        "scenes": {"min": 5, "max": 12},
        "slots": _slots(
            ("hook", True, "Ngân sách và câu hỏi chơi được gì", None),
            ("need", False, "Nhu cầu và ngân sách", None),
            ("part", True, "Một cảnh cho mỗi nhóm linh kiện (gộp được, tối đa 8)", [1, 8]),
            ("total", True, "Tổng tiền", None),
            ("can_play", False, "Chơi được gì (1–2 cảnh)", [1, 2]),
            SURVEY,
        ),
        "products": [0, 8],
        "duration_sec": [40, 60],
        "caption_template": "🔥 PC {budget} | {purpose}\n{survey} (có link tiếp thị)",
        "hashtags": ["#buildpc", "#pcgaming", "#cauhinhpc"],
        "survey_default": "Anh em muốn mình làm cấu hình bao nhiêu triệu tập sau?",
        "comment_harvest": True,
        "data": BudgetBuild,
        "checks": ["total_within_budget"],
        "price_hours": PRICE_HOURS,
        "note": "Giai đoạn 1 chưa gắn nhiều sản phẩm: để link ở bình luận ghim.",
    },
    "nang_cap_may_cu": {
        "name": "Nâng cấp máy cũ",
        "goal": "affiliate",
        "phase": 1,
        "weekdays": [],
        "title_marker": "NÂNG CẤP #{n}",
        "title_example": "NÂNG CẤP #01 / MÁY I5 ĐỜI 4 / CÓ 3 TRIỆU / NÂNG GÌ?",
        "scenes": {"min": 5, "max": 9},
        "slots": _slots(
            ("hook", True, "Máy hiện tại và số tiền có", None),
            ("current", True, "Máy hiện tại", None),
            ("bottleneck", True, "Nút thắt chính", None),
            ("upgrade", True, "Thứ tự nâng, mỗi món một cảnh", [2, 3]),
            ("skip", False, "Không nên nâng gì", None),
            SURVEY,
        ),
        "products": [0, 3],
        "duration_sec": [40, 60],
        "caption_template": "🔥 NÂNG CẤP MÁY CŨ #{n} | {budget}\n{survey} (có link tiếp thị)",
        "hashtags": ["#nangcappc", "#buildpc", "#pcgaming"],
        "survey_default": "Máy anh em đang dùng cấu hình gì, bình luận để mình làm tập sau nhé.",
        "comment_harvest": True,
        "data": OldMachine,
        "checks": ["upgrades_total_within_budget"],
        "price_hours": PRICE_HOURS,
    },
    "sua_loi_pc": {
        "name": "Sửa lỗi PC",
        "goal": "search",
        "phase": 1,
        "weekdays": [],
        "title_marker": "SỬA LỖI #{n}",
        "title_example": "SỬA LỖI #01 / MÁY KHÔNG LÊN HÌNH? / KIỂM TRA 3 THỨ",
        "scenes": {"min": 5, "max": 9},
        "slots": _slots(
            ("hook", True, "Triệu chứng", None),
            ("step", True, "Mỗi bước kiểm tra một cảnh, từ dễ đến khó", [3, 5]),
            ("warranty", False, "Khi nào mang đi bảo hành", None),
            SURVEY,
        ),
        "products": [0, 1],
        "duration_sec": [35, 55],
        "caption_template": "🔥 SỬA LỖI PC #{n} | {symptom}\n{survey}",
        "hashtags": ["#suaipc", "#buildpc", "#pcgaming"],
        "survey_default": "Máy anh em đang bị lỗi gì, bình luận để mình làm tập sau nhé.",
        "comment_harvest": True,
        "data": Repair,
        "checks": ["safety_note"],
    },
    "huyen_thoai": {
        "name": "Huyền thoại phần cứng",
        "goal": "engagement",
        "phase": 1,
        "weekdays": [7],
        "title_marker": "HUYỀN THOẠI #{n}",
        "title_example": "HUYỀN THOẠI #01 / GTX 1060 / CẢ THẾ HỆ DÙNG",
        "scenes": {"min": 5, "max": 8},
        "slots": _slots(
            ("hook", True, "Con hàng và vì sao nhớ", None),
            ("launch", True, "Ra mắt năm nào, giá lúc đó", None),
            ("why", True, "Vì sao thành huyền thoại", [1, 2]),
            ("today", True, "Giờ còn dùng được không", None),
            SURVEY,
        ),
        "products": [0, 1],
        "duration_sec": [30, 50],
        "caption_template": "🔥 HUYỀN THOẠI PHẦN CỨNG #{n} | {product}\n{survey}",
        "hashtags": ["#huyenthoai", "#pcgaming", "#phancung"],
        "survey_default": "Anh em nào từng dùng con này, điểm danh ở bình luận nhé.",
        "comment_harvest": False,
        "data": Legend,
        "checks": ["launch_facts_have_source"],
    },
    "pc_theo_nghe": {
        "name": "PC cho từng nghề",
        "goal": "affiliate",
        "phase": 1,
        "weekdays": [],
        "title_marker": "PC CHO NGHỀ #{n}",
        "title_example": "PC CHO NGHỀ #01 / SINH VIÊN ĐỒ HỌA / CẦN GÌ?",
        "scenes": {"min": 5, "max": 10},
        "slots": _slots(
            ("hook", True, "Nghề và câu hỏi cần máy gì", None),
            ("software", True, "Phần mềm nghề đó dùng", None),
            ("priority", True, "Linh kiện quan trọng nhất", [2, 3]),
            ("build", True, "Cấu hình gợi ý và tổng tiền", None),
            SURVEY,
        ),
        "products": [0, 8],
        "duration_sec": [40, 60],
        "caption_template": "🔥 PC CHO NGHỀ {job} #{n}\n{survey} (có link tiếp thị)",
        "hashtags": ["#pcdohoa", "#buildpc", "#pcgaming"],
        "survey_default": "Anh em làm nghề gì, bình luận để mình làm cấu hình cho nghề đó nhé.",
        "comment_harvest": True,
        "data": ByJob,
        "checks": ["total_within_budget", "software_has_source"],
        "price_hours": PRICE_HOURS,
        "note": "Giai đoạn 1 chưa gắn nhiều sản phẩm: để link ở bình luận ghim.",
    },
    "cau_hinh_game_moi": {
        "name": "Cấu hình cho game mới",
        "goal": "follow",
        "phase": 1,
        "weekdays": [],
        "title_marker": "GAME MỚI #{n}",
        "title_example": "GAME MỚI #01 / [TÊN GAME] / PC CẦN GÌ?",
        "scenes": {"min": 5, "max": 8},
        "slots": _slots(
            ("hook", True, "Tên game và câu hỏi PC cần gì", None),
            ("minimum", True, "Cấu hình tối thiểu", None),
            ("recommended", True, "Cấu hình đề nghị", None),
            ("level", False, "Máy của anh em đang ở mức nào", None),
            SURVEY,
        ),
        "products": [0, 2],
        "duration_sec": [30, 50],
        "caption_template": "🔥 {game} | PC CẦN GÌ?\n{survey}",
        "hashtags": ["#gamemoi", "#pcgaming", "#cauhinhpc"],
        "survey_default": "Máy anh em có chạy nổi không? Bình luận cấu hình nhé.",
        "comment_harvest": False,
        "data": NewGame,
        "checks": ["requirements_have_official_source"],
    },
    "meo_30s": {
        "name": "Mẹo 30 giây",
        "goal": "follow",
        "phase": 1,
        "weekdays": [7],
        "title_marker": "MẸO #{n}",
        "title_example": "MẸO #01 / ĐỌC TÊN CPU INTEL / TRONG 30 GIÂY",
        "scenes": {"min": 3, "max": 5},
        "slots": _slots(
            ("hook", True, "Mẹo là gì", None),
            ("step", True, "Các bước hoặc ý", [1, 3]),
            ("survey", True, "Khảo sát ngắn", None),
        ),
        "products": [0, 0],
        "duration_sec": [15, 30],
        "caption_template": "🔥 MẸO PC #{n} | {tip}\n{survey}",
        "hashtags": ["#meopc", "#pcgaming", "#buildpc"],
        "survey_default": "Lưu lại để dùng khi cần, anh em muốn mẹo gì tiếp theo?",
        "comment_harvest": False,
        "data": Tip,
        "checks": ["duration_max_30"],
    },
    "hang_re": {
        "name": "Hàng rẻ có dùng được không",
        "goal": "affiliate",
        "phase": 2,
        "weekdays": [4],
        "title_marker": "HÀNG RẺ #{n}",
        "title_example": "HÀNG RẺ #01 / TẢN 99 NGHÌN / DÙNG ĐƯỢC KHÔNG?",
        "scenes": {"min": 5, "max": 8},
        "slots": _slots(
            ("hook", True, "Món gì, giá bao nhiêu", None),
            ("price", True, "Giá + thẻ giá (set_scene_product)", None),
            ("check", True, "Mỗi cảnh kiểm một điểm, kèm dấu kết luận (set_scene_verdict)", [3, 4]),
            ("final", True, "Kết luận chung", None),
            SURVEY,
        ),
        "products": [1, 2],
        "duration_sec": [35, 55],
        "caption_template": "🔥 HÀNG RẺ #{n} | {product}\n{survey} (có link tiếp thị)",
        "hashtags": ["#hangre", "#phukienpc", "#pcgaming"],
        "survey_default": "Anh em từng mua món nào rẻ mà xịn bất ngờ? Kể mình nghe với.",
        "comment_harvest": False,
        "data": CheapGear,
        "checks": ["has_fail_or_reason", "skip_not_main"],
    },
    "deal_tuan": {
        "name": "Deal tuần",
        "goal": "affiliate",
        "phase": 2,
        "weekdays": [5],
        "title_marker": "DEAL TUẦN #{n}",
        "title_example": "DEAL TUẦN #05 / 5 MÓN NGON / ĐẾN 20/12",
        "scenes": {"min": 5, "max": 7},
        "slots": _slots(
            ("hook", True, "Số món và hạn deal", None),
            ("deal", True, "Mỗi cảnh một món + thẻ giá", [3, 5]),
            SURVEY,
        ),
        "products": [3, 5],
        "duration_sec": [30, 45],
        "caption_template": "🔥 DEAL TUẦN #{n} | đến {valid_until}\nGiá sau ưu đãi có thể thay đổi.\n{survey} (có link tiếp thị)",
        "hashtags": ["#dealtuan", "#shopee", "#pcgaming"],
        "survey_default": "Tuần sau anh em muốn mình săn deal món gì?",
        "comment_harvest": True,
        "data": WeeklyDeal,
        "checks": ["deal_not_expired"],
        "price_hours": 24,
    },
    "setup_goc_may": {
        "name": "Setup góc máy",
        "goal": "affiliate",
        "phase": 2,
        "weekdays": [4],
        "title_marker": "SETUP #{n}",
        "title_example": "SETUP #01 / BÀN LÀM VIỆC / DƯỚI 3 TRIỆU",
        "scenes": {"min": 6, "max": 9},
        "slots": _slots(
            ("hook", True, "Ngân sách", None),
            ("item", True, "Mỗi món một cảnh + thẻ giá", [4, 6]),
            ("total", True, "Tổng tiền", None),
            SURVEY,
        ),
        "products": [4, 8],
        "duration_sec": [35, 55],
        "caption_template": "🔥 SETUP GÓC MÁY #{n} | {budget}\n{survey} (có link tiếp thị)",
        "hashtags": ["#setupgocmay", "#phukienpc", "#pcgaming"],
        "survey_default": "Góc máy anh em đang thiếu món gì nhất?",
        "comment_harvest": False,
        "data": DeskSetup,
        "checks": ["total_within_budget"],
        "price_hours": PRICE_HOURS,
    },
    "doan_gia": {
        "name": "Đoán giá linh kiện",
        "goal": "engagement",
        "phase": 2,
        "weekdays": [7],
        "title_marker": "ĐOÁN GIÁ #{n}",
        "title_example": "ĐOÁN GIÁ #01 / MÓN NÀY BAO NHIÊU?",
        "scenes": {"min": 4, "max": 7},
        "slots": _slots(
            ("hook", True, "Luật chơi", None),
            ("guess", True, "Mỗi món một cảnh: đoán đi (thẻ giá che) rồi mở giá", [2, 4]),
            SURVEY,
        ),
        "products": [1, 4],
        "duration_sec": [30, 50],
        "caption_template": "🔥 ĐOÁN GIÁ #{n}\n{survey} (có link tiếp thị)",
        "hashtags": ["#doangia", "#pcgaming", "#phancung"],
        "survey_default": "Anh em đoán đúng mấy món? Bình luận điểm nhé.",
        "comment_harvest": False,
        "data": PriceGuess,
        "checks": ["guess_cards_hidden"],
    },
    "tier_list": {
        "name": "Tier list",
        "goal": "engagement",
        "phase": 3,
        "weekdays": [6],
        "title_marker": "TIER LIST #{n}",
        "title_example": "TIER LIST #01 / XẾP HẠNG VGA / TẦM 5–10 TRIỆU",
        "scenes": {"min": 7, "max": 11},
        "slots": _slots(
            ("hook", True, "Hạng mục và tầm giá", None),
            ("criteria", True, "Tiêu chí xếp hạng", None),
            ("item", True, "Mỗi cảnh thả một món vào bảng (set_tier_item)", [5, 8]),
            ("board", True, "Cả bảng (set_tier_item full_board)", None),
            SURVEY,
        ),
        "products": [0, 8],
        "duration_sec": [45, 70],
        "caption_template": "🔥 TIER LIST #{n} | {category}\n{survey}",
        "hashtags": ["#tierlist", "#pcgaming", "#vga"],
        "survey_default": "Anh em thấy mình xếp sai con nào? Cãi ở bình luận nhé.",
        "comment_harvest": False,
        "data": TierList,
        "checks": ["tier_items_ok"],
    },
}

# What each day of the week is for (docs/decisions/2026-12-14-series-phase-2-3.md): every series that may take the day;
# several take it in turns, week by week. `so_sanh` and `buildpc_sansale` are made elsewhere.
WEEK = {
    1: ["giai_dap"],
    2: ["buildpc_sansale"],
    3: ["so_sanh"],
    4: ["hang_re", "setup_goc_may"],
    5: ["deal_tuan"],
    6: ["so_sanh", "tier_list"],
    7: ["huyen_thoai", "doan_gia", "meo_30s"],
}
# A series that is off is left out of its day's turns (series_for_date).


def invalid(message: str) -> ApiError:
    return ApiError(400, "invalid", message)


# --- The rows and the merged definition ---


def ensure_rows(db: DbSession) -> dict[str, Series]:
    """The catalog's rows by code, creating the ones missing (the table holds only what members changed)."""
    rows = {row.code: row for row in db.scalars(select(Series))}
    topic = db.get(KnowledgeTopic, PC_SHOPEE_TOPIC_ID)
    for code in CATALOG:
        if code not in rows:
            rows[code] = Series(code=code, knowledge_topic_id=topic.id if topic else None)
            db.add(rows[code])
    db.flush()
    return rows


def row_of(db: DbSession, code: str) -> Series:
    if code not in CATALOG:
        known = ", ".join(CATALOG)
        raise invalid(f"Không có series “{code}” (hoặc chưa mở khóa). Series có: {known}")
    return ensure_rows(db)[code]


# What a member may override on the row: only these keys of the catalog.
OVERRIDABLE = ("survey_default", "caption_template", "hashtags", "weekdays", "title_marker")


def definition(row: Series) -> dict:
    """The series as it is now: the catalog entry with the row's overrides, without the data model class."""
    base = {key: value for key, value in CATALOG[row.code].items() if key != "data"}
    given = {key: value for key, value in (row.overrides or {}).items() if key in OVERRIDABLE}
    return base | given


def next_episode(db: DbSession, row: Series) -> int:
    """The number the next video gets: after the highest of the series' videos that were posted or scheduled (a draft
    that is deleted never uses one up), the first episode number when none was."""
    posted = (
        select(func.max(Video.episode_no))
        .join(Publication, Publication.video_id == Video.id)
        .where(Video.series_code == row.code, Publication.status.in_(("published", "scheduled")))
    )
    last = db.scalar(posted)
    return max(row.episode_start, last + 1) if last else row.episode_start


def summary(db: DbSession, row: Series) -> dict:
    spec = definition(row)
    return {
        "code": row.code,
        "name": spec["name"],
        "knowledge_topic_id": row.knowledge_topic_id,
        "active": row.active,
        "phase": spec["phase"],
        "makeable": row.active and spec["phase"] <= CURRENT_PHASE,
        "goal": spec["goal"],
        "weekdays": spec["weekdays"],
        "next_episode": next_episode(db, row),
        "products": spec["products"],
    }


def listing(db: DbSession, knowledge_topic_id: int | None = None) -> list[dict]:
    rows = ensure_rows(db)
    shown = [
        summary(db, row)
        for row in rows.values()
        if knowledge_topic_id is None or row.knowledge_topic_id in (None, knowledge_topic_id)
    ]
    external = [
        {"code": code, "name": name, "external": True, "makeable": False, "active": True, "weekdays": _days_of(code)}
        for code, name in EXTERNAL.items()
    ]
    return shown + external


def _days_of(code: str) -> list[int]:
    return [day for day, codes in WEEK.items() if code in codes]


def schedule() -> dict:
    """The default week: weekday (1 Monday ... 7 Sunday) to the series that take it in turns."""
    return {str(day): codes for day, codes in WEEK.items()}


def full(db: DbSession, code: str) -> dict:
    """`get_series`: the whole definition, the data schema and the preset."""
    row = row_of(db, code)
    spec = definition(row)
    return {
        **summary(db, row),
        **spec,
        "preset": PC_NEON,
        "data_schema": CATALOG[code]["data"].model_json_schema(),
        "episode_start": row.episode_start,
        "writing_guide": writing_guide(row.code, spec),
    }


def writing_guide(code: str, spec: dict) -> str:
    """What to write, as plain text for the one shared script-writing skill (the part that is specific to the series)."""
    lines = [
        f"Series “{spec['name']}”. Tiêu đề: dòng 1 là chữ nhận diện “{spec['title_marker']}” (app tự thêm số tập), ví dụ "
        f"“{spec['title_example']}”.",
        f"Số cảnh nội dung {spec['scenes']['min']}–{spec['scenes']['max']}, thời lượng {spec['duration_sec'][0]}–"
        f"{spec['duration_sec'][1]} giây. Cảnh cuối là câu khảo sát: “{spec['survey_default']}”.",
        "Khung cảnh:",
    ]
    for slot in spec["slots"]:
        repeat = f" (lặp {slot['repeat'][0]}–{slot['repeat'][1]} lần)" if slot.get("repeat") else ""
        lines.append(f"- {slot['key']}{repeat}{' *' if slot['required'] else ''}: {slot['hint']}")
    if spec.get("note"):
        lines.append(spec["note"])
    return "\n".join(lines)


# --- Checking the data ---


def check_data(code: str, data: object) -> dict:
    """The data checked by the series' model, as JSON-ready; a ApiError naming every wrong field otherwise."""
    if not isinstance(data, dict):
        raise invalid("series_data phải là một đối tượng JSON")
    try:
        model = CATALOG[code]["data"].model_validate(data)
    except ValidationError as err:
        problems = []
        for item in err.errors():
            where = ".".join(str(part) for part in item["loc"]) or "series_data"
            problems.append(f"“{where}”: {item['msg']}")
        raise invalid("series_data sai ở " + "; ".join(problems[:6])) from None
    return model.model_dump(mode="json", exclude_none=False)


def episode_label(number: int) -> str:
    return f"{number:02d}"


def marker(spec: dict, number: int) -> str:
    return spec["title_marker"].replace("{n}", episode_label(number))


def with_marker(spec: dict, number: int, title: str) -> str:
    """The title with its series marker as the first line (kept as typed when it already starts with it)."""
    mark = marker(spec, number)
    first = title.strip().split("\n", 1)[0]
    if _plain(first).startswith(_plain(mark)):
        return title.strip()
    return f"{mark}\n{title.strip()}"


def _plain(text: str) -> str:
    """Upper-cased, accents kept, spaces squeezed: how titles are compared."""
    return " ".join(unicodedata.normalize("NFC", text).upper().split())


# --- The checks ---

MODEL = re.compile(r"\d{3,5}[A-Za-z]{0,2}\b")
PERCENT_NEAR_BOTTLENECK = re.compile(
    r"(\d+\s?%.{0,30}(nghẽn|bottleneck|cổ chai))|((nghẽn|bottleneck|cổ chai).{0,30}\d+\s?%)", re.IGNORECASE
)
OPEN_PSU = re.compile(r"(mở|tháo|bật)\s+(vỏ\s+)?(nguồn|psu)", re.IGNORECASE)
LATIN_JARGON = re.compile(r"\b(?:[A-Za-z]*\d[A-Za-z0-9]*|[A-Z]{2,})\b")


def warn(code: str, message: str, level: str = FAIL) -> dict:
    return {"code": code, "level": level, "message": message}


def _texts(title: str, scenes: list[Scene]) -> tuple[str, str]:
    """All the on-screen text and all the narration of the video."""
    shown = "\n".join([title, *(scene.text or "" for scene in scenes)])
    said = "\n".join(scene.voice_text or "" for scene in scenes)
    return shown, said


def estimated_seconds(scenes: list[Scene]) -> float:
    words = sum(len((scene.voice_text or "").split()) for scene in scenes)
    return round(words / VOICE_WORDS_PER_SECOND, 1)


def _stale(items: list[dict], hours: int, now: datetime) -> bool:
    for item in items:
        stamp = item.get("checked_at")
        if stamp and price_of(item) is not None:
            when = datetime.fromisoformat(stamp) if isinstance(stamp, str) else stamp
            if when.tzinfo is None:
                when = when.replace(tzinfo=UTC)
            if now - when > timedelta(hours=hours):
                return True
    return False


def price_of(item: dict) -> int | None:
    return item.get("price_deal")


def checks(
    row: Series, video: Video, title: Scene | None, scenes: list[Scene], now: datetime | None = None, products: int = 0
) -> list[dict]:
    """Every warning for a video of the series: the shared ones, then the series' own (all `warning` here: the one
    blocking check, `series_schema_invalid`, refuses the data when it is written)."""
    spec = definition(row)
    now = now or datetime.now(UTC)
    data = video.series_data or {}
    number = video.episode_no or 0
    out: list[dict] = []
    title_text = title.text if title else ""
    shown, said = _texts(title_text, scenes)
    low, high = spec["scenes"]["min"], spec["scenes"]["max"]
    if not low <= len(scenes) <= high:
        out.append(warn("series_scene_count", f"Có {len(scenes)} cảnh nội dung, series cần {low}–{high}"))
    required = sum(1 for slot in spec["slots"] if slot["required"])
    if len(scenes) < required:
        out.append(
            warn("series_missing_slot", f"Khung cảnh cần ít nhất {required} cảnh bắt buộc, mới có {len(scenes)}")
        )
    last = scenes[-1] if scenes else None
    survey = _plain(spec["survey_default"])
    if last is not None:
        mine = _plain((last.text or "") + " " + (last.voice_text or ""))
        if "?" not in mine and "BÌNH LUẬN" not in mine and survey not in mine:
            out.append(warn("series_survey_last", "Cảnh nội dung cuối chưa phải câu khảo sát"))
    if number and not _plain(title_text).startswith(_plain(marker(spec, number))):
        out.append(warn("series_title_marker", f"Tiêu đề thiếu chữ nhận diện “{marker(spec, number)}” ở dòng 1"))
    linked = max(_affiliate_count(data), products)
    low_p, high_p = spec["products"]
    if not low_p <= linked <= high_p:
        out.append(warn("series_product_count", f"Có {linked} sản phẩm gắn link, series cho {low_p}–{high_p}"))
    seconds = estimated_seconds(scenes)
    low_s, high_s = spec["duration_sec"]
    if seconds and not low_s <= seconds <= high_s:
        out.append(warn("series_duration", f"Lời đọc ước tính {seconds:g} giây, series cần {low_s}–{high_s} giây"))
    if spec.get("price_hours") and _stale(_priced_items(data), spec["price_hours"], now):
        out.append(warn("series_price_stale", f"Có giá kiểm tra quá {spec['price_hours']} giờ, hãy kiểm lại"))
    left = sorted({word for word in LATIN_JARGON.findall(said) if not word.isdigit()})
    if left:
        out.append(warn("series_latin_in_voice", "Lời đọc còn chữ chưa phiên âm: " + ", ".join(left[:6])))
    for name in spec["checks"]:
        out += _OWN[name](data, title_text, shown, said, seconds, now, scenes)
    return out


def _priced_items(data: dict) -> list[dict]:
    return [*data.get("parts", []), *data.get("upgrades", []), *data.get("items", [])]


def _affiliate_count(data: dict) -> int:
    count = sum(1 for item in _priced_items(data) if item.get("affiliate_product_id"))
    count += 1 if (data.get("suggest") or {}).get("affiliate_product_id") else 0
    count += 1 if data.get("affiliate_product_id") else 0
    count += 1 if data.get("product_ref") else 0
    count += sum(1 for item in data.get("items", []) if item.get("product_ref"))
    return count + len(data.get("affiliate_product_ids", []))


def _title_has_model(data, title, shown, said, seconds, now, scenes=()):
    return [] if MODEL.search(title) else [warn("title_has_model", "Tiêu đề chưa có mã model nào (vd 12400F, 5070)")]


def _no_bottleneck_percent(data, title, shown, said, seconds, now, scenes=()):
    if PERCENT_NEAR_BOTTLENECK.search(shown) or PERCENT_NEAR_BOTTLENECK.search(said):
        return [warn("no_bottleneck_percent", "Không nói “% nghẽn cổ chai”: hãy nói theo độ phân giải và nhu cầu")]
    return []


def _bench_has_source(data, title, shown, said, seconds, now, scenes=()):
    missing = [item["game"] for item in data.get("bench", []) if not item.get("source")]
    return [warn("bench_has_source", "Bench thiếu nguồn: " + ", ".join(missing))] if missing else []


def _sum_within(parts: list[dict], budget: int | None, code: str, label: str) -> list[dict]:
    if not budget:
        return []
    total = sum(price_of(part) or 0 for part in parts)
    if total > budget * 1.05:
        return [warn(code, f"{label} {total:,} đồng vượt ngân sách {budget:,} đồng quá 5%".replace(",", "."))]
    return []


def _total_within_budget(data, title, shown, said, seconds, now, scenes=()):
    lines = data.get("parts") or data.get("items") or []
    found = _sum_within(lines, data.get("budget"), "total_within_budget", "Tổng")
    stated = data.get("total")
    real = sum(price_of(part) or 0 for part in lines)
    if stated is not None and real and stated != real:
        found.append(warn("total_mismatch", f"Tổng ghi {stated} khác tổng các món {real}"))
    return found


def _upgrades_total_within_budget(data, title, shown, said, seconds, now, scenes=()):
    return _sum_within(data.get("upgrades", []), data.get("budget"), "total_within_budget", "Tổng các món nâng")


def _safety_note(data, title, shown, said, seconds, now, scenes=()):
    out = []
    steps = data.get("steps", [])
    if (
        any(step.get("risk") == "power" for step in steps)
        and "rút điện" not in _plain(data.get("safety_note", "")).lower()
    ):
        out.append(warn("safety_note", "Có bước chạm điện: cần safety_note nhắc rút điện trước khi mở máy"))
    if any(OPEN_PSU.search(f"{step.get('title', '')} {step.get('detail', '')}") for step in steps):
        out.append(warn("safety_note", "Không hướng dẫn mở hay tháo nguồn PSU"))
    return out


def _launch_facts_have_source(data, title, shown, said, seconds, now, scenes=()):
    return [] if data.get("launch_price_source") else [warn("launch_facts_have_source", "Giá lúc ra mắt chưa có nguồn")]


def _software_has_source(data, title, shown, said, seconds, now, scenes=()):
    return [] if data.get("software_source") else [warn("software_has_source", "Phần mềm nghề chưa có nguồn")]


def _requirements_have_official_source(data, title, shown, said, seconds, now, scenes=()):
    out = []
    if not str(data.get("source", "")).startswith("http"):
        out.append(
            warn("requirements_have_official_source", "Cấu hình cần link trang chính thức của game hoặc nhà phát hành")
        )
    stamp = data.get("checked_at")
    if stamp:
        when = datetime.fromisoformat(stamp) if isinstance(stamp, str) else stamp
        if when.tzinfo is None:
            when = when.replace(tzinfo=UTC)
        if now - when > timedelta(days=7):
            out.append(warn("requirements_stale", "Cấu hình kiểm tra quá 7 ngày, hãy kiểm lại trước khi đăng"))
    return out


def _duration_max_30(data, title, shown, said, seconds, now, scenes=()):
    return [warn("duration_max_30", f"Mẹo 30 giây mà lời đọc ước tính {seconds:g} giây")] if seconds > 30 else []


def _has_fail_or_reason(data, title, shown, said, seconds, now, scenes=()):
    if any(check["verdict"] == "fail" for check in data.get("checks", [])) or data.get("no_fail_reason"):
        return []
    return [
        warn("has_fail_or_reason", "Không có điểm nào “fail”: hãy ghi no_fail_reason vì sao món này không có điểm yếu")
    ]


def _skip_not_main(data, title, shown, said, seconds, now, scenes=()):
    if data.get("final") == "BỎ QUA" and data.get("affiliate_product_id"):
        return [
            warn("skip_not_main", "Món kết luận BỎ QUA không gắn link làm sản phẩm chính: dùng replacement_product_id")
        ]
    return []


def _deal_not_expired(data, title, shown, said, seconds, now, scenes=()):
    try:
        last = datetime.fromisoformat(str(data.get("valid_until", "")))
    except ValueError:
        return [warn("deal_not_expired", "valid_until cần là ngày dạng 2026-12-20")]
    if last.tzinfo is None:
        last = last.replace(tzinfo=UTC)
    if now > last + timedelta(days=1):
        return [warn("deal_not_expired", "Deal đã quá hạn valid_until, đừng đăng")]
    return []


def _spoken_prices(price: int) -> list[str]:
    """How a narration may say a price: 1290000 as 1.290.000, 1,29 triệu, 1290 nghìn, 1290k..."""
    forms = {
        f"{price:,}".replace(",", "."),
        str(price),
        f"{price // 1000} nghìn",
        f"{price // 1000} ngàn",
        f"{price // 1000}k",
    }
    if price % 10000 == 0:
        forms.add(f"{price / 1_000_000:g} triệu".replace(".", ","))
    return [form for form in forms if form]


def _guess_cards_hidden(data, title, shown, said, seconds, now, scenes=()):
    if data.get("mode") == "which_pricier":
        return []
    out = []
    cards = [(scene, scene.series_card or {}) for scene in scenes]
    visible = [card for _, card in cards if card.get("product_ref") and not card.get("reveal")]
    if visible:
        out.append(warn("guess_cards_hidden", f"{len(visible)} cảnh đoán giá chưa che giá: đặt reveal=true"))
    for scene, card in cards:
        voice = (scene.voice_text or "").lower()
        if (
            card.get("reveal")
            and card.get("price_deal")
            and any(form in voice for form in _spoken_prices(card["price_deal"]))
        ):
            out.append(warn("guess_price_spoken", "Lời đọc nói giá trước lúc mở: bỏ giá khỏi lời đọc cảnh đoán"))
    return out


def _tier_items_ok(data, title, shown, said, seconds, now, scenes=()):
    items = data.get("items", [])
    out = []
    if not 5 <= len(items) <= 8:
        out.append(warn("tier_items_ok", f"Có {len(items)} món, tier list cần 5–8"))
    missing = [item["name"] for item in items if not item.get("reason")]
    if missing:
        out.append(warn("tier_items_ok", "Món chưa có lý do xếp hạng: " + ", ".join(missing[:5])))
    if items and len({item["tier"] for item in items}) == 1:
        out.append(warn("tier_items_ok", "Mọi món cùng một hàng: bảng chưa có ý nghĩa xếp hạng"))
    return out


_OWN = {
    "title_has_model": _title_has_model,
    "no_bottleneck_percent": _no_bottleneck_percent,
    "bench_has_source": _bench_has_source,
    "total_within_budget": _total_within_budget,
    "upgrades_total_within_budget": _upgrades_total_within_budget,
    "safety_note": _safety_note,
    "launch_facts_have_source": _launch_facts_have_source,
    "software_has_source": _software_has_source,
    "requirements_have_official_source": _requirements_have_official_source,
    "duration_max_30": _duration_max_30,
    "has_fail_or_reason": _has_fail_or_reason,
    "skip_not_main": _skip_not_main,
    "deal_not_expired": _deal_not_expired,
    "guess_cards_hidden": _guess_cards_hidden,
    "tier_items_ok": _tier_items_ok,
}


def video_warnings(db: DbSession, video: Video) -> list[dict]:
    """The warnings of a video made from a series; empty for any other video."""
    if not video.series_code or video.series_code not in CATALOG:
        return []
    row = row_of(db, video.series_code)
    rows = list(
        db.scalars(select(Scene).where(Scene.video_id == video.id).order_by(Scene.is_title.desc(), Scene.position))
    )
    title = next((scene for scene in rows if scene.is_title), None)
    content = [scene for scene in rows if not scene.is_title and not outro.is_outro(scene)]
    products = db.scalar(
        select(func.count()).select_from(VideoAffiliateProduct).where(VideoAffiliateProduct.video_id == video.id)
    )
    return checks(row, video, title, content, products=products or 0)


def _money(value: int | None) -> str:
    return f"{value:,}".replace(",", ".") + "đ" if value else ""


def caption_fields(code: str, data: dict, number: int, spec: dict) -> dict:
    """What a caption template may name, from the series' data; a name with nothing to say is empty."""
    verdicts = data.get("verdicts") or []
    fields = {
        "n": episode_label(number),
        "survey": spec["survey_default"],
        "question": data.get("question", ""),
        "answer_short": " · ".join(f"{one['case']}: {one['result']}" for one in verdicts[:3]),
        "budget": _money(data.get("budget")),
        "purpose": data.get("purpose", ""),
        "symptom": data.get("symptom", ""),
        "product": data.get("product", ""),
        "job": (data.get("job") or "").upper(),
        "game": data.get("game", ""),
        "tip": data.get("tip", ""),
        "category": data.get("category", ""),
        "valid_until": data.get("valid_until", ""),
    }
    return fields


def render_caption(code: str, spec: dict, data: dict, number: int) -> str:
    """The caption from the series' template: each line is kept only when every name in it has something to say."""
    fields = caption_fields(code, data, number, spec)
    lines = []
    for line in spec["caption_template"].split("\n"):
        names = re.findall(r"{(\w+)}", line)
        if any(name in fields and not fields[name] for name in names):
            continue
        lines.append(re.sub(r"{(\w+)}", lambda found: str(fields.get(found.group(1), "")), line).strip())
    return "\n".join(line for line in lines if line)


# --- The week ---


def available(db: DbSession, code: str) -> bool:
    if code in EXTERNAL:
        return True
    row = ensure_rows(db).get(code)
    return bool(row and row.active and definition(row)["phase"] <= CURRENT_PHASE)


def series_for_date(db: DbSession, day: date) -> str | None:
    """The series a date is for: the day's list in turns, week by week, leaving out the ones that are off or locked;
    None when none of them is on."""
    codes = [code for code in WEEK[day.isoweekday()] if available(db, code)]
    return codes[day.isocalendar()[1] % len(codes)] if codes else None


def assign_plan(db: DbSession, topic_id: int, start: date) -> list[dict]:
    """Gives every day-planned idea of the group with no series the series of its date (day 1 is `start`)."""
    ideas = db.scalars(
        select(TopicPlanItem).where(
            TopicPlanItem.knowledge_topic_id == topic_id,
            TopicPlanItem.day.is_not(None),
            TopicPlanItem.series_code.is_(None),
        )
    )
    done = []
    for idea in ideas:
        code = series_for_date(db, start + timedelta(days=idea.day - 1))
        if code:
            idea.series_code = code
            done.append({"id": idea.id, "day": idea.day, "series_code": code})
    db.flush()
    return done


# --- Making and changing a video of a series ---


def make(
    db,
    storage,
    me,
    row: Series,
    group: KnowledgeTopic,
    series_data: dict,
    hand: tuple[ScriptScene, list[ScriptScene]],
    plan_item_id: int | None,
    source_note: str,
    via: str,
    app: str,
) -> tuple[Video, list[dict]]:
    """A "Tự viết" video of the series: its marker and episode number on the title, the `pc_neon` look, the survey as the
    pinned comment's line, its data. The data is checked first, so a wrong one makes nothing."""
    # Imported here: the video routes load the render core, which this module's other users do not need.
    from . import brands
    from . import routes_videos as videos

    spec = definition(row)
    if not row.active or spec["phase"] > CURRENT_PHASE:
        raise invalid(f"Series “{spec['name']}” đang tắt hoặc chưa mở khóa")
    data = check_data(row.code, series_data)
    number = next_episode(db, row)
    title, content = hand
    title = ScriptScene(text=with_marker(spec, number, title.text), voice=title.voice, keywords=title.keywords)
    body = videos.NewVideoBody(
        topic=title.text,
        knowledge_topic_id=group.id,
        mode="manual",
        plan_item_id=plan_item_id,
        source_note=source_note,
    )
    video = videos.start_video(body, me, db, via=via, app=app, hand=(title, content or [ScriptScene()]))
    video.series_code, video.series_data, video.episode_no = row.code, data, number
    patch = videos.VideoPatchBody(
        options=PC_NEON["options"],
        music_volume=PC_NEON["music_volume"],
        hashtags=spec["hashtags"],
        pinned_survey=spec["survey_default"],
        caption=render_caption(row.code, spec, data, number),
    )
    videos.patch_video(video.id, patch, me, db, storage)
    try:  # the channel belongs to one member: another member's video simply keeps their own channel
        brands.apply_video_options(db, video, me.user_id, {"brand_id": PC_NEON["brand_id"], "logo_enabled": True})
    except ApiError:
        pass
    if videos._copy_track(db, video, storage, PC_NEON["music_track_id"]):
        video.music_start = 0.0
    db.flush()
    return video, video_warnings(db, video)


def set_data(db, me, video_id: int, changes: dict) -> tuple[Video, list[dict]]:
    """Some fields of a video's series data replaced (top level), the whole checked again, its warnings read again."""
    from . import videos

    video = videos.lock_video(db, video_id)
    if not video.series_code:
        raise invalid("Video này không làm từ series")
    if not isinstance(changes, dict) or not changes:
        raise invalid("Hãy truyền các trường cần sửa của series_data")
    video.series_data = check_data(video.series_code, {**(video.series_data or {}), **changes})
    db.flush()
    return video, video_warnings(db, video)
