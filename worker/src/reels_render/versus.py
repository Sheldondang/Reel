"""The "So sánh 2 sản phẩm" pictures (docs/decisions/2026-12-14-compare-video.md), drawn with Pillow like framing.py.

`split_frame` is the whole 1080x1920 background of a split scene (product A on the left, B on the right, the losing
half dimmed); `badge_overlay` and `scoreboard_overlay` are transparent full-frame pictures laid over the finished video
as "overlay" photo layers (layers.OVERLAY), so they stay still while the photos zoom beneath them.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

from .layers import SUPERSAMPLE, _open_photo
from .textbox import FRAME_HEIGHT, FRAME_WIDTH, _font, rgb

HALF_WIDTH = FRAME_WIDTH // 2
DIM = 0.35  # the share of black laid over the half that lost the round
DARK = "#111111"
WHITE = "#FFFFFF"
BADGE_SIZE = 220
BADGE_CENTRE = (FRAME_WIDTH // 2, FRAME_HEIGHT // 2)
LABEL_Y = 1400  # the A / B tags, above the subtitles' band (layout.PROFILES subtitle_bottom is 1530)
BOARD_Y = (200, 270)  # the scoreboard's strip, under the logo and over the text zone
BOARD_MAX_WIDTH = 940


def _cover(path: Path | None, size: tuple[int, int]) -> Image.Image:
    if path is None:
        return Image.new("RGB", size, (24, 24, 28))
    return ImageOps.fit(_open_photo(path).convert("RGB"), size, Image.Resampling.LANCZOS)


def split_frame(left: Path | None, right: Path | None, winner: str | None = None, dim: float = DIM) -> Image.Image:
    """The frame: `left` cover-cut into the left half, `right` into the right half (a missing one is dark grey; when
    only one is given the other half shows the same picture). The half of whoever did not win (`winner` "a" or "b") is
    dimmed by `dim`; a draw or no winner dims none."""
    if right is None and left is not None:
        right = left
    frame = Image.new("RGB", (FRAME_WIDTH, FRAME_HEIGHT))
    frame.paste(_cover(left, (HALF_WIDTH, FRAME_HEIGHT)), (0, 0))
    frame.paste(_cover(right, (FRAME_WIDTH - HALF_WIDTH, FRAME_HEIGHT)), (HALF_WIDTH, 0))
    if winner in ("a", "b"):
        shade = Image.new("RGB", (HALF_WIDTH, FRAME_HEIGHT), (0, 0, 0))
        box = (HALF_WIDTH, 0) if winner == "a" else (0, 0)
        part = frame.crop((box[0], 0, box[0] + HALF_WIDTH, FRAME_HEIGHT))
        frame.paste(Image.blend(part, shade, dim), box)
    return frame


def _smooth(draw_shape, size: tuple[int, int]) -> Image.Image:
    """A mask drawn SUPERSAMPLE times larger and scaled down, for smooth edges."""
    big = Image.new("L", (size[0] * SUPERSAMPLE, size[1] * SUPERSAMPLE), 0)
    draw_shape(ImageDraw.Draw(big), SUPERSAMPLE)
    return big.resize(size, Image.Resampling.LANCZOS)


def _tag(canvas: Image.Image, text: str, centre: tuple[int, int], size: int = 44, fill: str = WHITE) -> None:
    """A small dark box with `text` in Bungee, centred on `centre`."""
    font = _font(size, "bungee")
    box = font.getbbox(text)
    width, height = box[2] - box[0] + 56, size + 36
    left, top = centre[0] - width // 2, centre[1] - height // 2
    mask = _smooth(
        lambda d, k: d.rounded_rectangle((0, 0, width * k - 1, height * k - 1), radius=18 * k, fill=255),
        (width, height),
    )
    canvas.paste(Image.new("RGBA", (width, height), (*rgb(DARK), 235)), (left, top), mask)
    ImageDraw.Draw(canvas).text((centre[0], centre[1]), text, font=font, fill=fill, anchor="mm")


def badge_overlay(label_a: str, label_b: str, accent: str = "#FFD60A") -> Image.Image:
    """The "VS" disc in the middle of the frame and the tags of the two sides, on a transparent frame."""
    canvas = Image.new("RGBA", (FRAME_WIDTH, FRAME_HEIGHT), (0, 0, 0, 0))
    side = BADGE_SIZE
    ring = _smooth(lambda d, k: d.ellipse((0, 0, side * k - 1, side * k - 1), fill=255), (side, side))
    inner = _smooth(
        lambda d, k: d.ellipse((10 * k, 10 * k, (side - 10) * k - 1, (side - 10) * k - 1), fill=255), (side, side)
    )
    corner = (BADGE_CENTRE[0] - side // 2, BADGE_CENTRE[1] - side // 2)
    canvas.paste(Image.new("RGBA", (side, side), (*rgb(DARK), 255)), corner, ring)
    canvas.paste(Image.new("RGBA", (side, side), (*rgb(accent), 255)), corner, inner)
    ImageDraw.Draw(canvas).text(BADGE_CENTRE, "VS", font=_font(104, "bungee"), fill=DARK, anchor="mm")
    _tag(canvas, label_a, (HALF_WIDTH // 2, LABEL_Y))
    _tag(canvas, label_b, (HALF_WIDTH + HALF_WIDTH // 2, LABEL_Y))
    return canvas


def scoreboard_overlay(label_a: str, label_b: str, score_a: int, score_b: int, accent: str = "#FFD60A") -> Image.Image:
    """`A  2 – 1  B` in a dark strip across the top (BOARD_Y), the leader's number in the accent colour, both white on
    a draw, on a transparent frame."""
    canvas = Image.new("RGBA", (FRAME_WIDTH, FRAME_HEIGHT), (0, 0, 0, 0))
    lead = "a" if score_a > score_b else "b" if score_b > score_a else ""
    parts = [
        (label_a, WHITE),
        (f"  {score_a}", accent if lead == "a" else WHITE),
        (" – ", WHITE),
        (f"{score_b}  ", accent if lead == "b" else WHITE),
        (label_b, WHITE),
    ]
    size = 46
    while True:
        font = _font(size, "bungee")
        widths = [font.getlength(text) for text, _ in parts]
        if sum(widths) + 64 <= BOARD_MAX_WIDTH or size <= 26:
            break
        size -= 2
    total = round(sum(widths)) + 64
    height = BOARD_Y[1] - BOARD_Y[0]
    left, top = (FRAME_WIDTH - total) // 2, BOARD_Y[0]
    mask = _smooth(
        lambda d, k: d.rounded_rectangle((0, 0, total * k - 1, height * k - 1), radius=22 * k, fill=255),
        (total, height),
    )
    canvas.paste(Image.new("RGBA", (total, height), (*rgb(DARK), 235)), (left, top), mask)
    draw, x = ImageDraw.Draw(canvas), left + 32
    for (text, colour), width in zip(parts, widths, strict=True):
        draw.text((x, top + height // 2), text, font=font, fill=colour, anchor="lm")
        x += width
    return canvas
