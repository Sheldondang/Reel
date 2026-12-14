"""What a series scene shows besides its text (docs/decisions/2026-12-14-series-phase-2-3.md): a price card for the
scene's product, a pass or fail stamp, and a tier board. All three are made with what the studio already has: a
picture drawn here and kept as the scene's "Thẻ" (routes_layers.store_card), sticker and text layers, sound effects.
Nothing here touches the render core. `scenes.series_card` remembers the scene's data and the layers and sounds this
module added, so setting a scene again replaces its own and never a member's."""

import io

from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from reels_render.textbox import FONT_PATH

from .errors import ApiError
from .models import AffiliateProduct, Scene, SceneLayer, SceneSound, Video

CARD_WIDTH = 972  # 90% of the 1080 frame, so the card is shown at its own size
PRICE_CARD_TOP = 1060
BOARD_TOP = 980
ACCENT, DARK, WHITE, GREY = "#FFD60A", (17, 17, 17, 235), "#FFFFFF", "#9AA0A6"
TIERS = ("S", "A", "B", "C", "D")
TIER_COLORS = {"S": "#E5383B", "A": "#F77F00", "B": "#FFD60A", "C": "#2DC653", "D": "#8D99AE"}
BADGES = ("sale", "hot", "new")
MAX_SECONDS = 60.0


def invalid(message: str) -> ApiError:
    return ApiError(422, "invalid_value", message)


def _font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT_PATH), size)


def money(value: int) -> str:
    return f"{value:,}".replace(",", ".") + "đ"


def _wrap(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, width: int, lines: int) -> list[str]:
    out: list[str] = []
    line = ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=font) <= width or not line:
            line = trial
        else:
            out.append(line)
            line = word
    out.append(line)
    if len(out) > lines:
        out = out[:lines]
        out[-1] = out[-1].rstrip() + "…"
    return out


def _png(image: Image.Image) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, "PNG")
    return buffer.getvalue()


def percent_off(deal: int, reference: int | None) -> int | None:
    if not reference or reference <= deal:
        return None
    return round((reference - deal) * 100 / reference)


