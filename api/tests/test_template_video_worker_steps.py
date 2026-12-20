""" "Video mẫu" steps and the worker's code: the api deploys before the worker (CI deploys the api, then builds the worker for
16-17 minutes), so a step added in a release must never be queued for a worker still on the code before it. Production
2026-12-20: Huyền thoại 3D #9 chose music, the new api queued the `music` step, the old worker failed it with
`KeyError: 'music'` and then rendered the final without the chosen music. The worker now says which steps it runs
(`worker.announce_steps`), and the api refuses a newer step, or a render with music, until it has.
docs/decisions/2026-12-20-worker-announces-template-steps.md"""

from contextlib import contextmanager

import pytest
from test_huyen_thoai_3d import made, sample
from test_huyen_thoai_3d_music import listen, track
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import mat_cat, worker
from reels_api.models import AppSetting, TemplateVideoJob


@pytest.fixture
def factory(db):
    @contextmanager
    def same():
        yield db

    return same


def forget_worker(db) -> None:
    """The worker of the release before: it never announced its steps."""
    row = db.get(AppSetting, mat_cat.WORKER_STEPS)
    if row is not None:
        db.delete(row)
        db.commit()


def test_an_episode_made_before_music_existed_takes_music_and_its_final_plays_it(  # noqa: F811
    an, db, me, storage, topic, monkeypatch, tmp_path, factory
):
    """The first guess at the cause: data written before the feature has no "music" key. It never needed one."""
    worker.announce_steps(factory)
    heard = listen(monkeypatch, tmp_path)
    data = sample()
    assert "music" not in data
    tv_id = made(an, topic, script_json=data)["id"]
    an.post(f"/api/template-videos/{tv_id}/generate-voice")
    assert run_queued(db, "voice").status == "done"
    an.post(f"/api/template-videos/{tv_id}/render-final")
    assert run_queued(db, "final").status == "done"
    assert "--music" not in heard[-1]["args"]  # the template's own music

    chosen = an.put(
        f"/api/template-videos/{tv_id}/music", json={"track_id": track(db, storage, me, "Nhạc GG Setup").id}
    )
    assert chosen.status_code == 200, chosen.text
    job = run_queued(db, "music")
    assert job.status == "done", (job.error, job.error_detail)
    assert "--audio-only" in heard[-1]["args"]
    assert heard[-1]["music"].endswith("Nhạc GG Setup".encode())

    an.post(f"/api/template-videos/{tv_id}/render-final")
    assert run_queued(db, "final").status == "done"
    final = [c for c in heard if "--out" in c["args"] and "--audio-only" not in c["args"]][-1]
    assert final["music"].endswith("Nhạc GG Setup".encode())  # the final render plays the chosen music


def test_a_worker_on_older_code_is_never_given_the_music_step_or_a_render_with_music(  # noqa: F811
    an, db, me, storage, topic, monkeypatch, tmp_path, factory
):
    listen(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    an.post(f"/api/template-videos/{tv_id}/render")
    assert run_queued(db, "draft").status == "done"
    forget_worker(db)

    refused = an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": track(db, storage, me).id})
    assert refused.status_code == 409 and "cập nhật" in refused.json()["message"], refused.text
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).music_key is None  # nothing changed, nothing queued
    assert mat_cat.active_job(db, tv_id) is None

    tv = db.get(TemplateVideoJob, tv_id)
    tv.music_key, tv.music_name = "template-videos/x/music.mp3", "Nhạc GG Setup"  # chosen while the worker was new
    db.commit()
    assert an.post(f"/api/template-videos/{tv_id}/render-final").status_code in (409,)
    with_music = an.post(f"/api/template-videos/{tv_id}/render")
    assert with_music.status_code == 409 and "cập nhật" in with_music.json()["message"]
    tv.music_key, tv.music_name = None, None
    db.commit()
    assert an.post(f"/api/template-videos/{tv_id}/render").status_code == 202  # the steps every worker knows still go
    run_queued(db, "draft")

    worker.announce_steps(factory)  # the new worker is up
    assert (
        an.put(f"/api/template-videos/{tv_id}/music", json={"track_id": track(db, storage, me).id}).status_code == 200
    )


def test_the_worker_announces_every_step_of_the_shared_queue(db, factory):
    forget_worker(db)
    worker.announce_steps(factory)
    announced = db.get(AppSetting, mat_cat.WORKER_STEPS).value
    assert set(announced["steps"]) == set(mat_cat.STEPS) and "music" in announced["steps"]
