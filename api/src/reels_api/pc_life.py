"""PC Life's logo on the PC group's videos (docs/decisions/2026-12-24-pc-life-logo.md): the turning one of
tools/video-styles/logo in the top left corner, instead of the round badge every other channel has.

The PC templates ("Video mẫu") always draw it. An ordinary or "Săn Sale" video draws it while the PC channel's logo is on
(`brands.logo_on`), so "Gắn logo" still turns it off.
"""

from pathlib import Path

from .models import Brand

FOLDER = "video-styles/logo"  # beside the tools, and in a render machine's bundle beside render.mjs
STRIP = "pc-life.png"


def folder() -> Path:
    from .huyen_thoai_3d import styles_dir

    return styles_dir() / "logo"


def strip() -> Path:
    """The logo's frames side by side (reels_render.corner_logo)."""
    return folder() / STRIP


def tool_files() -> list[tuple[str, Path]]:
    """What a render machine needs of it, as (name in the bundle's tool/, file)."""
    return [(f"{FOLDER}/{name}", folder() / name) for name in ("corner_logo.mjs", STRIP)]


def is_pc(brand: Brand | None) -> bool:
    from .series import PC_NEON

    return brand is not None and brand.id == PC_NEON["brand_id"]
