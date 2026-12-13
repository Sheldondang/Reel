"""A "So sánh" video's scenes as the render script sees them (docs/decisions/2026-12-14-compare-video.md): the split
background drawn with Pillow, and the VS badge and the scoreboard as overlay layers (reels_render.versus). Called by
the render job for each scene of a video that has `compare`; every other video never gets here."""

from pathlib import Path

from reels_render.textbox import FRAME_HEIGHT, FRAME_WIDTH, is_hex
from reels_render.versus import badge_overlay, scoreboard_overlay, split_frame

from . import compare
from .models import Scene, Video
from .storage import DirectoryStorage

ACCENT = "#FFD60A"
BADGE_START = 0.3  # seconds into the title: the VS disc pops in after the photos


def score_before(data: dict, scenes: list[Scene], scene: Scene) -> tuple[int, int] | None:
    """The score the scoreboard shows over `scene`, or None when it shows none: from the first split scene through the
    verdict scene (or the last scene when there is none), the score after the latest round shown so far."""
    layouts = [item.layout for item in scenes]
    if "vs_split" not in layouts:
        return None
    first = layouts.index("vs_split")
    last = len(scenes) - 1 - layouts[::-1].index("vs_verdict") if "vs_verdict" in layouts else len(scenes) - 1
    position = scenes.index(scene)
    if not first <= position <= last:
        return None
    after = compare.scores(data["criteria"])
    if scene.layout == "vs_verdict":
        return after[-1]
    shown = [item for item in scenes[: position + 1] if item.layout == "vs_split"]
    if not shown:
        return None
    found = compare.round_of(data, shown[-1].criterion_key)
    return after[found[0]] if found else None


def apply(
    video: Video,
    scene: Scene,
    scenes: list[Scene],
    index: int,
    data: dict,
    folder: Path,
    storage: DirectoryStorage,
    accent: str,
) -> dict:
    """`data` (the scene's entry of the render script, its photo already copied into `folder`) with the split drawn in
    place of its photo and the overlays added to its layers. A scene with neither a layout nor a score is returned as is."""
    info = video.compare
    accent = accent if is_hex(accent) else ACCENT
    layers = list(data.get("layers") or [])

    def overlay(name: str, picture, start: float = 0.0) -> None:
        picture.save(folder / name)
        layers.append(
            {
                "kind": "photo",
                "style": "overlay",
                "image": name,
                "start": start,
                "seconds": max(scene.seconds, 1.0),
                "x": FRAME_WIDTH // 2,
                "y": FRAME_HEIGHT // 2,
                "animation": "fade",
            }
        )

    if scene.layout in ("vs_title", "vs_split") and data.get("image") and not data.get("video"):
        winner = None
        if scene.layout == "vs_split" and (found := compare.round_of(info, scene.criterion_key)):
            winner = found[1]["winner"]
        right = None
        if scene.image_b_key and storage.exists(scene.image_b_key):
            right = storage.copy_to(
                scene.image_b_key, folder / f"image-b-{index:02d}.{scene.image_b_key.rsplit('.', 1)[-1]}"
            )
        name = f"split-{index:02d}.png"
        split_frame(folder / data["image"], right, winner).save(folder / name)
        # The picture is already the whole frame: no "Khung ảnh" on top of it.
        data = {key: value for key, value in data.items() if key not in ("image_fit", "image_crop_offset")}
        data["image"] = name
    if scene.layout == "vs_title":
        overlay(
            f"badge-{index:02d}.png",
            badge_overlay(compare.side_label(info, "a"), compare.side_label(info, "b"), accent),
            BADGE_START,
        )
    elif info.get("scoreboard", True) and not scene.is_title and (score := score_before(info, scenes, scene)):
        overlay(
            f"board-{index:02d}.png",
            scoreboard_overlay(
                compare.side_label(info, "a"), compare.side_label(info, "b"), score[0], score[1], accent
            ),
        )
    if layers:
        data = {**data, "layers": layers}
    return data
