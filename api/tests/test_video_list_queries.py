"""The video list reads everything it shows in a fixed number of queries, however many videos the team has: one read per
video (and per scene) made `GET /api/videos` hang once there were many."""

import pytest
from conftest import login, make_user, make_video
from sqlalchemy import event

from reels_api import videos as videos_module
from reels_api.models import Brand, Job, SceneLayer, SceneSound


@pytest.fixture
def me(db):
    return make_user(db)


@pytest.fixture
def an(client, me):
    login(client)
    return client


def rendered(db, video):
    """`video` with a current MP4, worked out one video at a time as its own page does."""
    title, scenes = videos_module.split_scenes(db, video)
    video.mp4_key = f"videos/{video.id}/out.mp4"
    video.rendered_signature = videos_module.render_signature(video, title, scenes)


def add_videos(db, storage, me, count, brand):
    made = []
    for _ in range(count):
        video = make_video(db, storage, me)
        video.options = {**(video.options or {}), "brand_id": brand.id, "logo_enabled": True, "text_hold_sec": 3}
        _, scenes = videos_module.split_scenes(db, video)
        for scene in scenes:
            db.add(SceneLayer(scene_id=scene.id, position=0, kind="text", text="Chữ thêm", x=540, y=600))
            db.add(SceneSound(scene_id=scene.id, sound="pop", start=0.5))
        db.add(Job(video_id=video.id, kind="render", status="failed", created_by_id=me.id))
        db.flush()
        rendered(db, video)
        made.append(video)
    db.flush()
    return made


def counted(db, call):
    """What `call` returns and how many statements it ran, starting with nothing loaded, as a new request does."""
    db.flush()
    db.expunge_all()
    ran = []
    connection = db.connection()

    def note(_connection, _cursor, statement, *_rest):
        if statement.lstrip().upper().startswith(("SELECT", "WITH")):
            ran.append(statement)

    event.listen(connection, "before_cursor_execute", note)
    try:
        return call(), ran
    finally:
        event.remove(connection, "before_cursor_execute", note)


def test_more_videos_do_not_mean_more_queries(an, db, me, storage):
    brand = Brand(
        name="Kênh thử", slug="kenh-thu", logo_badge_path="brands/1/badge.png", logo_version="v1", owner_id=me.id
    )
    db.add(brand)
    db.flush()
    add_videos(db, storage, me, 2, brand)
    few, for_few = counted(db, lambda: an.get("/api/videos").json())
    me, brand = db.merge(me), db.merge(brand)
    add_videos(db, storage, me, 6, brand)
    many, for_many = counted(db, lambda: an.get("/api/videos").json())

    assert (len(few), len(many)) == (2, 8)
    assert len(for_many) == len(for_few)
    # Read together, each MP4 is still judged by its own scenes, layers, sounds and logo.
    assert not any(row["mp4_outdated"] for row in many)
    assert all(row["rerender_failed"] and row["title"] for row in many)


def test_each_row_keeps_its_own_scenes_job_and_place_in_the_queue(an, db, me, storage):
    edited, failed, first, second, running = (make_video(db, storage, me) for _ in range(5))
    rendered(db, edited)
    rendered(db, second)
    videos_module.split_scenes(db, edited)[1][-1].text = "Đã sửa sau khi render"
    db.add(Job(video_id=failed.id, kind="render", status="done", created_by_id=me.id))
    db.flush()
    db.add(Job(video_id=failed.id, kind="render", status="failed", created_by_id=me.id))
    db.add(Job(video_id=first.id, kind="render", status="queued", created_by_id=me.id))
    db.flush()
    db.add(Job(video_id=second.id, kind="render", status="queued", created_by_id=me.id))
    db.add(Job(video_id=running.id, kind="script", status="running", created_by_id=me.id))
    ids = [video.id for video in (edited, failed, first, second, running)]

    listed, _ = counted(db, lambda: {row["id"]: row for row in an.get("/api/videos").json()})
    assert [listed[video_id]["status"] for video_id in ids] == ["done", "failed", "queued", "queued", "writing"]
    assert [listed[video_id]["mp4_outdated"] for video_id in ids] == [True, False, False, False, False]
    assert [listed[video_id]["status_label"] for video_id in ids[2:4]] == ["Chờ thứ 1", "Chờ thứ 2"]
