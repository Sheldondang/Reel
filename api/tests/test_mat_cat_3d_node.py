""" "Video mẫu" › "Mặt cắt 3D – Sa bàn" on a render machine (mat_cat_3d._hand_off, render_nodes.render_template): the draft and
the final are packed with the sentences' times, the voice and one subject's tool files; the machine's own Python makes the sound.
docs/decisions/2026-12-28-mat-cat-3d-render-machine.md."""

import json
import re
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path

import pytest
from sqlalchemy import select
from test_huyen_thoai_3d_node import fake_machine, machine_on, take
from test_mat_cat import run_queued
from test_mat_cat_3d import an, confirm, make, script, tool, topic  # noqa: F401  (fixtures)

from reels_api import mat_cat, mat_cat_3d, render_nodes
from reels_api.models import Job, TemplateVideoJob, TemplateVideoRender


@pytest.fixture
def machine_python(monkeypatch):
    """A machine whose Python has what the manifest asks for (CI installs the api without the "matcat3d" extra)."""
    monkeypatch.setattr(mat_cat_3d, "PYTHON_MODULES", ("json",))


def test_the_modules_a_machine_must_have_are_the_ones_its_script_installs():
    api = Path(__file__).resolve().parents[1]
    extras = tomllib.loads((api / "pyproject.toml").read_text(encoding="utf-8"))["project"]["optional-dependencies"]
    installed = {re.match(r"[\w-]+", one)[0] for one in extras["matcat3d"]}
    assert set(mat_cat_3d.PYTHON_MODULES) == installed
    assert "[matcat3d]" in (api / "scripts" / "render-node.ps1").read_text(encoding="utf-8-sig")


def ready_for_final(an, db, topic) -> int:  # noqa: F811
    tv_id = make(an, topic, script_json=script())
    page = f"/api/template-videos/{tv_id}"
    an.post(f"{page}/stills", json={})
    assert run_queued(db, "stills").status == "done"
    an.post(f"{page}/voice", files={"file": ("giong.wav", b"RIFF....", "audio/wav")})
    assert run_queued(db, "timing").status == "done"
    assert confirm(an, tv_id, 1).status_code == 200
    return tv_id


def test_the_final_is_rendered_by_the_machine_and_measured_by_the_api(
    app,
    an,
    db,
    storage,
    topic,
    tool,
    machine_python,
    monkeypatch,
    tmp_path,  # noqa: F811
):
    token = machine_on(an)
    tv_id = ready_for_final(an, db, topic)  # the stills and the voice's times stay on the VPS
    page = f"/api/template-videos/{tv_id}"
    before = len(tool.calls)
    an.post(f"{page}/render-final")
    job = run_queued(db, "final")
    assert (job.status, job.node_stage) == ("running", "ready") and len(tool.calls) == before

    calls = fake_machine(monkeypatch, tmp_path)
    node, job_id, folder, manifest = take(app, token, tmp_path)
    for name in ("render.mjs", "build.mjs", "package-lock.json", "lib/mix.py", "lib/words.py", "tap/moi/sound.py"):
        assert (folder / "tool" / name).is_file(), name
    assert list((folder / "tool" / "tieng").glob("*.wav"))
    for name in ("node_modules", "media", "tai-lieu", "tap/_trang"):
        assert not (folder / "tool" / name).exists(), name
    lines = json.loads((folder / "times.json").read_text(encoding="utf-8"))["lines"]
    assert len(lines) == 14 and (lines[1]["start"], lines[1]["end"]) == (7.0, 13.0)
    assert (folder / "voice.wav").read_bytes() == b"RIFF...."

    result = render_nodes.render_bundle(folder, manifest)
    [args] = calls
    assert args[0] == str(folder / "times.json") and "--gpu" in args
    assert args[args.index("--tap") + 1] == "moi" and args[args.index("--voice-file") + 1] == "voice.wav"
    assert args[args.index("--python") + 1] == sys.executable
    node.put(f"/api/node/jobs/{job_id}/output", content=(folder / "output.mp4").read_bytes())
    assert node.post(f"/api/node/jobs/{job_id}/done", json=result).json() == {"ok": True}

    db.expire_all()
    done = an.get(page).json()
    assert done["status"] == "final_ready" and done["final_url"] and db.get(Job, job_id).status == "done"
    assert done["timeline"]["duration"] == pytest.approx(14 * 6 + 13 * 0.38 + 0.6, abs=0.06)
    assert len(done["timeline"]["scenes"]) == 14
    assert tool.lengths == [("final", (30, 180))]
    assert {"name": "Giọng đọc đủ mọi câu", "value": "14/14", "ok": True} in done["qc"][1]["measured"]
    row = db.scalar(
        select(TemplateVideoRender).where(TemplateVideoRender.job_id == tv_id, TemplateVideoRender.kind == "final")
    )
    assert row.ok and "Máy nhà An" in row.log and "QC vòng 2 (final)" in row.log


