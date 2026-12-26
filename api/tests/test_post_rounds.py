""" "Đăng lên N nền tảng" goes on by itself: the worker sends each platform once the one before has ended, with no page open
to do it."""

from types import SimpleNamespace

import pytest
from conftest import login, make_user
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker
from test_publish import fanpage_id
from test_tiktok_publish import connected_account, tiktok_video

from reels_api import routes_post_rounds
from reels_api.models import Job, Publication, Video
from reels_api.videos import render_signature, split_scenes


@pytest.fixture
def me(db):
    return make_user(db)


@pytest.fixture
def an(client, me):
    login(client)
    return client


@pytest.fixture
def worker(db):
    """The worker's round after a job ended as told, on the test's own transaction."""
    factory = sessionmaker(db.connection(), join_transaction_mode="create_savepoint", expire_on_commit=False)

    def ends(status="done", error=None):
        job = db.scalar(select(Job).where(Job.status == "queued"))
        job.status, job.error = status, error
        db.commit()
        routes_post_rounds.send_due(factory)
        db.expire_all()

    return SimpleNamespace(ends=ends, send_due=lambda: (routes_post_rounds.send_due(factory), db.expire_all()))


@pytest.fixture
def ready(db, storage, me):
    """A video that may be posted, the member's Page and TikTok account."""
    video = tiktok_video(db, storage, me, platform="facebook")
    title, scenes = split_scenes(db, video)
    video.rendered_signature = video.approved_signature = render_signature(video, title, scenes)
    db.commit()
    return SimpleNamespace(video=video.id, page=fanpage_id(db, me), account=connected_account(db, me).id)


def facebook(ready, **body):
    return {"platform": "facebook", "body": {"fanpage_id": ready.page, **body}}


def tiktok(ready):
    return {"platform": "tiktok", "body": {"account_id": ready.account, "mode": "draft", "privacy_level": None}}


def start(an, ready, *steps):
    return an.post(f"/api/videos/{ready.video}/post-round", json={"steps": list(steps)})


def jobs(db):
    return [(job.kind, job.status) for job in db.scalars(select(Job).order_by(Job.id))]


def round_of(an, ready):
    return an.get(f"/api/videos/{ready.video}").json()["post_round"]


def brief(outcomes):
    return [(one["platform"], one["ok"], one["error"]) for one in outcomes]


def test_tiktok_goes_once_facebook_is_done_with_no_page_open(an, db, ready, worker):
    answer = start(an, ready, facebook(ready), tiktok(ready))
    assert answer.status_code == 201, answer.text
    assert answer.json()["video"]["post_round"]["pending"] == ["facebook", "tiktok"]
    worker.send_due()  # Facebook still on its way: nothing more goes
    assert jobs(db) == [("publish", "queued")]

    worker.ends()
    assert jobs(db) == [("publish", "done"), ("tiktok_publish", "queued")]
    state = round_of(an, ready)
    assert (state["pending"], brief(state["outcomes"])) == (["tiktok"], [("facebook", True, None)])

    worker.ends()
    worker.send_due()
    assert len(jobs(db)) == 2
    state = round_of(an, ready)
    assert state["id"] == answer.json()["round_id"]
    assert (state["pending"], brief(state["outcomes"])) == ([], [("facebook", True, None), ("tiktok", True, None)])
    assert db.scalar(select(Publication.publish_mode).where(Publication.platform == "tiktok")) == "draft"


@pytest.mark.parametrize("status", ["failed", "cancelled"])
def test_a_platform_that_fails_does_not_hold_back_the_next(an, db, ready, worker, status):
    start(an, ready, facebook(ready), tiktok(ready))
    worker.ends(status, "Facebook từ chối")
    assert jobs(db) == [("publish", status), ("tiktok_publish", "queued")]
    (outcome,) = round_of(an, ready)["outcomes"]
    assert (outcome["ok"], outcome["error"], outcome["retry_job_id"] is not None) == (
        False,
        "Facebook từ chối",
        status == "failed",
    )


def test_a_refused_platform_is_told_and_the_others_still_go(an, db, ready, worker):
    refused = {**facebook(ready), "body": {"fanpage_id": 999999}}
    answer = start(an, ready, refused, tiktok(ready)).json()
    assert jobs(db) == [("tiktok_publish", "queued")]
    assert brief(answer["video"]["post_round"]["outcomes"]) == [("facebook", False, "Hãy chọn một Fanpage đang dùng")]

    worker.ends()
    # Refused by the worker's round too: said on the round, and it is not tried again.
    lost = {**tiktok(ready), "body": {"account_id": 999999}}
    start(an, ready, facebook(ready), lost)
    worker.ends()
    worker.send_due()
    state = round_of(an, ready)
    assert state["pending"] == []
    assert brief(state["outcomes"]) == [
        ("facebook", True, None),
        ("tiktok", False, "Hãy chọn một tài khoản TikTok của bạn"),
    ]


def test_a_round_nothing_of_which_goes_says_why(an, db, ready):
    answer = start(an, ready, {**facebook(ready), "body": {"fanpage_id": 999999}}).json()
    assert brief(answer["outcomes"]) == [("facebook", False, "Hãy chọn một Fanpage đang dùng")]
    assert (answer["video"]["post_round"], jobs(db)) == (None, [])


def test_another_job_of_the_video_goes_first(an, db, me, ready, worker):
    start(an, ready, facebook(ready), tiktok(ready))
    first = db.scalar(select(Job))
    first.status = "done"
    other = Job(video_id=ready.video, kind="check", status="running", created_by_id=me.id)
    db.add(other)
    db.commit()
    worker.send_due()
    assert jobs(db) == [("publish", "done"), ("check", "running")]
    other.status = "done"
    db.commit()
    worker.send_due()
    assert jobs(db)[-1] == ("tiktok_publish", "queued")


def test_an_unapproved_video_and_a_platform_twice_are_refused(an, db, ready):
    twice = start(an, ready, tiktok(ready), tiktok(ready))
    assert (twice.status_code, twice.json()["message"]) == (422, "Mỗi nền tảng chỉ chọn một lần")
    db.get(Video, ready.video).review_status = "pending_review"
    db.commit()
    assert [one["ok"] for one in start(an, ready, tiktok(ready)).json()["outcomes"]] == [False]
    assert jobs(db) == []
