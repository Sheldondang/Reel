""" "Video mẫu" › "Huyền thoại 3D" on a render machine (render_nodes.py, huyen_thoai_3d._hand_off): with render machines on,
the draft and the final are packed with the data, the photos, the voice lines and the tool folder; a machine on new code
claims them, renders them with render.mjs on its graphics card (faked here) and the api saves the MP4 as the worker
would. docs/decisions/2026-12-20-template-video-on-render-machine.md."""

import json
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from test_huyen_thoai_3d import cutout_png, fake_render, library_photo, made, sample
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)
from test_upload_mp4 import make_mp4

from reels_api import huyen_thoai_3d, mat_cat, render_nodes
from reels_api.models import Job, TemplateVideoJob, TemplateVideoRender
from reels_api.node import _safe_name, _unpack


def machine_on(an) -> str:  # noqa: F811
    made_node = an.post("/api/render-nodes", json={"name": "Máy nhà An"})
    assert made_node.status_code == 201, made_node.text
    assert an.put("/api/render-nodes/setting", json={"enabled": True}).status_code == 200
    return made_node.json()["token"]


def as_node(app, token: str) -> TestClient:
    return TestClient(app, headers={"Authorization": f"Bearer {token}"})


def with_voice(an, db, topic, monkeypatch, tmp_path, script=None) -> int:  # noqa: F811
    """A video of the sample with its voice made (the voice stays on the VPS, render machines or not)."""
    calls = fake_render(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=script or sample())["id"]
    an.post(f"/api/template-videos/{tv_id}/generate-voice")
    assert run_queued(db, "voice").status == "done"
    assert calls == []
    return tv_id


def fake_machine(monkeypatch, tmp_path, layout="[]") -> list[list[str]]:
    """The machine's side faked: the tool "installed" in a folder of the test, render.mjs answering as the real one."""
    tool = tmp_path / "installed"
    tool.mkdir(exist_ok=True)
    monkeypatch.setattr(render_nodes, "prepare_tool", lambda source, template, digest: tool)
    mp4 = make_mp4(tmp_path, seconds=3)
    calls: list[list[str]] = []

    def fake(args, timeout, on_progress=None, folder=None):
        assert folder == tool
        calls.append(list(args))
        if "--check" in args:
            return f"GPU NVIDIA\nLAYOUT {layout}", 0
        Path(args[args.index("--out") + 1]).write_bytes(mp4)
        return 'GPU NVIDIA\nTIMELINE {"total": 33.5, "scenes": []}\nkhung 1/1', 0

    monkeypatch.setattr(mat_cat, "run_render", fake)
    return calls


def take(app, token, tmp_path) -> tuple[TestClient, int, Path, dict]:
    node = as_node(app, token)
    claimed = node.post("/api/node/claim", json={"kinds": list(render_nodes.MACHINE_KINDS)}).json()
    assert claimed["kind"] == mat_cat.JOB_KIND
    job_id = claimed["job_id"]
    bundle = node.get(f"/api/node/jobs/{job_id}/bundle")
    assert bundle.status_code == 200
    (tmp_path / "bundle.zip").write_bytes(bundle.content)
    folder = tmp_path / "unpacked"
    return node, job_id, folder, _unpack(tmp_path / "bundle.zip", folder)


