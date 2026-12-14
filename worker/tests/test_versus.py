"""The "So sánh" pictures: a split frame, the VS badge and the scoreboard, and the overlay layer that carries them."""

from conftest import make_image, scene, script_data, write_script
from PIL import Image

from reels_render.layers import OVERLAY, Layer, render_layer
from reels_render.script import load_script
from reels_render.textbox import FRAME_HEIGHT, FRAME_WIDTH
from reels_render.versus import BOARD_MAX_WIDTH, BOARD_Y, badge_overlay, scoreboard_overlay, split_frame


def _solid(path, colour):
    Image.new("RGB", (600, 900), colour).save(path)
    return path


def test_a_split_frame_puts_a_on_the_left_and_dims_the_half_that_lost(tmp_path):
    left, right = _solid(tmp_path / "a.png", (200, 0, 0)), _solid(tmp_path / "b.png", (0, 0, 200))
    frame = split_frame(left, right, winner="a")
    assert frame.size == (FRAME_WIDTH, FRAME_HEIGHT)
    assert frame.getpixel((100, 500)) == (200, 0, 0)  # the winner stays as it is
    assert frame.getpixel((900, 500))[2] < 200  # the loser is darker
    drawn = split_frame(left, right, winner="tie")
    assert drawn.getpixel((900, 500)) == (0, 0, 200)


def test_a_missing_b_photo_shows_a_on_both_halves(tmp_path):
    frame = split_frame(_solid(tmp_path / "a.png", (10, 200, 10)), None)
    assert frame.getpixel((100, 500)) == frame.getpixel((900, 500)) == (10, 200, 10)


def test_the_badge_and_the_scoreboard_are_transparent_full_frames():
    badge = badge_overlay("B760M", "B650M")
    assert badge.size == (FRAME_WIDTH, FRAME_HEIGHT) and badge.getpixel((540, 960))[3] == 255
    assert badge.getpixel((20, 20))[3] == 0
    board = scoreboard_overlay("A", "B", 2, 1)
    box = board.getbbox()
    assert box is not None and BOARD_Y[0] <= box[1] and box[3] <= BOARD_Y[1] and box[2] - box[0] <= BOARD_MAX_WIDTH
    # a long team name still fits
    long = scoreboard_overlay("ĐỘI VRAM", "ĐỘI ĐỜI MỚI", 10, 12).getbbox()
    assert long[2] - long[0] <= BOARD_MAX_WIDTH


def test_the_leader_gets_the_accent_colour_and_a_draw_none():
    def accents(image):
        return sum(1 for r, g, b, a in zip(*[iter(image.tobytes())] * 4) if a and (r, g, b) == (255, 214, 10))

    assert accents(scoreboard_overlay("A", "B", 2, 1)) > 0
    assert accents(scoreboard_overlay("A", "B", 2, 2)) == 0


def test_an_overlay_layer_keeps_its_picture_and_shows_on_a_slide_video(tmp_path):
    path = tmp_path / "board.png"
    scoreboard_overlay("A", "B", 1, 0).save(path)
    assert render_layer(Layer(kind="photo", style=OVERLAY, image=path)).size == (FRAME_WIDTH, FRAME_HEIGHT)
    make_image(tmp_path / "t.png", (64, 48))
    layer = {"kind": "photo", "style": OVERLAY, "image": "board.png", "x": 540, "y": 960}
    data = script_data(title={"image": "t.png"})
    data["scenes"] = [scene(image="t.png", layers=[layer])]
    loaded = load_script(write_script(tmp_path, data))
    assert loaded.scenes[0].layers[0].overlay
