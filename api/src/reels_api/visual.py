"""The picture layer of a scene (docs/decisions/2026-12-15-visual-layer-phase-a.md): `scenes.visual` says how the scene's
picture is made. `photo` (or none) is the scene's own photo as before; `cutout` is a product picture with its background
taken away (cutout.py) placed in the studio of the video's theme (reels_render.studio). The studio picture is drawn here,
at render time, and handed to the renderer as the scene's photo: the render core is untouched.

Not made yet (Giai đoạn B and later of the spec): `model3d`, `split`, effect templates and the four new transitions; asking
for them names that in the error instead of storing what would never be drawn."""

import io
from pathlib import Path

from PIL import Image
from sqlalchemy.orm import Session as DbSession

from reels_render.studio import STUDIOS, point_on_frame, studio_frame
from reels_render.versus import split_frame

from . import visual_templates, visual_themes
from .errors import ApiError
from .models import AffiliateProduct, Cutout, Scene, Video
from .script_rules import Issue
from .storage import DirectoryStorage

KINDS = ("photo", "cutout")
LATER = ("model3d", "split")
MAX_OFFSET = 600
MAX_ROTATE = 45


def invalid(message: str) -> ApiError:
    return ApiError(422, "invalid_value", message)


def normalised(db: DbSession, raw: dict | None) -> dict | None:
    """The `visual` to store, checked; None for a plain photo (nothing to store)."""
    if not raw:
        return None
    kind = raw.get("kind", "photo")
    if kind in LATER:
        raise invalid(f"Kiểu “{kind}” chưa có (thuộc giai đoạn sau của spec); hiện có photo và cutout")
    if kind not in KINDS:
        raise invalid(f"kind phải là một trong {', '.join(KINDS)}")
    theme = raw.get("theme")
    if theme is not None and not visual_themes.is_theme(theme):
        raise invalid(f"theme phải là một trong {', '.join(visual_themes.THEMES)}")
    if raw.get("template"):
        raise invalid("Gắn mẫu hiệu ứng bằng set_scene_template, không đặt trong visual")
    if kind == "photo":
        return {"kind": "photo", "theme": theme} if theme else None
    cut = raw.get("cutout") or {}
    asset = db.get(Cutout, cut.get("asset_id")) if isinstance(cut.get("asset_id"), int) else None
    if asset is None:
        raise invalid("cutout.asset_id chưa có hoặc không đúng: gọi cutout_product_image trước")
    offset = cut.get("offset", [0, 0])
    if not (isinstance(offset, list | tuple) and len(offset) == 2 and all(isinstance(v, int | float) for v in offset)):
        raise invalid("cutout.offset phải là [x, y] bằng điểm ảnh")
    scale, rotate = cut.get("scale", 1.0), cut.get("rotate", 0)
    if not isinstance(scale, int | float) or not 0.3 <= scale <= 2.0:
        raise invalid("cutout.scale nằm trong 0,3–2")
    if not isinstance(rotate, int | float) or abs(rotate) > MAX_ROTATE:
        raise invalid(f"cutout.rotate nằm trong ±{MAX_ROTATE} độ")
    studio = cut.get("studio", "neon")
    if studio not in STUDIOS:
        raise invalid(f"cutout.studio phải là một trong {', '.join(STUDIOS)}")
    return {
        "kind": "cutout",
        "theme": theme,
        "cutout": {
            "asset_id": asset.id,
            "scale": float(scale),
            "offset": [max(-MAX_OFFSET, min(MAX_OFFSET, float(v))) for v in offset],
            "rotate": float(rotate),
            "studio": studio,
        },
    }


def set_scene_visual(db: DbSession, scene_id: int, raw: dict | None) -> Video:
    from .videos import ensure_unlocked, lock_scene

    video, scene = lock_scene(db, scene_id)
    ensure_unlocked(db, video)
    if scene.layout in ("vs_title", "vs_split"):
        raise ApiError(409, "split_scene", "Cảnh chia đôi của video so sánh có ảnh riêng, không đặt visual được")
    scene.visual = normalised(db, raw)
    db.flush()
    return video


