"""One call that gives a series or compare video its moving look: every scene that has a template for its job gets that
template (a "Cảnh động" clip made by the motion job), and the default transitions by role are laid.

Compare rounds get `vs_arena`; a tier list's scenes get `tier_board` with the board as it stands at that scene. The
templates that need a cut-out product (`price_slam`, `checklist_stamp`, `hologram_in`) are not laid here, because the cut
is a job of its own that a member starts first; they are reported as `skipped` with the reason. Nothing is laid on a scene
that already has a template, so a member's choice stays. Decision: docs/decisions/2026-12-14-series-look.md."""

from sqlalchemy.orm import Session as DbSession

from . import series_clip, visual, visual_templates
from .errors import ApiError
from .models import Scene
from .videos import split_scenes

PARTS_SERIES = ("cau_hinh_ngan_sach", "pc_theo_nghe", "nang_cap_may_cu", "giai_dap", "deal_tuan", "setup_goc_may")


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


def parts_of(video) -> tuple[list[dict], int | None, int | None] | None:
    """(rows, total, budget) of a series that lists parts, from its data; None when there is nothing to list."""
    data = video.series_data or {}
    source = data.get("upgrades") or data.get("parts") or data.get("items") or []
    rows = [
        {
            "role": str(row.get("role") or f"DEAL {number}"),
            "name": str(row.get("name") or ""),
            "price": row.get("price_deal"),
        }
        for number, row in enumerate(source, 1)
        if row.get("name")
    ][: visual_templates.MAX_PARTS]
    if not rows:
        return None
    return rows, data.get("total"), data.get("budget")


def qa_of(video) -> tuple[str, list[str]] | None:
    """(question, answers) of a "Giải đáp" episode: its verdicts, else its parts, then the suggestion as the last line."""
    data = video.series_data or {}
    question = data.get("question")
    if not question:
        return None
    lines = [f"{v['case']}: {v['result']}" for v in data.get("verdicts") or []]
    if not lines:
        lines = [p["name"] for p in data.get("parts") or []]
    if suggest := (data.get("suggest") or {}).get("text"):
        lines.append(suggest)
    lines = lines[-visual_templates.MAX_ANSWERS :]
    return (question, lines) if lines else None


def single_of(video, content: list[Scene]) -> dict[int, tuple[str, dict]]:
    """The one template a series' data asks for (steps, legend, specs, guesses, checks), by scene id."""
    data, code = video.series_data or {}, video.series_code
    if not content or not data:
        return {}
    first, last = content[0].id, content[-1].id
    if code == "sua_loi_pc" and data.get("steps"):
        steps = [
            {"title": step["title"], "detail": step.get("detail", ""), "risk": step.get("risk", "none")}
            for step in data["steps"][: visual_templates.MAX_STEPS]
        ]
        return {first: ("steps_flow", {"steps": steps, "title": data.get("symptom") or "CÁC BƯỚC"})}
    if code == "meo_30s" and data.get("steps"):
        steps = [{"title": text} for text in data["steps"][: visual_templates.MAX_STEPS]]
        return {first: ("steps_flow", {"steps": steps, "title": data.get("tip") or "MẸO 30 GIÂY"})}
    if code == "huyen_thoai" and data.get("launch_year"):
        params = {
            "product": data["product"],
            "year": data["launch_year"],
            "price": data.get("launch_price") or "",
            "points": data.get("why") or [],
            "verdict": data.get("today_verdict") or "",
        }
        return {first: ("legend", params)}
    if code == "cau_hinh_game_moi" and data.get("game"):
        params = {
            "game": data["game"],
            "release": data.get("release_date") or "",
            "min": data.get("min") or {},
            "rec": data.get("recommended") or {},
        }
        return {first: ("spec_versus", params)}
    if code == "doan_gia" and data.get("mode", "guess_price") == "guess_price":
        return {
            scene.id: (
                "price_guess",
                {"name": item.get("name") or "Sản phẩm", "hint": item.get("hint") or "", "price": item["price_deal"]},
            )
            for scene, item in zip(content[1:] or content, data.get("items") or [], strict=False)
        }
    if code == "hang_re" and 2 <= len(data.get("checks") or []) <= visual_templates.MAX_ITEMS:
        items = [{"label": check["label"], "verdict": check["verdict"]} for check in data["checks"]]
        return {last: ("checklist_stamp", {"items": items, "final": data.get("final")})}
    return {}


def _label_of(video) -> str:
    """The series' name for the title scene's chip ("So sánh" for a compare video); empty for a video of no series."""
    from . import series

    if video.compare:
        return "So sánh"
    return (series.CATALOG.get(video.series_code or "") or {}).get("name", "")


def compare_scenes(video, scenes: list[Scene]) -> dict[int, tuple[str, dict]]:
    """The "So sánh" scenes that are not a round: the two product introductions before the first round and the survey after
    the verdict."""
    if not video.compare:
        return {}
    out: dict[int, tuple[str, dict]] = {}
    content = [scene for scene in scenes if not scene.is_title]
    first = next((i for i, scene in enumerate(content) if scene.layout == "vs_split"), None)
    if first is not None:
        for side, scene in zip(("a", "b"), content[:first][:2], strict=False):
            out[scene.id] = ("product_intro", {"side": side})
    verdict = next((i for i, scene in enumerate(content) if scene.layout == "vs_verdict"), None)
    if verdict is not None:
        out[content[verdict].id] = ("verdict_board", {})
    if verdict is not None and verdict + 1 < len(content):
        out[content[verdict + 1].id] = ("survey_poll", {})
    return out


