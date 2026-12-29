"""A Mặt cắt 3D subject drawn by Blender (docs/decisions/2026-12-28-mat-cat-3d-blender.md): only a render machine makes its draft
and final, and the machine's owner is told when Blender is missing."""

import json
import os
import shutil
import subprocess
from types import SimpleNamespace

import pytest
from test_huyen_thoai_3d_node import machine_on
from test_mat_cat import run_queued
from test_mat_cat_3d import an, confirm, make, tool, topic  # noqa: F401  (fixtures)

from reels_api import mat_cat_3d, render_nodes
from reels_api.models import TemplateVideoJob

TAP = "moi-blender"


def ready(an, db, topic) -> str:  # noqa: F811
    tv_id = make(an, topic, script_json=mat_cat_3d.episode_script(TAP))
    page = f"/api/template-videos/{tv_id}"
    an.post(f"{page}/stills", json={})
    assert run_queued(db, "stills").status == "done"  # Chrome's, on the VPS
    an.post(f"{page}/voice", files={"file": ("giong.wav", b"RIFF....", "audio/wav")})
    assert run_queued(db, "timing").status == "done"
    assert confirm(an, tv_id, 1).status_code == 200
    return page


def test_the_words_are_the_first_subjects_and_the_title_has_no_mark():
    blender, plain = mat_cat_3d.episode_script(TAP), mat_cat_3d.episode_script("moi")
    assert blender == plain | {"tap": TAP}
    assert not mat_cat_3d.validate(blender)["errors"]
    assert mat_cat_3d.in_blender(TAP) and not mat_cat_3d.in_blender("moi")


@pytest.mark.skipif(not shutil.which("node") or not shutil.which("ffmpeg"), reason="needs Node and FFmpeg")
def test_the_mp4_has_a_keyframe_every_two_seconds(tmp_path):
    """x264's own choice left up to 9.6 s without one, where a player that slips shows a still picture under the sound."""
    code = "import('./lib/ma-hoa.mjs').then(m=>console.log(JSON.stringify(m.KEYS(24))))"
    done = subprocess.run(["node", "-e", code], cwd=mat_cat_3d.tool_dir(), capture_output=True, text=True, check=True)
    out = tmp_path / "v.mp4"
    source = ["-f", "lavfi", "-i", "color=c=teal:s=128x128:r=24:d=9"]
    subprocess.run(
        ["ffmpeg", "-v", "error", *source, "-c:v", "libx264", *json.loads(done.stdout), str(out)], check=True
    )
    probe = [
        "ffprobe",
        "-v",
        "error",
        "-skip_frame",
        "nokey",
        "-show_entries",
        "frame=pts_time",
        "-of",
        "json",
        str(out),
    ]
    frames = json.loads(subprocess.run(probe, capture_output=True, text=True, check=True).stdout)["frames"]
    assert [round(float(f["pts_time"])) for f in frames] == [0, 2, 4, 6, 8]
    for name in ("build.mjs", "lib/blender.mjs"):
        assert "...KEYS(FPS)" in (mat_cat_3d.tool_dir() / name).read_text(encoding="utf-8")


@pytest.mark.parametrize("tap", ["gian", "kien", "ve"])
def test_a_generated_subjects_own_words_pass(tap):
    script = mat_cat_3d.episode_script(tap)
    assert mat_cat_3d.in_blender(tap) and len(script["sentences"]) == 14
    assert not mat_cat_3d.validate(script)["errors"]


def test_without_a_render_machine_it_stops_and_says_what_to_turn_on(an, db, topic, tool):  # noqa: F811
    page = ready(an, db, topic)
    before = len(tool.calls)
    an.post(f"{page}/render-final")
    assert run_queued(db, "final").status == "failed"
    assert "Cài đặt › Máy render" in an.get(page).json()["error"] and len(tool.calls) == before


@pytest.mark.parametrize(("route", "step"), [("render", "draft"), ("render-final", "final")])
def test_the_machine_gets_the_blender_files_and_time_enough(an, db, storage, topic, tool, route, step):  # noqa: F811
    machine_on(an)
    page = ready(an, db, topic)
    an.post(f"{page}/{route}")
    job = run_queued(db, step)
    assert (job.status, job.node_stage) == ("running", "ready")
    manifest = render_nodes.manifest_of(storage, job.id)
    assert manifest["timeout"] == mat_cat_3d.BLENDER_TIMEOUT
    assert ("--nhap" in manifest["args"]) == (step == "draft")
    names = {name for name, _ in mat_cat_3d.tool_files(TAP)}
    assert {f"tap/{TAP}/{n}" for n in ("phim.blend", "blender.json", "scene.js")} <= names
    assert {"lib/blender.mjs", "lib/chuyen-dong.js", "lib/phim.py"} <= names
    assert db.get(TemplateVideoJob, int(page.rsplit("/", 1)[1])).error is None


@pytest.mark.parametrize("tap", [TAP, "gian", "kien", "ve"])
def test_every_object_of_the_map_is_a_different_one(tap):
    data = json.loads((mat_cat_3d.tool_dir() / "tap" / tap / "blender.json").read_text(encoding="utf-8"))
    assert data["meshes"] == sorted(set(data["meshes"])) and data["meshes"][-1] < data["objects"]


@pytest.mark.skipif(not shutil.which("node") or os.name == "nt", reason="needs Node and a shell script")
def test_blender_is_found_by_its_answer_and_its_absence_is_explained(tmp_path):
    exe = tmp_path / "blender"
    exe.write_text("#!/bin/sh\necho 'Blender 5.3.1'\n")
    exe.chmod(0o755)
    code = (
        "import('./lib/blender.mjs').then(m=>{try{const b=m.findBlender();console.log(b.major,b.minor)}"
        "catch(e){console.log(e.message)}})"
    )

    def find(path):
        env = os.environ | {"BLENDER_PATH": str(path)}
        done = subprocess.run(["node", "-e", code], cwd=mat_cat_3d.tool_dir(), env=env, capture_output=True, text=True)
        return done.stdout.strip()

    assert find(exe) == "5 3"
    assert "BLENDER_PATH" in find(tmp_path / "khong-co") and "Blender 5.3" in find(tmp_path / "khong-co")


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs FFmpeg")
@pytest.mark.parametrize(
    ("tap", "rate", "ok"), [("gian", 24, True), ("gian", 30, False), ("moi", 30, True), ("moi", 24, False)]
)
def test_blenders_films_are_measured_at_their_own_24_frames_a_second(tap, rate, ok, tmp_path):
    """A film Blender drew was refused by round 2 for not having Chrome's 30, so it could never go to Chờ duyệt."""
    file = tmp_path / "v.mp4"
    source = ["-f", "lavfi", "-i", f"testsrc=size=108x192:rate={rate}:duration=2"]
    subprocess.run(["ffmpeg", "-v", "error", *source, "-pix_fmt", "yuv420p", str(file)], check=True)
    tv = SimpleNamespace(script_json={"tap": tap}, script_version=1, timing_json=[], qc_json=None)
    mat_cat_3d._measure_final(tv, file, 0)
    [row] = [r for r in tv.qc_json["final"] if r["name"] == "Số hình mỗi giây"]
    assert row == {"name": "Số hình mỗi giây", "value": str(rate), "ok": ok}
