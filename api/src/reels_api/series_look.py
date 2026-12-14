"""One call that gives a series or compare video its moving look: every scene that has a template for its job gets that
template (a "Cảnh động" clip made by the motion job), and the default transitions by role are laid.

Compare rounds get `vs_arena`; a tier list's scenes get `tier_board` with the board as it stands at that scene. The
templates that need a cut-out product (`price_slam`, `checklist_stamp`, `hologram_in`) are not laid here, because the cut
is a job of its own that a member starts first; they are reported as `skipped` with the reason. Nothing is laid on a scene
that already has a template, so a member's choice stays. Decision: docs/decisions/2026-12-14-series-look.md."""

from sqlalchemy.orm import Session as DbSession

from . import visual
from .models import Scene
from .videos import split_scenes


def tier_boards(scenes: list[Scene]) -> dict[int, list[dict]]:
    """For each scene that drops an item or shows the board: the items standing at that scene (the earlier scenes' and
    its own, a later placement of the same name replacing the older one)."""
    standing: list[dict] = []
    found: dict[int, list[dict]] = {}
    for scene in scenes:
        data = scene.series_card or {}
        item = data.get("tier_item")
        if item:
            standing = [old for old in standing if old["name"] != item["name"]] + [
                {"name": item["name"], "tier": item["tier"]}
            ]
        if item or data.get("board"):
            found[scene.id] = list(standing)
    return found


def _drop_still_card(db: DbSession, scene: Scene) -> None:
    """The moving price replaces the still price card: its picture layer, text and sticker go, the price data stays."""
    from . import series_cards
    from .routes_layers import is_card_layer

    for layer in list(scene.layers):
        if is_card_layer(layer):
            db.delete(layer)
    series_cards._clear(db, scene, "product")
    db.flush()


def apply(db: DbSession, storage, me, video_id: int) -> dict:
    from .videos import lock_video

    video = lock_video(db, video_id)
    _, scenes = split_scenes(db, video)
    done: list[dict] = []
    skipped: list[dict] = []
    boards = tier_boards(scenes) if video.series_code == "tier_list" else {}
    for scene in scenes:
        if (scene.visual or {}).get("template"):
            continue
        if video.compare and scene.layout == "vs_split":
            template, params = "vs_arena", {}
        elif (scene.series_card or {}).get("price_deal") and not (scene.series_card or {}).get("reveal"):
            card = scene.series_card
            template = "price_slam"
            params = {"price_deal": card["price_deal"], "price_ref": card.get("price_ref")}
            if card.get("product_ref"):
                params["product_ref"] = card["product_ref"]
            if card.get("badge") in ("sale", "hot"):
                params["badge"] = card["badge"]
        elif scene.id in boards:
            template, params = "tier_board", {"items": boards[scene.id], "title": (video.title or "")[:40] or None}
        else:
            continue
        try:
            if template == "price_slam":
                _drop_still_card(db, scene)
            visual.set_template(db, storage, me, scene.id, template, params)
            done.append({"scene_id": scene.id, "template": template})
        except Exception as error:  # a scene without its photo yet: report it, keep going with the others
            skipped.append(
                {"scene_id": scene.id, "template": template, "reason": getattr(error, "message", str(error))}
            )
    transitions = visual.role_transitions(db, video_id)["set"]
    return {"templates": done, "skipped": skipped, "transitions_set": transitions}
