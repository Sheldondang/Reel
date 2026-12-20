""" "Video mẫu" › Huyền thoại 3D: an episode's background music from Thư viện nhạc (copied into the video, the template's
own when none), given to every render, and a change remixing only the sound of the draft and the final
(render.mjs --audio-only, the frames copied). docs/decisions/2026-12-20-huyen-thoai-3d-episode-music.md."""

import json
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from test_huyen_thoai_3d import fake_render, made, sample
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import huyen_thoai_3d, mat_cat, render_nodes
from reels_api.models import AppSetting, MusicTrack, TemplateVideoJob, TemplateVideoRender
from reels_api.node import _unpack

SONG = b"ID3 fake song bytes"


@pytest.fixture(autouse=True)
def worker_up(db):
    """The worker has started on this code and said it runs the `music` step (worker.announce_steps)."""
    db.merge(AppSetting(key=mat_cat.WORKER_STEPS, value=mat_cat.worker_steps_value()))
    db.commit()


def track(db, storage, me, name="Windy Hill", claimed=False) -> MusicTrack:  # noqa: F811
    key = f"music/track-{abs(hash(name)) % 10**8}.mp3"
    storage.save_bytes(key, SONG + name.encode())
    row = MusicTrack(
        name=name, topics=["chung"], mood="piano", storage_key=key, created_by_id=me.id, claimed_on_youtube=claimed
    )
    db.add(row)
    db.commit()
    return row


def listen(monkeypatch, tmp_path) -> list[dict]:
    """render.mjs faked as in test_huyen_thoai_3d, and for --audio-only a real WAV; each call's args and the bytes of
    the music file it was given (while the step's folder still exists)."""
    fake_render(monkeypatch, tmp_path)
    inner = mat_cat.run_render
    heard: list[dict] = []

    def fake(args, timeout, on_progress=None, folder=None):
        music = args[args.index("--music") + 1] if "--music" in args else None
        heard.append({"args": list(args), "music": Path(music).read_bytes() if music else None})
        if "--audio-only" in args:
            out = args[args.index("--out") + 1]
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=660:duration=3", out], check=True
            )
            return "Nhạc: x\nTiếng: 3 tiếng động", 0
        return inner(args, timeout, on_progress, folder)

    monkeypatch.setattr(mat_cat, "run_render", fake)
    return heard


def audio_of(path: Path) -> str:
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", str(path)],
        capture_output=True,
        text=True,
    )
    return probe.stdout


def with_final(an, db, topic) -> int:  # noqa: F811
    tv_id = made(an, topic, script_json=sample())["id"]
    an.post(f"/api/template-videos/{tv_id}/render")
    assert run_queued(db, "draft").status == "done"
    an.post(f"/api/template-videos/{tv_id}/generate-voice")
    assert run_queued(db, "voice").status == "done"
    an.post(f"/api/template-videos/{tv_id}/render-final")
    assert run_queued(db, "final").status == "done"
    return tv_id


def test_a_library_track_is_copied_for_the_episode_and_given_to_its_renders(  # noqa: F811
    an, db, me, storage, topic, monkeypatch, tmp_path
):
    heard = listen(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    fresh = an.get(f"/api/template-videos/{tv_id}").json()
    assert fresh["music_choice"] is True and fresh["music"] is None  # the template's own music
    song = track(db, storage, me)

    chosen = an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": song.id})
    assert chosen.status_code == 200, chosen.text
    assert chosen.json()["job_id"] is None  # nothing made yet: nothing to remix
    assert chosen.json()["music"]["name"] == "Windy Hill"
    assert an.get(chosen.json()["music"]["url"]).content == SONG + b"Windy Hill"
    storage.delete(song.storage_key)  # the library's file going away never changes the video
    tv = db.get(TemplateVideoJob, tv_id)
    assert tv.music_key.startswith(f"template-videos/{tv_id}/") and storage.exists(tv.music_key)

    an.post(f"/api/template-videos/{tv_id}/render")
    assert run_queued(db, "draft").status == "done"
    draft = heard[-1]
    assert "--music" in draft["args"] and draft["music"] == SONG + b"Windy Hill"

    an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": None})
    run_queued(db, "music")
    an.post(f"/api/template-videos/{tv_id}/render")
    assert run_queued(db, "draft").status == "done"
    assert "--music" not in heard[-1]["args"]  # back to the template's own music
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).music_key is None


