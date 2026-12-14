"""Series scenes dressed by Remotion, in the look of the "Săn Sale" videos (remotion/sansale/src/SeriesClip.tsx).

A scene's `motion` may carry a `remotion` block (the composition's props and the stored copies of its pictures) instead of
HyperFrames markup. The motion job renders it here into the same kind of clip, so the chain, the voice, the transitions
and the render stay the ones every series video already has.
"""

import json
import subprocess
import sys
from pathlib import Path

from PIL import Image
from sqlalchemy.orm import Session as DbSession

from . import sansale_render
from .models import Scene
from .storage import DirectoryStorage
from .videos import lock_scene, new_key

COMPOSITION = "SeriesClip"
FPS = 30
THEME = "cyberTim"  # PC_NEON's pink and violet is the closest of the template's themes; a series may set its own later
RENDER_SECONDS = 10 * 60


THEMES = {
    "so_sanh": "cyberTim",
    "tier_list": "synthwave",
    "deal_tuan": "hoPhach",
    "hang_re": "doNeon",
    "sua_loi_pc": "bangLanh",
    "meo_30s": "tokyo",
    "huyen_thoai": "vangDen",
    "giai_dap": "aurora",
    "cau_hinh_game_moi": "matrix",
    "doan_gia": "hoangHon",
}
OTHER_THEMES = ("cyberTim", "aurora", "bangLanh", "synthwave", "tokyo", "hoPhach")


def theme_of(series_code: str | None) -> str:
    """Each series keeps one theme of the template's ten, so its videos are known at a glance; a series without its own gets
    one picked from its code (the same every time)."""
    if not series_code:
        return THEME
    return THEMES.get(series_code) or OTHER_THEMES[sum(map(ord, series_code)) % len(OTHER_THEMES)]


def available() -> bool:
    try:
        root = sansale_render.template_dir()
    except sansale_render.SansaleRenderError:
        return False
    return (root / "node_modules" / ".bin" / "remotion").exists() or (
        root / "node_modules" / ".bin" / "remotion.cmd"
    ).exists()


def _command(root: Path) -> list[str]:
    """The Remotion CLI; Windows (a developer's machine) has only the .cmd shim."""
    shim = root / "node_modules" / ".bin" / "remotion.cmd"
    return [str(shim)] if sys.platform == "win32" and shim.exists() else sansale_render._remotion_command(root)


def _pct(a: str, b: str, winner: str) -> tuple[int, int]:
    from .visual_templates import _number

    na, nb = _number(a), _number(b)
    if na is not None and nb is not None and max(na, nb) > 0:
        return round(100 * na / max(na, nb)), round(100 * nb / max(na, nb))
    return (100, 60) if winner == "a" else (60, 100) if winner == "b" else (100, 100)


def vs_props(round_no: int, label: str, a: dict, b: dict, winner: str, seconds: float, series: str) -> dict:
    pa, pb = _pct(a["value"], b["value"], winner)
    side = lambda d, pct: {"name": d["name"], "value": d["value"], "unit": d.get("unit") or "", "pct": pct}  # noqa: E731
    return {
        "kind": "vs",
        "theme": THEME,
        "seconds": seconds,
        "series": series,
        "round": round_no,
        "label": label,
        "a": side(a, pa),
        "b": side(b, pb),
        "winner": winner,
    }


def title_props(series: str, episode: int | None, title: str, seconds: float) -> dict:
    return {
        "kind": "title",
        "theme": THEME,
        "seconds": seconds,
        "series": series,
        "episode": episode or 1,
        "title": title,
    }


COMPARE_ONLY = ("product_intro", "survey_poll", "verdict_board")
CARD = "scene_card"
GENERIC = ("tier_board", "parts_table", "qa_reveal", "steps_flow", "legend", "spec_versus", "price_guess")


def generic_props(template: str, stored: dict, seconds: float) -> dict:
    """The composition's props of a template that draws its own background, from the parameters the template stored."""
    base = {"theme": THEME, "seconds": seconds}
    if template == "tier_board":
        return {**base, "kind": "tier", "title": stored.get("title"), "items": stored["items"]}
    if template == "parts_table":
        keys = ("title", "items", "total", "budget")
        return {**base, "kind": "parts", **{key: stored.get(key) for key in keys}}
    if template == "qa_reveal":
        return {
            **base,
            "kind": "qa",
            "question": stored["question"],
            "answers": stored["answers"],
            "kicker": stored["kicker"],
        }
    if template == "steps_flow":
        return {**base, "kind": "steps", "title": stored["title"], "steps": stored["steps"]}
    if template == "legend":
        keys = ("product", "year", "price", "points", "verdict")
        return {**base, "kind": "legend", **{key: stored.get(key) for key in keys}}
    if template == "spec_versus":
        return {
            **base,
            "kind": "spec",
            "game": stored["game"],
            "release": stored["release"],
            "min": stored["min"],
            "rec": stored["rec"],
        }
    return {**base, "kind": "guess", "name": stored["name"], "hint": stored["hint"], "price": stored["price"]}


def card_props(index: int, total: int, seconds: float) -> dict:
    return {"kind": "card", "theme": THEME, "seconds": seconds, "index": index, "total": total}


