"""PC Life's turning logo in the top left corner: when it is there, and that the templates place it the same."""

import json
import re
from pathlib import Path

import pytest
from conftest import extract_frame, make_image, needs_ffmpeg, scene, write_script
from PIL import Image

from reels_render import corner_logo
from reels_render.options import RenderOptions
from reels_render.render import render_video
from reels_render.script import load_script

TOOL = Path(__file__).resolve().parents[2] / "tools" / "video-styles" / "logo"
MIDDLE = (corner_logo.X + 115, corner_logo.Y + 60)


def strip(tmp_path):
    """Five frames in five shades of red."""
    picture = Image.new("RGBA", (corner_logo.FRAMES * 460, 268))
    for n in range(corner_logo.FRAMES):
        picture.paste((255 - n * 30, 0, 0, 255), (n * 460, 0, (n + 1) * 460, 268))
    picture.save(tmp_path / "logo.png")
    return tmp_path / "logo.png"


@needs_ffmpeg
def test_it_is_there_at_the_start_and_the_end_and_leaves_the_middle_to_the_words(tmp_path):
    make_image(tmp_path / "a.jpg", (1080, 1920), (30, 30, 200))
    data = {"title": scene("", 5), "scenes": [scene("", 5)], "logo": strip(tmp_path).name}
    script = load_script(write_script(tmp_path, data))
    output = render_video(script, tmp_path / "out.mp4", options=RenderOptions(logo=True, corner_logo=True))

    def red(second, place=MIDDLE):
        pixel = extract_frame(output, second, tmp_path / f"{second}.png").getpixel(place)
        return pixel[0] > 90 and pixel[2] < 90

    assert [red(second) for second in (0.1, 2.0, 5.0, 9.0)] == [False, True, False, True]
    assert not red(2.0, (955, 220))  # nothing where the round badge used to be
    # The fan turns: the next frame of the video shows the next frame of the strip.
    reds = {extract_frame(output, 2 + n / 30, tmp_path / f"f{n}.png").getpixel(MIDDLE)[0] // 20 for n in range(5)}
    assert len(reds) >= 4


def test_a_short_video_keeps_it_all_along():
    assert "if(" not in corner_logo.across(6)
    assert "if(" in corner_logo.across(20)


@pytest.mark.skipif(not TOOL.is_dir(), reason="chỉ có trong repo")
def test_the_templates_place_it_with_the_same_numbers():
    block = re.search(r"export const PLACE = \{(.*?)\n\};", (TOOL / "corner_logo.mjs").read_text("utf-8"), re.S)[1]
    bare = re.sub(r"//[^\n]*", "", block)
    place = json.loads("{" + re.sub(r"(\w+):", r'"\1":', bare).strip().rstrip(",") + "}")
    assert place == {
        "x": corner_logo.X,
        "y": corner_logo.Y,
        "width": corner_logo.WIDTH,
        "frames": corner_logo.FRAMES,
        "from": corner_logo.FROM,
        "hold": corner_logo.HOLD,
        "slide": corner_logo.SLIDE,
        "last": corner_logo.LAST,
        "short": corner_logo.SHORT,
    }
    with Image.open(TOOL / "pc-life.png") as picture:
        assert picture.mode == "RGBA" and picture.width == corner_logo.FRAMES * 2 * corner_logo.WIDTH
