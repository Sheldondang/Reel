"""A long "Video mẫu" step gets the time its template allows on the worker, and a step the worker had to stop is shown as
failed (a final render was killed at 15 minutes and its video stayed "Đang dựng" with no error, 2026-12-24)."""

import pytest
from sqlalchemy.orm import sessionmaker
from test_mat_cat import an, me, topic  # noqa: F401  (fixtures)

from reels_api import giai_dap, mat_cat, rap_pc, worker
from reels_api.models import Job, TemplateVideoJob, TemplateVideoRender


@pytest.fixture
def stuck(an, topic, db):  # noqa: F811
    """A video whose final render is running on this server."""

    def make(key: str = giai_dap.TEMPLATE_KEY) -> tuple[TemplateVideoJob, Job]:
        made = an.post("/api/template-videos", json={"template_key": key, "topic_id": topic.id, "idea": "thử"}).json()
        tv = db.get(TemplateVideoJob, made["id"])
        job = mat_cat.enqueue(db, tv, tv.created_by_id, "final")
        job.status = "running"
        db.add(TemplateVideoRender(job_id=tv.id, kind="final", script_version=tv.script_version))
        db.commit()
        return tv, job

    return make


def test_a_template_step_gets_the_time_its_template_allows(stuck, db, monkeypatch):
    monkeypatch.delenv("JOB_TIMEOUT_SECONDS", raising=False)
    factory = sessionmaker(db.get_bind())
    for kind in (giai_dap, rap_pc):
        _, job = stuck(kind.TEMPLATE_KEY)
        allowed = worker.allowed_seconds(factory, job.id)
        assert allowed > kind.TIMEOUTS["final"] + kind.TIMEOUTS["stills"]  # the layout check runs before the render


def test_every_other_job_keeps_the_usual_limit(db, me, monkeypatch):  # noqa: F811
    monkeypatch.delenv("JOB_TIMEOUT_SECONDS", raising=False)
    job = Job(kind="render", status="running", created_by_id=me.id, params={})
    db.add(job)
    db.commit()
    assert worker.allowed_seconds(sessionmaker(db.get_bind()), job.id) == worker.DEFAULT_JOB_TIMEOUT


def test_a_step_the_worker_stopped_marks_its_video_failed(stuck, db):
    tv, job = stuck()
    worker._fail_if_running(sessionmaker(db.get_bind()), job.id, "Job chạy quá 15 phút nên đã bị dừng", "bị dừng")
    db.expire_all()
    row = db.query(TemplateVideoRender).filter_by(job_id=tv.id).one()
    assert (job.status, tv.status, tv.error) == ("failed", "failed", "Job chạy quá 15 phút nên đã bị dừng")
    assert row.ok is False and row.finished_at is not None


def test_a_step_waiting_for_a_render_machine_is_left_alone(stuck, db):
    tv, job = stuck()
    job.node_stage = "ready"
    db.commit()
    worker._fail_if_running(sessionmaker(db.get_bind()), job.id, "Tiến trình job dừng bất ngờ", "Mã thoát 0")
    db.expire_all()
    assert (job.status, tv.status) == ("running", "final_rendering")
