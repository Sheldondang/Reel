"""PC Life's turning logo (pc_life.py) on the PC channel's own videos, instead of the round badge of other channels."""

import shutil
import subprocess
from pathlib import Path

import pytest
from conftest import login, make_user, make_video
from test_brands import patch, with_logo
from test_sansale_postfx import TEMPLATE
from test_scene_effects import render
from worker_helpers import add_user, committed  # noqa: F401  (fixture)

from reels_api import jobs, pc_life, render_nodes
from reels_api.models import Brand
from reels_api.series import PC_NEON
from reels_api.storage import DirectoryStorage
from reels_render import RenderError, RenderOptions
from reels_render.corner_logo import chains

needs_ffmpeg = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="cần ffmpeg")


def branded(db, storage, user, brand_id: int):
    brand = Brand(id=brand_id, name="PC", slug=f"kenh-{brand_id}", owner_id=user.id, logo_version="abc123")
    brand.logo_badge_path = f"brands/{brand_id}/badge.png"
    storage.save_bytes(brand.logo_badge_path, b"round badge")
    db.add(brand)
    made = make_video(db, storage, user, scene_count=2, seconds=2)
    made.voice_enabled, made.options = False, {"brand_id": brand_id}
    db.commit()
    return made.id


@pytest.mark.parametrize(("brand_id", "turning"), [(PC_NEON["brand_id"], True), (PC_NEON["brand_id"] + 1, False)])
def test_only_the_pc_channels_render_gets_the_turning_logo(committed, tmp_path, monkeypatch, brand_id, turning):  # noqa: F811
    user, store = add_user(committed), DirectoryStorage(tmp_path / "storage")
    with committed() as db:
        video_id = branded(db, store, user, brand_id)
    handed = []

    def fake_render(script, output, options, **_):
        handed.append((script.logo.read_bytes(), options.logo, options.corner_logo))
        raise RenderError("dừng trước FFmpeg")

    monkeypatch.setattr(jobs, "render_video", fake_render)
    render(committed, store, video_id, user.id)
    assert handed == [(pc_life.strip().read_bytes() if turning else b"round badge", True, turning)]


def test_a_machine_is_told_of_the_turning_logo_only_when_it_is_on():
    assert render_nodes.options_dict(RenderOptions(logo=True, corner_logo=True))["corner_logo"] is True
    assert "corner_logo" not in render_nodes.options_dict(RenderOptions(logo=True))


def test_the_page_says_which_logo_the_video_has(client, db, storage):
    me = make_user(db)
    login(client)
    db.add(Brand(id=PC_NEON["brand_id"], name="PC", slug="pc", owner_id=me.id))
    db.commit()
    with_logo(client, PC_NEON["brand_id"])
    video = make_video(db, storage, me)
    assert client.get(f"/api/videos/{video.id}").json()["layout"]["corner_logo"] is False
    assert patch(client, video, brand_id=PC_NEON["brand_id"]).status_code == 200
    shown = client.get(f"/api/videos/{video.id}").json()
    assert shown["layout"]["corner_logo"] is True and shown["logo_enabled"] is True


@needs_ffmpeg
def test_postfx_lays_the_logo_over_a_san_sale_video(tmp_path):
    raw, out = tmp_path / "raw.mp4", tmp_path / "out.mp4"
    make = (
        "ffmpeg -v error -y -f lavfi -i color=c=0x101010:size=1080x1920:rate=30:duration=2 -f lavfi -i sine=duration=2"
    )
    subprocess.run([*make.split(), "-pix_fmt", "yuv420p", "-preset", "ultrafast", str(raw)], check=True)
    logo = [str(pc_life.strip()), ";".join(chains("v", "1:v", 2.0, "vlogo"))]
    subprocess.run(["sh", str(Path(TEMPLATE) / "postfx.sh"), str(raw), str(out), *logo], check=True)
    crop = "ffmpeg -v error -ss 1.5 -i {} -frames:v 1 -vf crop=230:134:{}:64,scale=1:1 -f rawvideo -pix_fmt gray -"

    def grey(left: int) -> int:
        return subprocess.run(crop.format(out, left).split(), capture_output=True, check=True).stdout[0]

    assert grey(36) > 80 and grey(814) < 40  # the logo top left, nothing top right