def verdict_props(a: str, b: str, wins_a: int, wins_b: int, seconds: float) -> dict:
    return {"kind": "verdict", "theme": THEME, "seconds": seconds, "a": a, "b": b, "wins_a": wins_a, "wins_b": wins_b}


def intro_props(name: str, price: int | None, seconds: float) -> dict:
    return {"kind": "intro", "theme": THEME, "seconds": seconds, "name": name, "price": price}


def poll_props(a: str, b: str, seconds: float) -> dict:
    return {"kind": "poll", "theme": THEME, "seconds": seconds, "a": a, "b": b}


def price_props(stored: dict, percent: int | None, seconds: float) -> dict:
    return {
        "kind": "price",
        "theme": THEME,
        "seconds": seconds,
        "deal": stored["price_deal"],
        "ref": stored.get("price_ref"),
        "percent": percent,
        "badge": stored.get("badge"),
    }


def stamp_props(stored: dict, seconds: float) -> dict:
    return {"kind": "stamp", "theme": THEME, "seconds": seconds, "items": stored["items"], "final": stored.get("final")}


def _copy_photo(storage: DirectoryStorage, key: str | None, video_id: int, name: str) -> str | None:
    """A stored copy of a picture (the clip takes the scene's own place, so the pictures must outlive it)."""
    if not key or not storage.exists(key):
        return None
    copy = new_key(video_id, name, key.rsplit(".", 1)[-1])
    storage.save_file(copy, storage.path(key))
    return copy


def request(
    db: DbSession, storage: DirectoryStorage, scene_id: int, props: dict, pictures: dict[str, str | None], me
) -> dict:
    """Queue the motion job of a Remotion clip. `pictures` maps the props' picture slots ("a", "b", "title") to the keys of
    the scene's own pictures, copied here."""
    from . import motion, routes_videos
    from .videos import ensure_unlocked

    seconds = motion.check_seconds(float(props["seconds"]))
    video, scene = lock_scene(db, scene_id)
    ensure_unlocked(db, video)
    before = scene.motion or {}
    for key in (before.get("remotion") or {}).get("photos", {}).values():
        storage.delete(key)
    photos = {}
    for slot, key in pictures.items():
        if copy := _copy_photo(storage, key, video.id, f"series-clip-{scene.id}-{slot}"):
            photos[slot] = copy
    stale = before.get("photo_key")
    scene.motion = {
        "html": "<!-- remotion -->",
        "seconds": seconds,
        "photo_key": None,
        "clip_key": before.get("clip_key"),
        "pending": True,
        "remotion": {"props": props, "photos": photos},
    }
    routes_videos._enqueue(db, video, "motion", me, scene_id=scene.id)
    payload = routes_videos._saved(db, video)
    storage.delete(stale)
    return payload


def render(folder: Path, remotion: dict, seconds: float, storage: DirectoryStorage) -> Path:
    """The clip of `remotion` (props and stored pictures) of `seconds`, as folder/motion.mp4."""
    root = sansale_render.template_dir()
    public = root / "sansale" / "public"
    props = dict(remotion["props"])
    props["seconds"] = seconds
    copies: list[Path] = []
    try:
        for slot, key in (remotion.get("photos") or {}).items():
            if not storage.exists(key):
                continue
            name = f"series-{folder.name}-{slot}.jpg"
            with Image.open(storage.path(key)) as source:
                picture = source.convert("RGB")
            picture.thumbnail((900, 900))
            picture.save(public / name, "JPEG", quality=90)
            copies.append(public / name)
            if props["kind"] == "vs" and slot in ("a", "b"):
                props[slot] = {**props[slot], "photo": name}
            elif slot in ("title", "p", "bg", "photo"):
                props["photo"] = name
            elif props["kind"] in ("poll", "verdict") and slot in ("a", "b"):
                props[f"photo_{slot}"] = name
        props_file = folder / "props.json"
        props_file.write_text(json.dumps(props, ensure_ascii=False), encoding="utf-8")
        target = folder / "motion.mp4"
        argv = [
            *_command(root),
            "render",
            "sansale/src/index.ts",
            COMPOSITION,
            str(target),
            f"--props={props_file}",
            "--crf=18",
            "--public-dir=sansale/public",
            "--concurrency=2",
            "--log=error",
        ]
        try:
            done = subprocess.run(
                argv, cwd=root, capture_output=True, text=True, timeout=RENDER_SECONDS, check=False, encoding="utf-8"
            )
        except subprocess.TimeoutExpired:
            raise sansale_render.SansaleRenderError("Remotion render cảnh series quá lâu, đã dừng") from None
        except OSError as err:
            raise sansale_render.SansaleRenderError("Không chạy được Remotion", str(err)) from None
        if done.returncode or not target.is_file():
            raise sansale_render.SansaleRenderError(
                "Remotion không dựng được cảnh series", (done.stderr or done.stdout)[-3000:]
            )
        return target
    finally:
        for copy in copies:
            copy.unlink(missing_ok=True)


def drop_photos(storage: DirectoryStorage, scene: Scene) -> None:
    for key in ((scene.motion or {}).get("remotion") or {}).get("photos", {}).values():
        storage.delete(key)