def test_the_final_waits_for_a_machine_which_renders_it_on_its_graphics_card_and_the_api_keeps_it(  # noqa: F811
    app, an, db, me, storage, topic, monkeypatch, tmp_path
):
    tv_id = with_voice(an, db, topic, monkeypatch, tmp_path)
    ref = an.post(
        f"/api/template-videos/{tv_id}/images", json={"media_id": library_photo(db, me, storage, cutout_png())}
    ).json()["ref"]
    data = sample()
    data["spec_image"]["src"] = ref
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": data}).status_code == 200
    an.post(f"/api/template-videos/{tv_id}/generate-voice")
    assert run_queued(db, "voice").status == "done"
    token = machine_on(an)
    vps = fake_render(monkeypatch, tmp_path)

    an.post(f"/api/template-videos/{tv_id}/render-final")
    job = run_queued(db, "final")
    assert (job.status, job.node_stage) == ("running", "ready") and vps == []  # the VPS rendered nothing
    db.expire_all()
    waiting = an.get(f"/api/template-videos/{tv_id}").json()
    assert waiting["node_stage"] == "ready" and waiting["step"] == "final"
    # A machine on code from before "Video mẫu" names no kinds and is never given it.
    assert as_node(app, token).post("/api/node/claim").json() == {"job_id": None}

    calls = fake_machine(monkeypatch, tmp_path)
    node, job_id, folder, manifest = take(app, token, tmp_path)
    assert job_id == job.id and manifest["step"] == "final" and manifest["check"] is True
    for name in ("render.mjs", "huyen_thoai.html", "cues.json", "package-lock.json", "data/gtx1060_hop.png"):
        assert (folder / "tool" / name).is_file(), name
    assert list((folder / "tool" / "fonts").rglob("*.woff2")) and list((folder / "tool" / "sfx").glob("*.wav"))
    for name in (
        "corner_logo.mjs",
        "pc-life.png",
    ):  # PC Life's logo: render.mjs lays it, no picture comes with the data
        assert (folder / "tool" / "video-styles" / "logo" / name).is_file(), name
    assert not (folder / "tool" / "node_modules").exists()
    sent = json.loads((folder / "data.json").read_text(encoding="utf-8"))
    assert "brand_logo" not in sent
    assert sent["spec_image"]["src"].startswith("images/")  # beside the data, wherever the machine unpacks it
    assert (folder / sent["spec_image"]["src"]).read_bytes() == cutout_png()
    assert sent["hero_image"] == "data/gtx1060_hop.png"  # the tool's sample, found in the tool folder
    assert sorted(p.stem for p in (folder / "voice").glob("*.mp3")) == sorted(huyen_thoai_3d.SCENES)

    result = render_nodes.render_bundle(folder, manifest)
    assert calls[0][1] == "--check" and "--out" in calls[1]
    assert all("--gpu" in c and "--voice-dir" in c for c in calls)
    assert result["timeline"]["total"] == 33.5 and "GPU NVIDIA" in result["log"]
    assert node.put(f"/api/node/jobs/{job_id}/output", content=(folder / "output.mp4").read_bytes()).status_code == 200
    assert node.post(f"/api/node/jobs/{job_id}/done", json=result).json() == {"ok": True}

    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert done["status"] == "final_ready" and done["final_url"] and done["node_stage"] is None
    assert done["timeline"]["total"] == 33.5
    assert done["renders"][0]["ok"] is True
    row = db.scalar(
        select(TemplateVideoRender).where(TemplateVideoRender.job_id == tv_id, TemplateVideoRender.kind == "final")
    )
    assert "Máy nhà An" in row.log and "GPU NVIDIA" in row.log and row.finished_at
    assert db.get(Job, job_id).status == "done" and not storage.exists(render_nodes.bundle_key(job_id))