def pending(db: DbSession, video) -> list[tuple[Scene, str, dict]]:
    """(scene, template, params) of every scene the video's data asks a template for that has none yet, in scene order."""
    title_scene, scenes = split_scenes(db, video)
    title = " ".join(((title_scene.text if title_scene else "") or video.topic or "").split())
    boards = tier_boards(scenes) if video.series_code == "tier_list" else {}
    content = [scene for scene in scenes if not scene.is_title]
    wanted: dict[int, tuple[str, dict]] = {}
    wanted.update(single_of(video, content))
    if content and video.series_code == "giai_dap" and (asked := qa_of(video)):
        wanted[content[0].id] = ("qa_reveal", {"question": asked[0], "answers": asked[1]})
    if (
        (len(content) > 1 or not wanted)
        and content
        and video.series_code in PARTS_SERIES
        and (listed := parts_of(video))
    ):
        rows, total, budget = listed
        wanted[content[-1].id] = (
            "parts_table",
            {"items": rows, "title": title[:40], "total": total, "budget": budget},
        )
    comparing = compare_scenes(video, scenes) if series_clip.available() else {}
    taken = {*wanted, *comparing, *boards}
    cards = {}
    if video.series_code:
        free = [
            scene
            for scene in content
            if scene.id not in taken
            and not scene.layout
            and not (scene.series_card or {}).get("price_deal")
            and not (scene.video_key and not (scene.motion or {}).get("clip_key"))
        ]
        cards = {scene.id: number for number, scene in enumerate(free, 1)} if series_clip.available() else {}
    found = []
    label = _label_of(video)
    if (
        title_scene is not None
        and label
        and not (title_scene.visual or {}).get("template")
        and not (title_scene.motion or {}).get("pending")
    ):
        found.append((title_scene, "series_title", {"label": label, "episode": video.episode_no}))
    for scene in scenes:
        if (scene.visual or {}).get("template") or (scene.motion or {}).get("pending"):
            continue
        if scene.id in wanted:
            template, params = wanted[scene.id]
        elif video.compare and scene.layout == "vs_split":
            template, params = "vs_arena", {}
        elif scene.id in comparing:
            template, params = comparing[scene.id]
        elif (scene.series_card or {}).get("price_deal") and not (scene.series_card or {}).get("reveal"):
            card = scene.series_card
            template = "price_slam"
            params = {"price_deal": card["price_deal"], "price_ref": card.get("price_ref")}
            if card.get("product_ref"):
                params["product_ref"] = card["product_ref"]
            if card.get("badge") in ("sale", "hot"):
                params["badge"] = card["badge"]
        elif scene.id in boards:
            template, params = "tier_board", {"items": boards[scene.id], "title": title[:40] or None}
        elif cards and scene.id in cards:
            template, params = series_clip.CARD, {"index": cards[scene.id], "total": len(cards)}
        else:
            continue
        found.append((scene, template, params))
    return found


LOOK = "look"  # video.options key: the moving look is being laid, one template per finished job (a video runs one job at a time)


def step(db: DbSession, storage, me, video) -> dict:
    """Lays the next template (one motion job) and returns what was queued; with nothing left the mark is cleared. A
    scene that cannot take its template (no photo yet) is reported once and left, so the chain never stops on it."""
    skipped: list[dict] = []
    for scene, template, params in pending(db, video):
        if scene.id in set((video.options or {}).get("look_skipped") or []):
            continue
        try:
            if template == "price_slam":
                _drop_still_card(db, scene)
            visual.set_template(db, storage, me, scene.id, template, params)
            return {"queued": {"scene_id": scene.id, "template": template}, "skipped": skipped}
        except ApiError as error:
            skipped.append({"scene_id": scene.id, "template": template, "reason": error.message})
            options = dict(video.options or {})
            options["look_skipped"] = [*(options.get("look_skipped") or []), scene.id]
            video.options = options
    options = dict(video.options or {})
    options.pop(LOOK, None)
    options.pop("look_skipped", None)
    video.options = options
    return {"queued": None, "skipped": skipped}


def apply(db: DbSession, storage, me, video_id: int) -> dict:
    """Marks the video for the moving look, lays the transitions by role and queues the first template; each finished motion
    job queues the next (`after_motion`)."""
    from .videos import lock_video

    video = lock_video(db, video_id)
    transitions = visual.role_transitions(db, video_id)["set"]
    options = dict(video.options or {})
    options[LOOK] = True
    options.pop("look_skipped", None)
    video.options = options
    total = len(pending(db, video))
    first = step(db, storage, me, video)
    return {"templates_total": total, "transitions_set": transitions, **first}


def after_motion(db: DbSession, job, storage) -> None:
    """Called when a motion job finished well: queues the next template of a video marked for the moving look. Never
    raises (a job a member queued meanwhile wins and the chain waits for the next `apply_series_look`)."""
    import logging
    from types import SimpleNamespace

    from sqlalchemy.exc import IntegrityError

    from .models import Video

    if job.kind != "motion" or job.video_id is None:
        return
    try:
        video = db.get(Video, job.video_id, populate_existing=True)
        if video is None or not (video.options or {}).get(LOOK):
            return
        step(db, storage, SimpleNamespace(user_id=job.created_by_id), video)
        db.commit()
    except IntegrityError:
        db.rollback()
    except Exception:
        db.rollback()
        logging.getLogger(__name__).exception("Video %s: the moving look chain failed", job.video_id)
