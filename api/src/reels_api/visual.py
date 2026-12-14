"""The picture layer of a scene (docs/decisions/2026-12-15-visual-layer-phase-a.md): `scenes.visual` says how the scene's
picture is made. `photo` (or none) is the scene's own photo as before; `cutout` is a product picture with its background
taken away (cutout.py) placed in the studio of the video's theme (reels_render.studio). The studio picture is drawn here,
at render time, and handed to the renderer as the scene's photo: the render core is untouched.

Not made yet (Giai đoạn B and later of the spec): `model3d`, `split`, effect templates and the four new transitions; asking
for them names that in the error instead of storing what would never be drawn."""

import io
import re
from pathlib import Path

from PIL import Image
from sqlalchemy.orm import Session as DbSession

from reels_render.studio import STUDIOS, background, point_on_frame, studio_frame
from reels_render.versus import split_frame

from . import parts3d, visual_templates, visual_themes
from .errors import ApiError
from .models import AffiliateProduct, Cutout, Scene, Video
from .script_rules import Issue
from .storage import DirectoryStorage

THUMB = 56  # px, a tier board chip's picture
KINDS = ("photo", "cutout", "model3d")
LATER = ("split",)
MOTION_PARAMS = {
    "start_deg",
    "speed_deg_s",
    "float_amp",
    "arc_deg",
    "elev_from",
    "elev_to",
    "flip_end_s",
    "land_s",
    "dur_s",
    "holo_s",
    "solidify_s",
    "at_s",
    "intensity",
}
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
    if kind == "model3d":
        spec = raw.get("model3d") or {}
        if not parts3d.is_model(spec.get("model_id")):
            raise invalid(f"model3d.model_id phải là một trong {', '.join(parts3d.MODELS)} (xem list_models)")
        motion = spec.get("motion", "turntable")
        if motion not in parts3d.MOTIONS:
            raise invalid(f"model3d.motion phải là một trong {', '.join(parts3d.MOTIONS)}")
        params = spec.get("motion_params") or {}
        if (
            not isinstance(params, dict)
            or set(params) - MOTION_PARAMS
            or not all(isinstance(v, int | float) for v in params.values())
        ):
            raise invalid(f"model3d.motion_params chỉ nhận số, với các khoá {', '.join(sorted(MOTION_PARAMS))}")
        return {
            "kind": "model3d",
            "theme": theme,
            "model3d": {"model_id": spec["model_id"], "motion": motion, "motion_params": params},
        }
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


def is_model3d(scene: Scene) -> bool:
    return bool(scene.visual) and scene.visual.get("kind") == "model3d"


def make_model3d(
    db: DbSession, storage: DirectoryStorage, me, scene_id: int, callouts: list[dict] | None = None
) -> dict:
    """Queues the motion job that draws the scene's 3D part (spec 5, 6): the studio background under a canvas that
    `models3d.js` draws, with HUD lines that follow the model's anchors when `callouts` are given."""
    from . import motion

    video, scene = lock_scene_unlocked(db, scene_id)
    if not is_model3d(scene):
        raise invalid("Cảnh chưa có hình model3d (set_scene_visual)")
    spec = scene.visual["model3d"]
    theme = visual_themes.scene_theme(video, scene, product_of(db, video, scene))
    seconds = max(motion.MIN_SECONDS, min(motion.MAX_SECONDS, float(scene.seconds)))
    times = parts3d.hud_times(seconds, len(callouts or []))
    shown = [
        {
            "anchor": c["anchor"],
            "label": str(c["label"])[:40],
            "value": c["value"],
            "unit": str(c.get("unit") or "")[:12],
            "at": at,
        }
        for c, at in zip(callouts or [], times, strict=True)
    ]
    markup = parts3d.model3d_markup(spec["model_id"], theme, spec["motion"], spec["motion_params"], seconds, shown)
    jpeg = io.BytesIO()
    background("neon", visual_themes.THEMES[theme]["led"]).convert("RGB").save(jpeg, "JPEG", quality=92)
    return motion.request(db, storage, scene_id, markup, seconds, me, atlas=(jpeg.getvalue(), "jpg"))


def model_callouts(scene: Scene, raw: object) -> list[dict]:
    """HUD callouts for a 3D scene: {anchor (one of the model's), label, value, unit?, source?}."""
    anchors = parts3d.MODELS[scene.visual["model3d"]["model_id"]]["anchors"]
    if not isinstance(raw, list) or not raw:
        raise invalid("hud_specs cần callouts: mỗi mục {anchor, label, value, unit, source}")
    if len(raw) > visual_templates.MAX_CALLOUTS + 2:
        raise invalid(
            f"Tối đa {visual_templates.MAX_CALLOUTS + 2} callout một cảnh (khuyên {visual_templates.MAX_CALLOUTS})"
        )
    for number, item in enumerate(raw, 1):
        if not isinstance(item, dict) or item.get("anchor") not in anchors:
            raise invalid(f"callout {number}: anchor phải là một trong {', '.join(anchors)}")
        if not str(item.get("label", "")).strip() or item.get("value") in (None, ""):
            raise invalid(f"callout {number}: cần label và value")
    return raw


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
}
NEEDS_CUTOUT = {"price_slam", "hud_specs", "checklist_stamp", "hologram_in"}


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
        if unknown := set(item) - {"name", "tier", "cutout_id"}:
            raise invalid(f"Món {number} không có trường {', '.join(sorted(unknown))}")
        if item.get("cutout_id") is not None and not isinstance(item["cutout_id"], int):
            raise invalid(f"Món {number}: cutout_id là số id ảnh tách nền")
        count[item["tier"]] += 1
        if count[item["tier"]] > visual_templates.PER_TIER:
            raise invalid(f"Hàng {item['tier']} chứa tối đa {visual_templates.PER_TIER} món")
    title = params.get("title")
    return items, (str(title).strip() or None) if title else None


