"""The studio picture behind a cut-out product (reels_render.studio)."""

from PIL import Image, ImageDraw

from reels_render.studio import STUDIOS, alpha_share, blobs, studio_frame, trimmed


def product(size=(600, 400)) -> Image.Image:
    image = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(image).rounded_rectangle([20, 20, size[0] - 20, size[1] - 20], 40, fill=(240, 240, 240, 255))
    return image


def test_the_frame_is_a_whole_portrait_picture_for_every_studio():
    for studio in STUDIOS:
        assert studio_frame(product(), "#9B4DFF", studio).size == (1080, 1920)


def test_the_same_inputs_draw_the_same_picture_and_the_theme_changes_the_glow():
    one = studio_frame(product(), "#9B4DFF")
    assert one.tobytes() == studio_frame(product(), "#9B4DFF").tobytes()
    assert one.tobytes() != studio_frame(product(), "#22E3FF").tobytes()


def test_the_product_sits_above_the_subtitles_and_a_shadow_lies_under_it():
    frame = studio_frame(product(), "#9B4DFF", "plain_dark")
    assert frame.getpixel((540, 880))[0] > 200  # the product's body, light
    assert frame.getpixel((540, 1700)) == frame.getpixel((20, 1700))  # nothing down in the subtitle band
    assert frame.getpixel((540, 880 + 190)) != frame.getpixel((20, 880 + 190))  # the soft shadow under its edge


def test_scale_offset_and_rotate_move_the_product():
    centre = studio_frame(product(), "#9B4DFF", "plain_dark")
    moved = studio_frame(product(), "#9B4DFF", "plain_dark", 0.5, (300, 0), 10)
    assert centre.tobytes() != moved.tobytes()
    assert moved.getpixel((840, 880))[0] > 150 and moved.getpixel((200, 880))[0] < 60


def test_trimmed_leaves_four_percent_and_the_checks_read_the_alpha():
    cut = trimmed(product((800, 500)))
    assert cut.size == (
        761 + 2 * 30,
        461 + 2 * 30,
    )  # the 761x461 body (Pillow draws the end pixel too), 4% of its longer side (30 px) around it
    assert 0.5 < alpha_share(product()) < 1
    assert blobs(product()) == 1
    two = Image.new("RGBA", (400, 200), (0, 0, 0, 0))
    draw = ImageDraw.Draw(two)
    draw.rectangle([10, 10, 150, 190], fill=(9, 9, 9, 255))
    draw.rectangle([250, 10, 390, 190], fill=(9, 9, 9, 255))
    assert blobs(two) == 2


def test_a_point_of_the_product_lands_where_the_product_is_drawn():
    from reels_render.studio import point_on_frame

    assert point_on_frame((600, 400), (0.5, 0.5)) == (540, 880)
    left, top = point_on_frame((600, 400), (0, 0))
    right, bottom = point_on_frame((600, 400), (1, 1))
    assert (right - left, bottom - top) == (860, round(400 * 860 / 600))
    assert point_on_frame((600, 400), (0.5, 0.5), 0.5, (100, 0)) == (640, 880)
