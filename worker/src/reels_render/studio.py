"""The studio picture behind a cut-out product (docs/decisions/2026-12-15-visual-layer-phase-a.md), drawn with Pillow.

`studio_frame` is a whole 1080x1920 background: the channel's dark purple with a faint grid, the product (a transparent
PNG) placed above the subtitles, a soft floor shadow and a glow in the colour of the video's theme around its edge. It is
handed to the renderer as the scene's photo, like the split frame of a "So sánh" scene (versus.py), so the render core is
untouched and the photo's own slow zoom gives the scene its motion. Everything is computed from the inputs, so the same
inputs give the same picture.
"""

from PIL import Image, ImageDraw, ImageFilter

from .textbox import FRAME_HEIGHT, FRAME_WIDTH, rgb

STUDIOS = ("neon", "plain_dark", "theme_gradient")
BACKGROUND = "#0B0818"
GRID = "#1C1534"
GRID_STEP = 90
# The product's box: wide, but above the subtitles' band (layout.PROFILES subtitle_bottom is 1530) and under the logo.
BOX_WIDTH = 860
BOX_HEIGHT = 940
CENTRE = (FRAME_WIDTH // 2, 880)
SHADOW_OPACITY = 0.35
GLOW_OPACITY = 0.75
GLOW_RADIUS = 34
MAX_SCALE = 2.0
MIN_SCALE = 0.3


def _mix(a: tuple[int, int, int], b: tuple[int, int, int], share: float) -> tuple[int, int, int]:
    return tuple(round(x + (y - x) * share) for x, y in zip(a, b, strict=True))  # type: ignore[return-value]


def background(style: str, led: str) -> Image.Image:
    """The empty studio: `neon` is the channel's dark purple with a grid and a vignette; `plain_dark` is flat;
    `theme_gradient` fades from the theme's colour at the bottom into the dark at the top."""
    base = rgb(BACKGROUND)
    frame = Image.new("RGB", (FRAME_WIDTH, FRAME_HEIGHT), base)
    if style == "plain_dark":
        return frame
    if style == "theme_gradient":
        strip = Image.new("RGB", (1, FRAME_HEIGHT))
        tint = _mix(base, rgb(led), 0.45)
        for y in range(FRAME_HEIGHT):
            strip.putpixel((0, y), _mix(base, tint, (y / (FRAME_HEIGHT - 1)) ** 1.6))
        return strip.resize((FRAME_WIDTH, FRAME_HEIGHT))
    draw = ImageDraw.Draw(frame)
    line = rgb(GRID)
    for x in range(0, FRAME_WIDTH, GRID_STEP):
        draw.line([(x, 0), (x, FRAME_HEIGHT)], fill=line, width=2)
    for y in range(0, FRAME_HEIGHT, GRID_STEP):
        draw.line([(0, y), (FRAME_WIDTH, y)], fill=line, width=2)
    # A vignette: the corners fall away to black so the product's glow carries the picture.
    mask = Image.new("L", (FRAME_WIDTH, FRAME_HEIGHT), 0)
    ImageDraw.Draw(mask).ellipse([-260, 200, FRAME_WIDTH + 260, FRAME_HEIGHT - 200], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(220))
    return Image.composite(frame, Image.new("RGB", frame.size, (0, 0, 0)), mask)


def _fit(size: tuple[int, int], scale: float, offset: tuple[float, float]) -> tuple[int, int, int, int]:
    """(left, top, width, height) of a product of `size` once fitted into the box, scaled and moved."""
    fit = min(BOX_WIDTH / size[0], BOX_HEIGHT / size[1])
    scale = max(MIN_SCALE, min(MAX_SCALE, scale))
    width, height = max(1, round(size[0] * fit * scale)), max(1, round(size[1] * fit * scale))
    return round(CENTRE[0] + offset[0] - width / 2), round(CENTRE[1] + offset[1] - height / 2), width, height


def point_on_frame(
    size: tuple[int, int], point: tuple[float, float], scale: float = 1.0, offset: tuple[float, float] = (0, 0)
) -> tuple[int, int]:
    """Where a point of the product picture (x and y as 0 to 1 of its width and height) lands on the 1080x1920 frame. A
    rotated product is not followed: the point is read on the unrotated picture."""
    left, top, width, height = _fit(size, scale, offset)
    return round(left + point[0] * width), round(top + point[1] * height)


def _placed(product: Image.Image, scale: float, offset: tuple[float, float], rotate: float) -> Image.Image:
    """The product on a transparent frame-sized layer: fitted into the box, scaled, turned and moved."""
    product = product.convert("RGBA")
    if rotate:
        product = product.rotate(-rotate, resample=Image.Resampling.BICUBIC, expand=True)
    left, top, width, height = _fit(product.size, scale, offset)
    product = product.resize((width, height), Image.Resampling.LANCZOS)
    layer = Image.new("RGBA", (FRAME_WIDTH, FRAME_HEIGHT), (0, 0, 0, 0))
    layer.paste(product, (left, top), product)
    return layer


def _tinted(alpha: Image.Image, colour: tuple[int, int, int], opacity: float) -> Image.Image:
    layer = Image.new("RGBA", alpha.size, (*colour, 0))
    layer.putalpha(alpha.point(lambda value: round(value * opacity)))
    return layer


def studio_frame(
    product: Image.Image,
    led: str,
    style: str = "neon",
    scale: float = 1.0,
    offset: tuple[float, float] = (0, 0),
    rotate: float = 0.0,
) -> Image.Image:
    """The 1080x1920 frame with `product` (RGBA, transparent background) in the studio `style`, glowing in `led`."""
    frame = background(style if style in STUDIOS else "neon", led).convert("RGBA")
    layer = _placed(product, scale, offset, rotate)
    alpha = layer.getchannel("A")
    box = alpha.getbbox()
    if box is None:
        return frame.convert("RGB")
    if style != "plain_dark":
        # The glow: the product's edge pushed outwards and blurred, in the theme colour.
        halo = alpha.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(GLOW_RADIUS))
        frame = Image.alpha_composite(frame, _tinted(halo, rgb(led), GLOW_OPACITY))
    # The floor shadow: the product's silhouette squashed flat and blurred, under its lowest edge.
    width, height = box[2] - box[0], box[3] - box[1]
    flat = alpha.crop(box).resize((width, max(8, round(height * 0.12))), Image.Resampling.BILINEAR)
    shadow = Image.new("L", alpha.size, 0)
    shadow.paste(flat, (box[0], box[3] - flat.height // 2))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    frame = Image.alpha_composite(frame, _tinted(shadow, (0, 0, 0), SHADOW_OPACITY * 2))
    frame = Image.alpha_composite(frame, layer)
    return frame.convert("RGB")


def alpha_share(product: Image.Image) -> float:
    """The share of the picture the product covers (alpha above half), for the "tách nền có thể sai" check."""
    alpha = product.convert("RGBA").getchannel("A")
    covered = alpha.point(lambda value: 255 if value > 127 else 0).histogram()[255]
    return covered / max(1, alpha.width * alpha.height)


def trimmed(product: Image.Image, margin: float = 0.04) -> Image.Image:
    """The product cut to its visible part, with `margin` of its longer side left around it."""
    product = product.convert("RGBA")
    box = product.getchannel("A").point(lambda value: 255 if value > 8 else 0).getbbox()
    if box is None:
        return product
    pad = round(max(box[2] - box[0], box[3] - box[1]) * margin)
    cut = product.crop(box)
    out = Image.new("RGBA", (cut.width + 2 * pad, cut.height + 2 * pad), (0, 0, 0, 0))
    out.paste(cut, (pad, pad))
    return out


def blobs(product: Image.Image, floor: float = 0.04) -> int:
    """How many separate pieces the product is made of (a collage of several items shows as more than one). Counted on
    a small copy; a piece smaller than `floor` of the biggest one is dust and not counted."""
    small = product.convert("RGBA").getchannel("A")
    small.thumbnail((96, 96), Image.Resampling.BILINEAR)
    grown = small.point(lambda value: 255 if value > 127 else 0).filter(ImageFilter.MaxFilter(3))
    width, height = grown.size
    pixels = grown.load()
    seen: set[tuple[int, int]] = set()
    sizes = []
    for y in range(height):
        for x in range(width):
            if pixels[x, y] and (x, y) not in seen:
                stack, count = [(x, y)], 0
                seen.add((x, y))
                while stack:
                    cx, cy = stack.pop()
                    count += 1
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < width and 0 <= ny < height and pixels[nx, ny] and (nx, ny) not in seen:
                            seen.add((nx, ny))
                            stack.append((nx, ny))
                sizes.append(count)
    if not sizes:
        return 0
    biggest = max(sizes)
    return sum(1 for size in sizes if size >= biggest * floor)


__all__ = ["STUDIOS", "point_on_frame", "alpha_share", "background", "blobs", "studio_frame", "trimmed"]