def _thumbs(db: DbSession, storage: DirectoryStorage, items: list[dict]) -> list[dict]:
    """The items with `thumb`: a small data URI of each item's cut-out picture (`cutout_id`), for the tier board chips.
    Inlined because the markup may not point outside; small and palette-coloured to stay far under motion.MAX_MARKUP."""
    import base64

    made = []
    for number, item in enumerate(items, 1):
        found = item.get("cutout_id")
        if found is None:
            made.append(item)
            continue
        asset = db.get(Cutout, found)
        if asset is None or asset.status != "done" or not asset.key or not storage.exists(asset.key):
            raise invalid(f"Món {number}: ảnh tách nền {found} chưa có hoặc chưa xong")
        with Image.open(storage.path(asset.key)) as source:
            small = source.convert("RGBA")
        small.thumbnail((THUMB, THUMB))
        out = io.BytesIO()
        small.quantize(colors=48, method=Image.Quantize.FASTOCTREE).save(out, "PNG", optimize=True)
        made.append({**item, "thumb": "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()})
    return made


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
    from . import motion, series_cards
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
    if is_model3d(scene):
        if template != "hud_specs":
            raise invalid("Cảnh model3d hiện chỉ gắn thêm được hud_specs (callout bám theo anchor của mô hình)")
        callouts = model_callouts(scene, params.get("callouts"))
        scene.visual = {**scene.visual, "template": "hud_specs", "template_params": {"callouts": callouts}}
        db.flush()
        return make_model3d(db, storage, me, scene_id, callouts)
    cut = bool(scene.visual) and scene.visual.get("kind") == "cutout"
    if template in NEEDS_CUTOUT and not cut:
        raise invalid(f"{template} cần cảnh có hình cutout (set_scene_visual)")
    seconds = max(motion.MIN_SECONDS, min(motion.MAX_SECONDS, float(scene.seconds)))
    atlas: Image.Image | None = None
    if cut:
        atlas = studio_image(db, video, scene, storage)
    stored: dict = {}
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
    elif template == "tier_board":
        items, title = _tier_items(params)
        markup = visual_templates.tier_board_html(_thumbs(db, storage, items), title, seconds)
        stored = {"items": items, "title": title}
        beeps = visual_templates.tier_sounds(items, seconds)
    else:
        (number, item), atlas, _ = _arena(db, storage, video, scene)
        info = video.compare
        markup = visual_templates.vs_arena_html(
            number + 1,
            item["label"],
            {"name": compare_label(info, "a"), "value": item["a"], "unit": item["unit"]},
            {"name": compare_label(info, "b"), "value": item["b"], "unit": item["unit"]},
            item["winner"],
            seconds,
        )
        beeps = visual_templates.arena_sounds(seconds)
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
    models = [scene for scene in scenes if is_model3d(scene)]
    for scene in models:
        chosen = (scene.visual.get("model3d") or {}).get("model_id")
        if not parts3d.is_model(chosen):
            blocking.append(
                Issue(f"Model 3D “{chosen}” không có trong thư viện (visual_model_unknown)", scene.id, "image")
            )
        callouts = (scene.visual.get("template_params") or {}).get("callouts") or []
        warnings.extend(
            Issue(f"Thông số “{item.get('label', '')}” chưa có nguồn (hud_missing_source)", scene.id, "image")
            for item in callouts
            if not item.get("source")
        )
        if len(callouts) > visual_templates.MAX_CALLOUTS:
            warnings.append(Issue("Quá 4 callout trong một cảnh (hud_too_many)", scene.id, "image"))
        if re.search(r"\b(rtx|gtx|rx|ryzen|core i\d|i[3579]-\d{4,5})\s*\d*", scene.text or "", re.I):
            warnings.append(
                Issue(
                    "Lời nhắc tên linh kiện cụ thể nhưng hình là model 3D chung (visual_brand_on_generic)",
                    scene.id,
                    "image",
                )
            )
    if len(models) > parts3d.MAX_PER_VIDEO:
        warnings.append(
            Issue(
                f"Video có {len(models)} cảnh model 3D, nên tối đa {parts3d.MAX_PER_VIDEO} (visual_model3d_many)",
                None,
                "image",
            )
        )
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