def test_changing_the_music_remixes_the_sound_of_the_draft_and_final_and_keeps_their_frames(  # noqa: F811
    an, db, me, storage, topic, monkeypatch, tmp_path
):
    heard = listen(monkeypatch, tmp_path)
    tv_id = with_final(an, db, topic)
    before = an.get(f"/api/template-videos/{tv_id}").json()
    old_draft, old_final = db.get(TemplateVideoJob, tv_id).draft_key, db.get(TemplateVideoJob, tv_id).final_key
    frames = len(heard)

    changed = an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": track(db, storage, me).id})
    assert changed.json()["job_id"] and changed.json()["status"] == "music_running"
    assert an.post(f"/api/template-videos/{tv_id}/render").status_code == 409  # one step at a time
    job = run_queued(db, "music")
    assert job.status == "done", (job.error, job.error_detail)

    remix = heard[frames:]
    assert len(remix) == 2 and all("--audio-only" in call["args"] for call in remix)  # no frame is drawn again
    draft_call, final_call = remix
    assert "--voice-dir" not in draft_call["args"] and "--voice-dir" in final_call["args"]
    assert all(call["music"] == SONG + b"Windy Hill" for call in remix)
    db.expire_all()
    tv = db.get(TemplateVideoJob, tv_id)
    assert tv.status == "final_ready" and tv.draft_key != old_draft and tv.final_key != old_final
    assert not storage.exists(old_draft) and not storage.exists(old_final)
    assert audio_of(storage.path(tv.final_key)).split() == ["video", "audio"]
    after = an.get(f"/api/template-videos/{tv_id}").json()
    assert after["final_url"] != before["final_url"]  # a new name: the browser never plays the cached sound
    row = db.query(TemplateVideoRender).filter_by(job_id=tv_id, kind="music").one()
    assert row.ok and "Windy Hill" in row.log


def test_a_claimed_or_missing_track_a_busy_or_sent_video_and_another_template_are_refused(  # noqa: F811
    an, db, me, storage, topic, monkeypatch, tmp_path
):
    listen(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    claimed = an.put(
        f"/api/template-videos/{tv_id}/music", json={"track_id": track(db, storage, me, "Bị claim", True).id}
    )
    assert claimed.status_code == 409 and "claim" in claimed.json()["message"]
    assert an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": 99999}).status_code == 404

    an.post(f"/api/template-videos/{tv_id}/render")
    busy = an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": track(db, storage, me).id})
    assert busy.status_code == 409 and "đang được dựng" in busy.json()["message"]
    run_queued(db, "draft")

    tv = db.get(TemplateVideoJob, tv_id)
    tv.status = "published"
    db.commit()
    sent = an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": None})
    assert sent.status_code == 409 and "gửi duyệt" in sent.json()["message"]

    other = an.post("/api/template-videos", json={"topic_id": topic.id, "idea": "Hầm biogas"}).json()["id"]
    refused = an.put(f"/api/template-videos/{other}/music", json={"track_id": None})
    assert refused.status_code == 400
    assert an.get(f"/api/template-videos/{other}").json()["music_choice"] is False


def test_music_gone_from_the_video_stops_the_render_with_why(an, db, me, storage, topic, monkeypatch, tmp_path):  # noqa: F811
    listen(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": track(db, storage, me).id})
    storage.delete(db.get(TemplateVideoJob, tv_id).music_key)
    an.post(f"/api/template-videos/{tv_id}/render")
    failed = run_queued(db, "draft")
    assert failed.status == "failed" and "Nhạc nền" in failed.error


def test_a_render_machine_gets_the_music_beside_the_data(app, an, db, me, storage, topic, monkeypatch, tmp_path):  # noqa: F811
    listen(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": track(db, storage, me).id})
    token = an.post("/api/render-nodes", json={"name": "Máy nhà An"}).json()["token"]
    an.put("/api/render-nodes/setting", json={"enabled": True})
    an.post(f"/api/template-videos/{tv_id}/render")
    assert run_queued(db, "draft").node_stage == "ready"

    node = TestClient(app, headers={"Authorization": f"Bearer {token}"})
    job_id = node.post("/api/node/claim", json={"kinds": list(render_nodes.MACHINE_KINDS)}).json()["job_id"]
    (tmp_path / "b.zip").write_bytes(node.get(f"/api/node/jobs/{job_id}/bundle").content)
    manifest = _unpack(tmp_path / "b.zip", tmp_path / "b")
    at = manifest["args"].index("--music")
    music = manifest["args"][at + 1]
    assert not Path(music).is_absolute() and (tmp_path / "b" / music).read_bytes() == SONG + b"Windy Hill"


def test_without_a_chosen_track_the_episode_has_no_music_and_a_chosen_one_sits_12_db_under_the_voice():
    """The template's own beat is gone (sound effects stay): no track chosen means no music, so a member adds their own.
    A library track is brought to library_lufs, then lowered 12 dB under the voice (18 dB buried it, 2026-12-20)."""
    cues = json.loads((huyen_thoai_3d.tool_dir() / "cues.json").read_text(encoding="utf-8"))
    music = cues["music"]
    assert "file" not in music
    assert music["gain_with_voice"] == -12
    assert music["library_lufs"] == -19
    assert cues["transition"] and (huyen_thoai_3d.tool_dir() / "sfx" / f"{cues['transition'][0]}.wav").exists()