def set_video_theme(db: DbSession, video_id: int, theme: str | None) -> Video:
    from .videos import ensure_unlocked, lock_video

    if theme is not None and not visual_themes.is_theme(theme):
        raise invalid(f"theme phải là một trong {', '.join(visual_themes.THEMES)}")
    video = lock_video(db, video_id)
    ensure_unlocked(db, video)
    video.theme = theme
    db.flush()
    return video


def set_product_color_theme(db: DbSession, product_id: int, theme: str | None) -> AffiliateProduct:
    if theme is not None and not visual_themes.is_theme(theme):
        raise invalid(f"theme phải là một trong {', '.join(visual_themes.THEMES)}")
    product = db.get(AffiliateProduct, product_id)
    if product is None:
        raise ApiError(404, "product_not_found", "Không có sản phẩm này")
    product.color_theme = theme
    db.flush()
    return product


def is_cutout(scene: Scene) -> bool:
    return bool(scene.visual) and scene.visual.get("kind") == "cutout" and not scene.video_key


def product_of(db: DbSession, video: Video, scene: Scene) -> AffiliateProduct | None:
    """The product a scene is about: its series card's `product_ref`, else the cut-out's own product."""
    ref = (scene.series_card or {}).get("product_ref")
    if isinstance(ref, int):
        return db.get(AffiliateProduct, ref)
    asset = db.get(Cutout, ((scene.visual or {}).get("cutout") or {}).get("asset_id") or 0)
    return db.get(AffiliateProduct, asset.product_id) if asset is not None and asset.product_id else None


def studio_image(db: DbSession, video: Video, scene: Scene, storage: DirectoryStorage, index: int = 0) -> Image.Image:
    """The studio picture of a cut-out scene."""
    from .jobs import JobFailure

    cut = scene.visual["cutout"]
    asset = db.get(Cutout, cut["asset_id"])
    if asset is None or asset.status != "done" or not asset.key or not storage.exists(asset.key):
        raise JobFailure(f"Cảnh {index} dùng ảnh tách nền chưa xong hoặc đã mất, hãy tách lại rồi render")
    led = visual_themes.THEMES[visual_themes.scene_theme(video, scene, product_of(db, video, scene))]["led"]
    with Image.open(storage.path(asset.key)) as product:
        return studio_frame(
            product.convert("RGBA"), led, cut["studio"], cut["scale"], tuple(cut["offset"]), cut["rotate"]
        )