def test_the_draft_goes_without_the_voice_and_is_not_kept_for_a_changed_script(
    app,
    an,
    db,
    topic,
    tool,
    machine_python,
    monkeypatch,
    tmp_path,  # noqa: F811
):
    token = machine_on(an)
    tv_id = ready_for_final(an, db, topic)
    an.post(f"/api/template-videos/{tv_id}/render")
    assert run_queued(db, "draft").node_stage == "ready"
    fake_machine(monkeypatch, tmp_path)
    node, job_id, folder, manifest = take(app, token, tmp_path)
    assert "--voice-file" not in manifest["args"] and not (folder / "voice.wav").exists()
    result = render_nodes.render_bundle(folder, manifest)
    db.get(TemplateVideoJob, tv_id).script_version += 1
    db.commit()
    node.put(f"/api/node/jobs/{job_id}/output", content=(folder / "output.mp4").read_bytes())
    answer = node.post(f"/api/node/jobs/{job_id}/done", json=result).json()
    assert answer["ok"] is False and "đã đổi" in answer["error"]
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).draft_key is None and tool.lengths == []


def bundle(tmp_path) -> tuple:
    folder = tmp_path / "bundle"
    folder.mkdir()
    manifest = {"kind": "template", "template": "mat-cat-3d", "tool_hash": "x", "data": "times.json", "timeout": 60}
    return folder, manifest


def test_a_machine_without_the_python_modules_says_which_before_it_installs_anything(monkeypatch, tmp_path):
    folder, manifest = bundle(tmp_path)
    monkeypatch.setattr(render_nodes, "prepare_tool", lambda *a: pytest.fail("installed"))
    with pytest.raises(render_nodes.TemplateRenderError) as stopped:
        render_nodes.render_bundle(folder, manifest | {"python": ["json", "khong_co_thu_vien"]})
    assert "khong_co_thu_vien" in stopped.value.message and "json" not in stopped.value.message
    assert "render-node.ps1" in stopped.value.message


def test_the_tools_own_reason_reaches_the_member(monkeypatch, tmp_path):
    folder, manifest = bundle(tmp_path)
    monkeypatch.setattr(render_nodes, "prepare_tool", lambda *a: tmp_path)
    monkeypatch.setattr(mat_cat, "run_render", lambda *a, **k: ("LỖI: thiếu từ 4 xịt\n", 1))
    with pytest.raises(render_nodes.TemplateRenderError) as stopped:
        render_nodes.render_bundle(folder, manifest)
    assert "thiếu từ 4 xịt" in stopped.value.message


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node")
def test_render_mjs_turns_the_machines_call_into_build_mjs_arguments(tmp_path):
    shutil.copyfile(mat_cat_3d.tool_dir() / "render.mjs", tmp_path / "render.mjs")
    (tmp_path / "build.mjs").write_text(
        "console.log(JSON.stringify([process.argv.slice(2), process.env.PYTHON_PATH, process.env.GPU ?? null]))"
    )
    times = tmp_path / "b" / "times.json"

    def run(*args):
        return subprocess.run(["node", "render.mjs", *args], cwd=tmp_path, capture_output=True, encoding="utf-8")

    machine = [str(times), "--out", "o.mp4", "--tap", "moi", "--voice-file", "voice.wav"]
    argv, python, gpu = json.loads(run(*machine, "--python", "py", "--gpu").stdout)
    work, voice = str(times.parent / "work"), str(times.parent / "voice.wav")
    assert argv == ["--out", "o.mp4", "--tap", "moi", "--times", str(times), "--work", work, "--voice", voice]
    assert (python, gpu) == ("py", "1")
    assert json.loads(run(*machine, "--python", "py").stdout)[2] is None
    # The worker's own call is passed on as it is.
    assert json.loads(run("--tap", "moi", "--times", "t", "--python", "py").stdout)[0] == [
        "--tap", "moi", "--times", "t",
    ]  # fmt: skip
    old = run(*machine, "--gpu")  # a machine on older code passes no --python
    assert old.returncode == 1 and "LỖI: máy render đang chạy bản cũ" in old.stderr