def price_card_png(name: str, deal: int, reference: int | None, reveal: bool) -> bytes:
    """The product's price card: its short name, the deal price big in the accent colour (a gap for the price layer
    when `reveal`), the reference price struck through and the "-X%" label."""
    image = Image.new("RGBA", (CARD_WIDTH, 380), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((0, 0, CARD_WIDTH - 1, 379), 36, fill=DARK, outline=ACCENT, width=5)
    small = _font(46)
    for row, line in enumerate(_wrap(draw, name, small, CARD_WIDTH - 90, 2)):
        draw.text((45, 28 + row * 58), line, font=small, fill=WHITE)
    if not reveal:
        draw.text((45, 160), money(deal), font=_font(120), fill=ACCENT)
    if reference and reference > deal:
        note = money(reference)
        font = _font(42)
        draw.text((48, 310), note, font=font, fill=GREY)
        width = draw.textlength(note, font=font)
        draw.line((48, 335, 48 + width, 335), fill=GREY, width=4)
    off = percent_off(deal, reference)
    if off:
        draw.rounded_rectangle((CARD_WIDTH - 250, 296, CARD_WIDTH - 40, 356), 30, fill="#E5383B")
        draw.text((CARD_WIDTH - 230, 302), f"-{off}%", font=_font(46), fill=WHITE)
    return _png(image)


def board_png(items: list[dict], newest: str | None) -> bytes:
    """The tier board: a row for each of S, A, B, C (and D when something is in it), its items as chips; the item
    named `newest` has the accent border."""
    tiers = [tier for tier in TIERS if tier != "D" or any(item["tier"] == "D" for item in items)]
    row = 118
    height = row * len(tiers) + 8
    image = Image.new("RGBA", (CARD_WIDTH, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    label, chip = _font(70), _font(34)
    for index, tier in enumerate(tiers):
        top = index * row + 4
        draw.rectangle((0, top, CARD_WIDTH, top + row - 6), fill=(17, 17, 17, 179))
        draw.rectangle((0, top, 120, top + row - 6), fill=TIER_COLORS[tier])
        draw.text((60, top + (row - 6) / 2), tier, font=label, fill="#111111", anchor="mm")
        x = 136
        for item in (item for item in items if item["tier"] == tier):
            text = item["name"][:18]
            width = int(draw.textlength(text, font=chip)) + 36
            if x + width > CARD_WIDTH - 10:
                break
            draw.rounded_rectangle(
                (x, top + 22, x + width, top + row - 28),
                18,
                fill="#1F2933",
                outline=ACCENT if item["name"] == newest else "#52606D",
                width=5 if item["name"] == newest else 2,
            )
            draw.text((x + 18, top + 33), text, font=chip, fill=WHITE)
            x += width + 12
    return _png(image)


# --- Scenes ---


def _scene(db: DbSession, scene_id: int) -> tuple[Video, Scene]:
    from .routes_layers import ensure_unlocked, lock_scene

    video, scene = lock_scene(db, scene_id)
    ensure_unlocked(db, video)
    if scene.is_title:
        raise invalid("Cảnh tiêu đề không có thẻ giá, dấu hay bảng")
    return video, scene


def _clear(db: DbSession, scene: Scene, kind: str) -> None:
    """Takes off the layers and sounds this module put on the scene for `kind` ("product" or "verdict")."""
    card = dict(scene.series_card or {})
    for layer_id in card.pop(f"{kind}_layers", []):
        layer = db.get(SceneLayer, layer_id)
        if layer is not None:
            db.delete(layer)
    for sound_id in card.pop(f"{kind}_sounds", []):
        sound = db.get(SceneSound, sound_id)
        if sound is not None:
            db.delete(sound)
    scene.series_card = card


def _layer(db: DbSession, scene: Scene, **fields) -> int:
    last = max((layer.position for layer in scene.layers), default=0)
    row = SceneLayer(scene_id=scene.id, position=last + 1, **fields)
    db.add(row)
    db.flush()
    scene.layers.append(row)
    return row.id


def _sound(db: DbSession, scene: Scene, name: str, start: float) -> int:
    row = SceneSound(scene_id=scene.id, sound=name, start=start, volume="normal", origin="manual")
    db.add(row)
    db.flush()
    return row.id


def _remember(scene: Scene, kind: str, layers: list[int], sounds: list[int], **data) -> None:
    scene.series_card = {**(scene.series_card or {}), f"{kind}_layers": layers, f"{kind}_sounds": sounds, **data}


def set_product(
    db: DbSession,
    storage,
    scene_id: int,
    product_ref: int,
    price_deal: int | None,
    price_ref: int | None,
    name: str,
    reveal: bool,
    reveal_after_sec: float,
    badge: str | None,
) -> Video:
    """The scene's price card: made from the product (name and price from the stock, or the ones given), shown from the
    start sliding up with the "Tiền về" sound; or, when `reveal`, with "???" until `reveal_after_sec`, then the price
    and the "ding" sound. The product must be one of the video's."""
    from .routes_layers import store_card

    if badge is not None and badge not in BADGES:
        raise invalid("Nhãn phải là sale, hot hoặc new")
    if not 0.5 <= reveal_after_sec <= 20:
        raise invalid("reveal_after_sec phải từ 0,5 đến 20 giây")
    video, scene = _scene(db, scene_id)
    product = db.get(AffiliateProduct, product_ref)
    if product is None:
        raise ApiError(404, "product_not_found", "Không tìm thấy sản phẩm")
    deal = price_deal if price_deal is not None else product.price
    shown = " ".join((name or product.name).split())[:80]
    store_card(db, storage, scene.id, price_card_png(shown, deal, price_ref, reveal), "png", PRICE_CARD_TOP, 90)
    video, scene = _scene(db, scene_id)
    _clear(db, scene, "product")
    layers: list[int] = []
    sounds: list[int] = []
    price_y = PRICE_CARD_TOP + 230
    if reveal:
        for text, start, seconds in (("???", 0.0, reveal_after_sec), (money(deal), reveal_after_sec, MAX_SECONDS)):
            layers.append(
                _layer(
                    db,
                    scene,
                    kind="text",
                    text=text,
                    x=540,
                    y=price_y,
                    size="large",
                    style="yellow",
                    start=start,
                    seconds=seconds,
                    animation="fade",
                )
            )
        sounds.append(_sound(db, scene, "ding", reveal_after_sec))
    else:
        sounds.append(_sound(db, scene, "coin", 0.3))
    if badge:
        layers.append(
            _layer(
                db,
                scene,
                kind="sticker",
                sticker=badge,
                x=880,
                y=PRICE_CARD_TOP - 40,
                size="medium",
                start=0.3,
                seconds=MAX_SECONDS,
                animation="slide_up",
            )
        )
    _remember(
        scene,
        "product",
        layers,
        sounds,
        product_ref=product_ref,
        price_deal=deal,
        price_ref=price_ref,
        reveal=reveal,
        reveal_after_sec=reveal_after_sec if reveal else None,
        badge=badge,
    )
    db.flush()
    return video


def set_verdict(db: DbSession, scene_id: int, verdict: str | None) -> Video:
    """A big tick ("pass") or cross ("fail") stamped in the scene's corner as its text shows, with "Hoàn thành" or
    "Sai rồi"; None takes it off."""
    if verdict not in (None, "pass", "fail"):
        raise invalid("Kết luận phải là pass, fail hoặc để trống")
    video, scene = _scene(db, scene_id)
    _clear(db, scene, "verdict")
    layers: list[int] = []
    sounds: list[int] = []
    if verdict:
        layers.append(
            _layer(
                db,
                scene,
                kind="sticker",
                sticker="check" if verdict == "pass" else "cross",
                x=860,
                y=520,
                size="large",
                start=0.2,
                seconds=MAX_SECONDS,
                animation="slide_up",
            )
        )
        sounds.append(_sound(db, scene, "success" if verdict == "pass" else "wrong", 0.2))
    _remember(scene, "verdict", layers, sounds, verdict=verdict)
    db.flush()
    return video


def set_tier(db: DbSession, storage, scene_id: int, tier_item: dict | None, full_board: bool) -> Video:
    """The scene drops one item on the board (`tier_item`: name, tier S-D, product_ref) or, with `full_board` and no
    item, shows the whole board. Every scene shows the board as it stands then: the items of the scenes before it and
    its own, so each scene adds one and the older ones stay."""
    if tier_item is None and not full_board:
        raise invalid("Hãy truyền tier_item hoặc full_board=true")
    if tier_item is not None:
        name = " ".join(str(tier_item.get("name", "")).split())
        tier = str(tier_item.get("tier", "")).upper()
        if not name or tier not in TIERS:
            raise invalid("tier_item cần name và tier là S, A, B, C hoặc D")
        tier_item = {"name": name, "tier": tier, "product_ref": tier_item.get("product_ref")}
    video, scene = _scene(db, scene_id)
    scene.series_card = {**(scene.series_card or {}), "tier_item": tier_item, "board": full_board and tier_item is None}
    db.flush()
    rebuild_board(db, storage, video)
    return video


def rebuild_board(db: DbSession, storage, video: Video) -> None:
    """Draws the board again on every scene of the video that has a tier item or asked for the board."""
    from .routes_layers import store_card

    scenes = list(db.scalars(select(Scene).where(Scene.video_id == video.id).order_by(Scene.position, Scene.id)))
    standing: list[dict] = []
    for scene in scenes:
        data = scene.series_card or {}
        item = data.get("tier_item")
        if item:
            standing = [old for old in standing if old["name"] != item["name"]] + [item]
        if item or data.get("board"):
            store_card(db, storage, scene.id, board_png(standing, item["name"] if item else None), "png", BOARD_TOP, 90)