def backdrop(scene: Scene, storage: DirectoryStorage) -> Image.Image:
    """The picture behind a template on a scene that has no cut-out: the scene's own photo, cropped to fill the frame and
    dimmed so the template's text stays readable, else a deep neon gradient. The studio look of a cut-out is the better
    one; this keeps the moving price or verdict usable before the cut has been made."""
    from PIL import ImageDraw, ImageEnhance, ImageFilter

    width, height = 1080, 1920
    if scene.image_key and storage.exists(scene.image_key):
        with Image.open(storage.path(scene.image_key)) as source:
            photo = source.convert("RGB")
        scale = max(width / photo.width, height / photo.height)
        photo = photo.resize((round(photo.width * scale), round(photo.height * scale)))
        left, top = (photo.width - width) // 2, (photo.height - height) // 2
        photo = photo.crop((left, top, left + width, top + height)).filter(ImageFilter.GaussianBlur(2))
        return ImageEnhance.Brightness(photo).enhance(0.45)
    frame = Image.new("RGB", (width, height), (11, 8, 24))
    draw = ImageDraw.Draw(frame)
    for row in range(height):
        shade = int(60 * max(0.0, 1 - row / 900))
        draw.line([(0, row), (width, row)], fill=(11 + shade // 2, 8 + shade // 4, 24 + shade))
    return frame


def title_picture(scene: Scene, storage: DirectoryStorage, db: DbSession) -> Image.Image | None:
    """The square picture inside a series title's ring: the title scene's own photo, else the first scene of the video that
    has one; None when the video has no picture yet (the ring stays empty)."""
    from sqlalchemy import select

    keys = [scene.image_key] if scene.image_key else []
    keys += [
        key
        for key in db.scalars(
            select(Scene.image_key)
            .where(Scene.video_id == scene.video_id, Scene.image_key.is_not(None), Scene.id != scene.id)
            .order_by(Scene.position, Scene.id)
        )
    ]
    for key in keys:
        if storage.exists(key):
            with Image.open(storage.path(key)) as source:
                photo = source.convert("RGB")
            side = min(photo.size)
            left, top = (photo.width - side) // 2, (photo.height - side) // 2
            return photo.crop((left, top, left + side, top + side)).resize((600, 600))
    return None


def draw(db: DbSession, video: Video, scene: Scene, folder: Path, storage: DirectoryStorage, index: int) -> str:
    """The studio picture of a cut-out scene saved into `folder`; returns its file name."""
    name = f"studio-{index:02d}.png"
    studio_image(db, video, scene, storage, index).save(folder / name)
    return name


def _callouts(raw: object, size: tuple[int, int], cut: dict) -> tuple[list[dict], list[dict]]:
    """(callouts as the template draws them, the ones as stored) from the tool's `callouts`: each {point: [x, y] as 0-1 of
    the product picture, label, value, unit?, source?}."""
    if not isinstance(raw, list) or not raw:
        raise invalid("hud_specs cần callouts: 2–4 mục {point, label, value, unit, source}")
    if len(raw) > visual_templates.MAX_CALLOUTS + 2:
        raise invalid(
            f"Tối đa {visual_templates.MAX_CALLOUTS + 2} callout một cảnh (khuyên {visual_templates.MAX_CALLOUTS})"
        )
    drawn = []
    for index, item in enumerate(raw, 1):
        point = item.get("point") if isinstance(item, dict) else None
        if not (
            isinstance(point, list | tuple)
            and len(point) == 2
            and all(isinstance(v, int | float) and 0 <= v <= 1 for v in point)
        ):
            raise invalid(f"callout {index}: point phải là [x, y] từ 0 đến 1 trên ảnh sản phẩm")
        if not str(item.get("label", "")).strip() or item.get("value") in (None, ""):
            raise invalid(f"callout {index}: cần label và value")
        x, y = point_on_frame(size, tuple(point), cut["scale"], tuple(cut["offset"]))
        drawn.append({"x": x, "y": y, "label": item["label"], "value": item["value"], "unit": item.get("unit")})
    return drawn, raw


PARAMS = {
    "price_slam": {"product_ref", "price_deal", "price_ref", "badge"},
    "hud_specs": {"callouts", "rings"},
    "checklist_stamp": {"items", "final"},
    "hologram_in": set(),
    "tier_board": {"items", "title"},
    "vs_arena": set(),
    "parts_table": {"items", "title", "total", "budget"},
    "qa_reveal": {"question", "answers", "kicker"},
    "steps_flow": {"steps", "title"},
    "legend": {"product", "year", "price", "points", "verdict"},
    "spec_versus": {"game", "release", "min", "rec"},
    "price_guess": {"name", "hint", "price"},
    "series_title": {"label", "episode"},
    "product_intro": {"side"},
    "survey_poll": set(),
    "scene_card": {"index", "total"},
    "verdict_board": set(),
}
NEEDS_CUTOUT = {"hud_specs", "hologram_in"}  # price_slam and checklist_stamp fall back to `backdrop`


def _checklist(params: dict) -> tuple[list[dict], str | None]:
    items = params.get("items")
    if not isinstance(items, list) or not 2 <= len(items) <= visual_templates.MAX_ITEMS:
        raise invalid(f"checklist_stamp cần items: 2–{visual_templates.MAX_ITEMS} mục {{label, verdict: pass | fail}}")
    for number, item in enumerate(items, 1):
        if (
            not isinstance(item, dict)
            or not str(item.get("label", "")).strip()
            or item.get("verdict") not in ("pass", "fail")
        ):
            raise invalid(f"Mục {number}: cần label và verdict là pass hoặc fail")
    final = params.get("final")
    return items, (str(final).strip() or None) if final else None


def _parts(params: dict) -> tuple[list[dict], str, int | None, int | None]:
    items = params.get("items")
    if not isinstance(items, list) or not 1 <= len(items) <= visual_templates.MAX_PARTS:
        raise invalid(f"parts_table cần items: 1–{visual_templates.MAX_PARTS} dòng {{role, name, price?}}")
    clean = []
    for item in items:
        if not isinstance(item, dict) or not str(item.get("name", "")).strip():
            raise invalid("Mỗi dòng của parts_table cần name (và role, price nếu có)")
        price = item.get("price")
        if price is not None and (not isinstance(price, int) or isinstance(price, bool) or price < 0):
            raise invalid("price phải là số nguyên đồng, hoặc bỏ trống")
        clean.append({"role": str(item.get("role") or "").strip(), "name": str(item["name"]).strip(), "price": price})
    title = " ".join(str(params.get("title") or "CẤU HÌNH").split())
    return clean, title, params.get("total"), params.get("budget")


def _qa(params: dict) -> tuple[str, list[str], str]:
    question = " ".join(str(params.get("question") or "").split())
    answers = params.get("answers")
    if not question:
        raise invalid("qa_reveal cần question")
    if not isinstance(answers, list) or not 1 <= len(answers) <= visual_templates.MAX_ANSWERS:
        raise invalid(f"qa_reveal cần answers: 1–{visual_templates.MAX_ANSWERS} dòng chữ")
    lines = [" ".join(str(a).split()) for a in answers]
    if not all(lines):
        raise invalid("Mỗi answers là một dòng chữ không trống")
    return question, lines, " ".join(str(params.get("kicker") or "KHÁN GIẢ HỎI").split())


def _steps(params: dict) -> tuple[list[dict], str]:
    steps = params.get("steps")
    if not isinstance(steps, list) or not 1 <= len(steps) <= visual_templates.MAX_STEPS:
        raise invalid(
            f"steps_flow cần steps: 1–{visual_templates.MAX_STEPS} bước {{title, detail?, risk?: none | low | power}}"
        )
    clean = []
    for step in steps:
        if not isinstance(step, dict) or not str(step.get("title", "")).strip():
            raise invalid("Mỗi bước của steps_flow cần title")
        risk = step.get("risk") or "none"
        if risk not in ("none", "low", "power"):
            raise invalid("risk phải là none, low hoặc power")
        clean.append(
            {"title": str(step["title"]).strip(), "detail": str(step.get("detail") or "").strip(), "risk": risk}
        )
    return clean, " ".join(str(params.get("title") or "CÁC BƯỚC").split())


def _legend(params: dict) -> tuple[str, int, str, list[str], str]:
    product = " ".join(str(params.get("product") or "").split())
    year, price = params.get("year"), " ".join(str(params.get("price") or "").split())
    if not product or not isinstance(year, int) or isinstance(year, bool) or not 1980 <= year <= 2100 or not price:
        raise invalid("legend cần product, year (số năm) và price (chữ)")
    points = [" ".join(str(p).split()) for p in params.get("points") or [] if str(p).strip()]
    return product, year, price, points[:4], " ".join(str(params.get("verdict") or "").split())


def _specs(params: dict) -> tuple[str, str, dict, dict]:
    game = " ".join(str(params.get("game") or "").split())
    low, rec = params.get("min"), params.get("rec")
    if not game or not isinstance(low, dict) or not isinstance(rec, dict):
        raise invalid("spec_versus cần game, min và rec ({cpu, gpu, ram, storage})")
    return game, " ".join(str(params.get("release") or "").split()), low, rec


def _guess(params: dict) -> tuple[str, str, int]:
    name, price = " ".join(str(params.get("name") or "").split()), params.get("price")
    if not name or not isinstance(price, int) or isinstance(price, bool) or price <= 0:
        raise invalid("price_guess cần name và price (số nguyên đồng)")
    return name, " ".join(str(params.get("hint") or "").split()), price


def _tier_items(params: dict) -> tuple[list[dict], str | None]:
    items = params.get("items")
    if not isinstance(items, list) or not 1 <= len(items) <= visual_templates.MAX_TIER_ITEMS:
        raise invalid(
            f"tier_board cần items: 1–{visual_templates.MAX_TIER_ITEMS} món {{name, tier: S | A | B | C | D}}"
        )
    count = dict.fromkeys(visual_templates.TIERS, 0)
    for number, item in enumerate(items, 1):
        if not isinstance(item, dict) or not str(item.get("name", "")).strip() or item.get("tier") not in count:
            raise invalid(f"Món {number}: cần name và tier S, A, B, C hoặc D")
        count[item["tier"]] += 1
        if count[item["tier"]] > visual_templates.PER_TIER:
            raise invalid(f"Hàng {item['tier']} chứa tối đa {visual_templates.PER_TIER} món")
    title = params.get("title")
    return items, (str(title).strip() or None) if title else None


def _arena(db: DbSession, storage: DirectoryStorage, video: Video, scene: Scene) -> tuple[str, Image.Image, list]:
    """(markup builder arguments, the split photo, sounds) of a compare round scene."""
    from . import compare as compare_module

    if not video.compare or scene.layout != "vs_split":
        raise invalid("vs_arena chỉ dùng cho cảnh hiệp (vs_split) của video so sánh")
    found = compare_module.round_of(video.compare, scene.criterion_key)
    if found is None:
        raise invalid("Cảnh này chưa gắn hiệp nào (criterion_key)")
    if not scene.image_key or not storage.exists(scene.image_key):
        raise invalid("Cảnh cần ảnh nửa trái (A) trước")
    right = storage.path(scene.image_b_key) if scene.image_b_key and storage.exists(scene.image_b_key) else None
    return found, split_frame(storage.path(scene.image_key), right, None), []


def set_template(db: DbSession, storage: DirectoryStorage, me, scene_id: int, template: str, params: dict) -> dict:
    """Lays an effect template over the scene (visual_templates.py): made as a "Cảnh động" clip by the motion job, with
    its sounds. The templates and their parameters: `price_slam` (`product_ref`, `price_deal`, `price_ref`, `badge`; what is
    left out comes from the product's price or the scene's series card), `hud_specs` (`callouts`, `rings`),
    `checklist_stamp` (`items`, `final`), `hologram_in`, `tier_board` (`items`, `title`) and `vs_arena` (from the compare
    data). The first four need a cut-out scene; the others do not."""
    from sqlalchemy import select

    from . import motion, series_cards, series_clip
    from .models import SceneSound

    if template not in visual_templates.TEMPLATES:
        raise invalid(f"template phải là một trong {', '.join(visual_templates.TEMPLATES)}")
    if unknown := set(params) - PARAMS[template]:
        raise invalid(f"{template} không có tham số {', '.join(sorted(unknown))}")
    badge = params.get("badge")
    if badge not in (None, "sale", "hot"):
        raise invalid("badge phải là sale, hot hoặc bỏ trống")
    video, scene = lock_scene_unlocked(db, scene_id)
    if scene.video_key and not (scene.motion or {}).get("clip_key"):
        raise invalid("Cảnh đang là clip của người dùng; mẫu hiệu ứng dựng thay cho ảnh của cảnh")
    cut = bool(scene.visual) and scene.visual.get("kind") == "cutout"
    if template in NEEDS_CUTOUT and not cut:
        raise invalid(f"{template} cần cảnh có hình cutout (set_scene_visual)")
    seconds = max(motion.MIN_SECONDS, min(motion.MAX_SECONDS, float(scene.seconds)))
    atlas: Image.Image | None = None
    if cut:
        atlas = studio_image(db, video, scene, storage)
    elif template in ("price_slam", "checklist_stamp"):
        atlas = backdrop(scene, storage)
    stored: dict = {}
    if template == series_clip.CARD:
        if not series_clip.available():
            raise invalid("scene_card cần Remotion trên máy chủ")
        index, total = params.get("index"), params.get("total")
        if not isinstance(index, int) or not isinstance(total, int) or not 1 <= index <= total:
            raise invalid("scene_card cần index và total là số nguyên, 1 ≤ index ≤ total")
        props = series_clip.card_props(index, total, seconds)
        return _finish_remotion(
            db, storage, me, scene, template, {"index": index, "total": total}, props, {"photo": scene.image_key}
        )
    if template in series_clip.COMPARE_ONLY:
        return _compare_scene(db, storage, me, video, scene, template, params, seconds)
    if template == "price_slam":
        ref = params.get("product_ref") or (scene.series_card or {}).get("product_ref")
        product = db.get(AffiliateProduct, ref) if ref else product_of(db, video, scene)
        deal = params.get("price_deal") or (product.price if product is not None else None)
        if not deal or deal <= 0:
            raise invalid(
                "Thiếu giá deal (template_price_missing): truyền price_deal hoặc dùng sản phẩm có giá trong kho"
            )
        reference = params.get("price_ref")
        percent = series_cards.percent_off(deal, reference)
        markup = visual_templates.price_slam_html(deal, reference, percent, badge, seconds)
        stored = {"price_deal": deal, "price_ref": reference, "badge": badge, "product_ref": ref}
        beeps = visual_templates.sound_times(seconds, bool(percent or badge))
    elif template == "hud_specs":
        asset = db.get(Cutout, scene.visual["cutout"]["asset_id"])
        if asset is None or asset.status != "done" or not asset.key or not storage.exists(asset.key):
            raise invalid("Ảnh tách nền của cảnh chưa xong")
        with Image.open(storage.path(asset.key)) as product_image:
            size = product_image.size
        drawn, raw = _callouts(params.get("callouts"), size, scene.visual["cutout"])
        rings = bool(params.get("rings", True))
        markup = visual_templates.hud_specs_html(drawn, rings, seconds)
        stored = {"callouts": raw, "rings": rings}
        beeps = [("pop", at) for at in visual_templates.hud_times(seconds, len(drawn))]
    elif template == "checklist_stamp":
        items, final = _checklist(params)
        markup = visual_templates.checklist_stamp_html(items, final, seconds)
        stored = {"items": items, "final": final}
        beeps = visual_templates.stamp_sounds(items, seconds)
    elif template == "hologram_in":
        markup, beeps = visual_templates.hologram_in_html(seconds), []
    elif template == "parts_table":
        items, title, total, budget = _parts(params)
        markup = visual_templates.parts_table_html(title, items, total, budget, seconds)
        stored = {"items": items, "title": title, "total": total, "budget": budget}
        beeps = visual_templates.parts_sounds(items, seconds, bool(total or any(i["price"] for i in items)))
    elif template == "qa_reveal":
        question, lines, kicker = _qa(params)
        markup = visual_templates.qa_reveal_html(question, lines, kicker, seconds)
        stored = {"question": question, "answers": lines, "kicker": kicker}
        beeps = visual_templates.qa_sounds(len(lines), seconds)
    elif template == "steps_flow":
        steps, title = _steps(params)
        markup = visual_templates.steps_flow_html(title, steps, seconds)
        stored = {"steps": steps, "title": title}
        beeps = visual_templates.steps_sounds(len(steps), seconds)
    elif template == "legend":
        product, year, price, points, verdict = _legend(params)
        markup = visual_templates.legend_html(product, year, price, points, verdict, seconds)
        stored = {"product": product, "year": year, "price": price, "points": points, "verdict": verdict}
        beeps = visual_templates.legend_sounds(len(points), bool(verdict), seconds)
    elif template == "spec_versus":
        game, release, low, rec = _specs(params)
        markup = visual_templates.spec_versus_html(game, release, low, rec, seconds)
        stored = {"game": game, "release": release, "min": low, "rec": rec}
        beeps = visual_templates.spec_sounds(
            sum(1 for key, _ in visual_templates.SPEC_KEYS if low.get(key) or rec.get(key)), seconds
        )
    elif template == "price_guess":
        name, hint, price = _guess(params)
        markup = visual_templates.price_guess_html(name, hint, price, seconds)
        stored = {"name": name, "hint": hint, "price": price}
        beeps = visual_templates.guess_sounds(seconds)
    elif template == "series_title":
        label = " ".join(str(params.get("label") or "SERIES").split())
        episode = params.get("episode") if isinstance(params.get("episode"), int) else None
        if series_clip.available():
            keys = [scene.image_key] if scene.image_key else []
            keys += list(
                db.scalars(
                    select(Scene.image_key)
                    .where(Scene.video_id == scene.video_id, Scene.image_key.is_not(None), Scene.id != scene.id)
                    .order_by(Scene.position, Scene.id)
                )
            )
            picture = next((key for key in keys if storage.exists(key)), None)
            title_text = " ".join((scene.text or "").split()) or label
            props = series_clip.title_props(label, episode, title_text, seconds)
            return _finish_remotion(
                db, storage, me, scene, template, {"label": label, "episode": episode}, props, {"title": picture}
            )
        atlas = title_picture(scene, storage, db)
        markup = visual_templates.series_title_html(label, episode, seconds, atlas is not None)
        stored = {"label": label, "episode": episode}
        beeps = visual_templates.series_title_sounds(seconds)
    elif template == "tier_board":
        items, title = _tier_items(params)
        markup = visual_templates.tier_board_html(items, title, seconds)
        stored = {"items": items, "title": title}
        beeps = visual_templates.tier_sounds(items, seconds)
    else:
        (number, item), atlas, _ = _arena(db, storage, video, scene)
        info = video.compare
        if series_clip.available():
            props = series_clip.vs_props(
                number + 1,
                item["label"],
                {"name": compare_label(info, "a"), "value": item["a"], "unit": item["unit"]},
                {"name": compare_label(info, "b"), "value": item["b"], "unit": item["unit"]},
                item["winner"],
                seconds,
                "SO SÁNH",
            )
            return _finish_remotion(
                db, storage, me, scene, template, {}, props, {"a": scene.image_key, "b": scene.image_b_key}
            )
        markup = visual_templates.vs_arena_html(
            number + 1,
            item["label"],
            {"name": compare_label(info, "a"), "value": item["a"], "unit": item["unit"]},
            {"name": compare_label(info, "b"), "value": item["b"], "unit": item["unit"]},
            item["winner"],
            seconds,
        )
        beeps = visual_templates.arena_sounds(seconds)
    if template in ("price_slam", "checklist_stamp") and not cut and series_clip.available():
        if template == "price_slam":
            percent = series_cards.percent_off(stored["price_deal"], stored.get("price_ref"))
            props = series_clip.price_props(stored, percent, seconds)
        else:
            props = series_clip.stamp_props(stored, seconds)
        return _finish_remotion(db, storage, me, scene, template, stored, props, {"bg": scene.image_key})
    if template in series_clip.GENERIC and series_clip.available():
        props = series_clip.generic_props(template, stored, seconds)
        return _finish_remotion(db, storage, me, scene, template, stored, props, {})
    jpeg = None
    if atlas is not None:
        buffer = io.BytesIO()
        atlas.convert("RGB").save(buffer, "JPEG", quality=92)
        jpeg = (buffer.getvalue(), "jpg")
    card = dict(scene.series_card or {})
    for sound_id in card.pop("template_sounds", []):
        if (sound := db.get(SceneSound, sound_id)) is not None:
            db.delete(sound)
    scene.series_card = card
    sounds = [series_cards._sound(db, scene, name, at) for name, at in beeps]
    series_cards._remember(scene, "template", [], sounds)
    scene.visual = {**(scene.visual or {"kind": "photo"}), "template": template, "template_params": stored}
    db.flush()
    return motion.request(db, storage, scene_id, markup, seconds, me, atlas=jpeg)


def _compare_scene(db, storage, me, video, scene, template: str, params: dict, seconds: float) -> dict:
    """The product introduction and the survey of a "So sánh" video, drawn by Remotion only (series_clip.py)."""
    from . import series_clip

    if not video.compare:
        raise invalid(f"{template} chỉ dùng cho video so sánh")
    if not series_clip.available():
        raise invalid(f"{template} cần Remotion trên máy chủ")
    info = video.compare
    if template == "product_intro":
        side = params.get("side")
        if side not in ("a", "b"):
            raise invalid("product_intro cần side là a hoặc b")
        product = info[f"product_{side}"]
        props = series_clip.intro_props(compare_label(info, side), product.get("price_deal"), seconds)
        pictures = {"p": scene.image_b_key if side == "b" and scene.image_b_key else scene.image_key}
        stored = {"side": side}
    elif template == "verdict_board":
        rounds = info.get("criteria") or []
        wins_a = sum(1 for item in rounds if item.get("winner") in ("a", "tie"))
        wins_b = sum(1 for item in rounds if item.get("winner") in ("b", "tie"))
        props = series_clip.verdict_props(compare_label(info, "a"), compare_label(info, "b"), wins_a, wins_b, seconds)
        pictures = {"a": scene.image_key, "b": scene.image_b_key}
        stored = {}
    else:
        props = series_clip.poll_props(compare_label(info, "a"), compare_label(info, "b"), seconds)
        pictures = {"a": scene.image_key, "b": scene.image_b_key}
        stored = {}
    return _finish_remotion(db, storage, me, scene, template, stored, props, pictures)


def _finish_remotion(db, storage, me, scene, template: str, stored: dict, props: dict, pictures: dict) -> dict:
    """The Remotion clip of a template (series_clip.py): the same bookkeeping as the HyperFrames one, without its sounds."""
    from . import series_clip as clip
    from .models import SceneSound

    card = dict(scene.series_card or {})
    for sound_id in card.pop("template_sounds", []):
        if (sound := db.get(SceneSound, sound_id)) is not None:
            db.delete(sound)
    scene.series_card = card
    scene.visual = {**(scene.visual or {"kind": "photo"}), "template": template, "template_params": stored}
    db.flush()
    owner = db.get(Video, scene.video_id)
    props = {**props, "theme": clip.theme_of(owner.series_code if owner else None)}
    return clip.request(db, storage, scene.id, props, pictures, me)


def compare_label(info: dict, side: str) -> str:
    from . import compare as compare_module

    return compare_module.side_label(info, side)


def lock_scene_unlocked(db: DbSession, scene_id: int) -> tuple[Video, Scene]:
    from .videos import ensure_unlocked, lock_scene

    video, scene = lock_scene(db, scene_id)
    ensure_unlocked(db, video)
    return video, scene


def issues(db: DbSession, video: Video, scenes: list[Scene]) -> tuple[list[Issue], list[Issue]]:
    """(blocking, warnings) of the picture layer, spec section 11: a cut-out scene whose cut is missing or not done is
    blocking; one whose cut the check doubted, or whose product's own theme differs from the one in use, warns."""
    blocking, warnings = [], []
    for scene in scenes:
        if not scene.visual or scene.visual.get("kind") != "cutout":
            continue
        asset = db.get(Cutout, scene.visual["cutout"]["asset_id"])
        if asset is None or asset.status == "failed":
            blocking.append(
                Issue(
                    "Cảnh dùng ảnh tách nền nhưng ảnh chưa có hoặc tách lỗi (visual_cutout_missing)", scene.id, "image"
                )
            )
            continue
        if asset.status == "queued":
            blocking.append(
                Issue(
                    "Ảnh tách nền của cảnh đang được tách, đợi xong rồi render (visual_cutout_missing)",
                    scene.id,
                    "image",
                )
            )
            continue
        warnings.extend(
            Issue(f"{item['message']} ({item['code']})", scene.id, "image") for item in asset.warnings or []
        )
        for item in (scene.visual.get("template_params") or {}).get("callouts") or []:
            if not item.get("source"):
                warnings.append(
                    Issue(f"Thông số “{item.get('label', '')}” chưa có nguồn (hud_missing_source)", scene.id, "image")
                )
        if len((scene.visual.get("template_params") or {}).get("callouts") or []) > visual_templates.MAX_CALLOUTS:
            warnings.append(Issue("Quá 4 callout trong một cảnh (hud_too_many)", scene.id, "image"))
        product = product_of(db, video, scene)
        own = (scene.visual or {}).get("theme") or video.theme
        if product is not None and visual_themes.is_theme(product.color_theme) and own and own != product.color_theme:
            warnings.append(
                Issue(
                    f"Bộ màu {own} khác màu thật của sản phẩm ({product.color_theme}) (visual_theme_mismatch)",
                    scene.id,
                    "image",
                )
            )
    return blocking, warnings


def payload(db: DbSession, video: Video) -> dict:
    return {"theme": video.theme, "theme_in_use": visual_themes.video_theme(video)}


def role_transitions(db: DbSession, video_id: int) -> dict:
    """The default transitions by the scene's role (spec section 8), laid only on scenes that have none of their own:
    the first content scene after the title (a new part) `digital_scan`, the last scene (the conclusion)
    `light_sweep_wipe`, and in a compare video every round after the first `glitch_rgb`. Returns what was set."""
    from .videos import ensure_unlocked, lock_video, split_scenes

    video = lock_video(db, video_id)
    ensure_unlocked(db, video)
    _, scenes = split_scenes(db, video)
    chosen: dict[int, str] = {}
    if scenes:
        chosen[scenes[0].id] = "digital_scan"
    if len(scenes) > 1:
        chosen[scenes[-1].id] = "light_sweep_wipe"
    rounds = [scene for scene in scenes if scene.layout == "vs_split"]
    for scene in rounds[1:]:
        chosen[scene.id] = "glitch_rgb"
    changed = {}
    for scene in scenes:
        if scene.id in chosen and not scene.transition:
            scene.transition = chosen[scene.id]
            changed[scene.id] = chosen[scene.id]
    db.flush()
    return {"video": video, "set": changed}