def test_the_draft_goes_without_the_voice_and_a_machines_failure_fails_the_video_with_why(  # noqa: F811
    app, an, db, storage, topic, monkeypatch, tmp_path
):
    fake_render(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    token = machine_on(an)
    an.post(f"/api/template-videos/{tv_id}/render")
    assert run_queued(db, "draft").node_stage == "ready"
    node, job_id, folder, manifest = take(app, token, tmp_path)
    assert manifest["args"] == ["--scale", "1"] and manifest["voice_dir"] is None and manifest["check"] is False

    failed = node.post(f"/api/node/jobs/{job_id}/fail", json={"error": "Dựng video không thành công", "detail": "x"})
    assert failed.status_code == 200
    db.expire_all()
    stopped = an.get(f"/api/template-videos/{tv_id}").json()
    assert stopped["status"] == "failed" and stopped["error"] == "Dựng video không thành công"
    assert stopped["renders"][0]["ok"] is False and "Máy nhà An" in stopped["renders"][0]["log"]
    assert not storage.exists(render_nodes.bundle_key(job_id))


def test_the_stills_stay_on_the_vps_with_render_machines_on(an, db, topic, monkeypatch, tmp_path):  # noqa: F811
    calls = fake_render(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    machine_on(an)
    an.post(f"/api/template-videos/{tv_id}/stills")
    job = run_queued(db, "stills")
    assert (job.status, job.node_stage) == ("done", None) and calls[0][1:3] == ["--stills", "auto"]


def test_a_layout_problem_found_on_the_machine_stops_before_the_render(monkeypatch, tmp_path):
    blocking = json.dumps([{"scene": "hook", "level": "blocking", "issue": "chữ tràn khung", "text": "ABC"}])
    calls = fake_machine(monkeypatch, tmp_path, layout=blocking)
    folder = tmp_path / "bundle"
    folder.mkdir()
    manifest = {
        "kind": "template",
        "template": "huyen-thoai-3d",
        "tool_hash": "x",
        "data": "data.json",
        "voice_dir": "voice",
        "check": True,
        "args": [],
        "timeout": 60,
        "check_timeout": 60,
    }
    with pytest.raises(render_nodes.TemplateRenderError) as stopped:
        render_nodes.render_bundle(folder, manifest)
    assert "chữ tràn khung" in stopped.value.message and "ABC" in stopped.value.detail
    assert len(calls) == 1  # nothing rendered


def test_data_changed_while_the_machine_rendered_fails_the_step_instead_of_keeping_an_old_video(  # noqa: F811
    app, an, db, storage, topic, monkeypatch, tmp_path
):
    fake_render(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    token = machine_on(an)
    an.post(f"/api/template-videos/{tv_id}/render")
    run_queued(db, "draft")
    fake_machine(monkeypatch, tmp_path)
    node, job_id, folder, manifest = take(app, token, tmp_path)
    result = render_nodes.render_bundle(folder, manifest)
    tv = db.get(TemplateVideoJob, tv_id)
    tv.script_version += 1
    db.commit()
    node.put(f"/api/node/jobs/{job_id}/output", content=(folder / "output.mp4").read_bytes())
    answer = node.post(f"/api/node/jobs/{job_id}/done", json=result).json()
    assert answer["ok"] is False and "đã đổi" in answer["error"]
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).draft_key is None and db.get(Job, job_id).status == "failed"


@pytest.mark.parametrize(
    ("name", "ok"),
    [
        ("manifest.json", True),
        ("tool/fonts/bai/a.woff2", True),
        ("../escape.txt", False),
        ("tool/../../x", False),
        ("/etc/passwd", False),
        ("C:/x.txt", False),
        ("tool\\x", False),
        (".hidden/x", False),
        ("tool//x", False),
    ],
)
def test_a_bundle_unpacks_only_plain_relative_paths(name, ok, tmp_path):
    assert _safe_name(name) is ok
    if "\\" in name:
        return  # zipfile itself turns a backslash into "/" on Windows; the check above is what refuses it elsewhere
    with zipfile.ZipFile(tmp_path / "b.zip", "w") as archive:
        archive.writestr("manifest.json", "{}")
        if name != "manifest.json":
            archive.writestr(name, "x")
    if ok:
        assert _unpack(tmp_path / "b.zip", tmp_path / "out") == {}
    else:
        with pytest.raises(ValueError):
            _unpack(tmp_path / "b.zip", tmp_path / "out")


def test_the_tool_is_installed_once_per_version_and_again_after_a_stopped_install(monkeypatch, tmp_path):
    monkeypatch.setattr(render_nodes, "tool_cache", lambda: tmp_path / "cache")
    monkeypatch.setattr(render_nodes, "_npm", lambda: "npm")
    installs: list[Path] = []

    class Done:
        returncode, stdout, stderr = 0, "", ""

    def run(command, cwd, **kwargs):
        assert command[1] == "ci" and (Path(cwd) / "render.mjs").is_file()
        installs.append(Path(cwd))
        return Done()

    monkeypatch.setattr(render_nodes.subprocess, "run", run)
    source = tmp_path / "tool"
    source.mkdir()
    (source / "render.mjs").write_text("x")
    first = render_nodes.prepare_tool(source, "huyen-thoai-3d", "abc")
    assert render_nodes.prepare_tool(source, "huyen-thoai-3d", "abc") == first and len(installs) == 1
    (first / ".ready").unlink()  # an install stopped half-way
    render_nodes.prepare_tool(source, "huyen-thoai-3d", "abc")
    render_nodes.prepare_tool(source, "huyen-thoai-3d", "def")  # a new version of the tool
    assert len(installs) == 3
    assert render_nodes.tool_hash([("a", b"1")]) != render_nodes.tool_hash([("a", b"2")])
