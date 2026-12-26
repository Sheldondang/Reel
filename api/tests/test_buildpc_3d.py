"""The 3D look of a Build PC episode (docs/decisions/2026-12-25-buildpc-3d-look.md): the same stored episode, drawn by
tools/video-review-3d/build-pc instead of Remotion."""

import json
import subprocess
from pathlib import Path

import pytest
from conftest import needs_ffmpeg
from test_mcp import call, grant, mcp_client, payload  # noqa: F401  (mcp_client is a fixture)
from test_mcp_sansale import made, stored
from test_sansale import BUILD, REVIEW, refused
from test_sansale_render import queue, remotion  # noqa: F401  (remotion is a fixture)
from worker_helpers import committed, job_row  # noqa: F401  (committed is a fixture)

from reels_api import jobs, review_3d, sansale, sansale_buildpc, sansale_render, sansale_voice, worker
from reels_api.models import Video
from reels_render import layout

TOOL = review_3d.tool_dir() / "build-pc"
FAN = {"x": 31, "y": 39.7, "w": 39.4, "h": 62.8, "tilt": 3, "hub_x": 31, "hub_y": 40}
MODEL = "asus-dual-rx9060xt-16g"
LONG = {"star": True, "label": "A", "sub": "", "caption": "một hai", "focus": None, "icon": "none"}
EXTRAS = {"features": [LONG, {**LONG, "star": False}], "fit": {"tags": ["GAME"], "note": "", "caption": "ai hợp"}}


def checked(**over) -> dict:
    return sansale.check_episode({**BUILD, **over}, "sansale-buildpc")


def in_node(code: str, *given: object):
    command = ["node", "-e", f"import('./config.js').then(c => console.log(JSON.stringify({code})))"]
    done = subprocess.run(
        [*command, *(json.dumps(x) for x in given)], cwd=TOOL, capture_output=True, text=True, timeout=30
    )
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


# --- the data ---


def test_the_look_is_only_kept_for_a_build_pc_and_an_episode_without_it_is_stored_as_before():
    assert checked(engine="3d", model=MODEL, fans=[FAN]).items() >= {"engine": "3d", "model": MODEL}.items()
    assert checked(engine="remotion") == checked(engine=None, fans=[], model="") == checked()
    assert "engine" not in sansale.check_episode({**REVIEW, "engine": "3d"}, "sansale-review")


def test_a_fan_that_is_not_on_the_picture_is_refused():
    assert "Vòng quạt" in refused({**BUILD, "fans": [{**FAN, "x": 140}]})
    assert "Vòng quạt" in refused({**BUILD, "fans": [{"x": 1}]})
    assert "tối đa 3 quạt" in refused({**BUILD, "fans": [FAN] * 4})
    assert "Mô hình" in refused({**BUILD, "model": "../parts"})


def test_switching_the_look_asks_for_a_render_and_its_own_fields_count_only_in_it():
    kind = "sansale-buildpc"
    plain, three = sansale.signature(checked(), kind), sansale.signature(checked(engine="3d"), kind)
    assert plain != three
    assert sansale.signature(checked(fans=[FAN], model=MODEL), kind) == plain
    assert (
        len({three, *(sansale.signature(checked(engine="3d", **x), kind) for x in ({"fans": [FAN]}, {"model": MODEL}))})
        == 3
    )


def test_the_fans_go_with_the_picture_they_were_marked_on():
    before = sansale.settle(checked(photo_media=1, fans=[FAN]))
    assert "fans" not in sansale.settle({**before, "photo_media": 2}, before)
    assert sansale.settle({**before, "stamp": "X"}, before)["fans"] == before["fans"]


# --- the page and the api hold the same numbers ---


@pytest.mark.parametrize("over", [{}, EXTRAS, {"tap": 1, "owned": [], "intro": {"on": True, "variant": "long"}}])
def test_the_scenes_last_as_long_as_the_api_says(over):
    episode = checked(**over)
    plan = sansale_voice.timeline(episode)
    want = [item["frames"] for item in plan["intro"]] + [plan["hook"], plan["product"], plan["price"]]
    want += [item["frames"] for item in plan["extras"]] + [plan["outro"]]
    assert in_node("c.scenesOf(JSON.parse(process.argv[1])).map(s => s.frames)", episode) == want


def test_no_text_goes_lower_than_the_captions_floor_of_every_video():
    assert in_node("c.FLOOR") == layout.PROFILES["balanced"].subtitle_bottom


def test_the_board_is_the_configurations_order_with_the_next_part_named():
    board = in_node("c.board(JSON.parse(process.argv[1]))", checked())
    assert [x["state"] for x in board["slots"]].count("now") == 1 and len(board["slots"]) == 8
    owned = sum(item["price"] for item in checked()["owned"])
    assert (board["before"], board["after"]) == (owned, owned + BUILD["dealPrice"])
    for tap in range(1, 8):  # the api names the next part with the label of the configuration
        _, label, _ = sansale_buildpc.PARTS[tap]
        slot = sansale_buildpc.PARTS[tap - 1][0]
        rest = [
            {"slot": p, "name": "x", "price": 1, "saved": 0, "art": "none"}
            for p, _, _ in sansale_buildpc.PARTS[: tap - 1]
        ]
        found = in_node(
            "c.board(JSON.parse(process.argv[1]))", {**checked(), "slot": slot, "owned": rest, "next": label.upper()}
        )
        assert found["slots"][tap]["state"] == "next", label


def test_the_new_price_runs_when_the_voice_says_it():
    scene = {"t": 10, "dur": 5, "caption": "Giá tham khảo 2.900.000đ, deal 2.350.000đ"}
    scene["clip"] = {"from": 303, "times": [[0.1, 0.3], [0.3, 0.5], [0.5, 0.8], [0.8, 1.6], [1.9, 2.1], [2.1, 3]]}
    assert in_node("c.dealAt(JSON.parse(process.argv[1]), 2350000)", scene) == pytest.approx(2.0)
    assert in_node(
        "c.dealAt(JSON.parse(process.argv[1]), 2350000)", {**scene, "caption": "x", "clip": None}
    ) == pytest.approx(1.9)
    # "áp mã còn" has no "deal": the price starts on "còn", not on the number after it
    coupon = {**scene, "caption": "Giá 2.900.000đ, áp mã còn 2.350.000đ"}
    assert in_node("c.dealAt(JSON.parse(process.argv[1]), 2350000)", coupon) == pytest.approx(2.0)


# --- the render ---


def test_the_tool_gets_the_fans_and_the_model_and_remotion_neither():
    def props(**over):
        return sansale_render.props_of(Video(id=7, sansale={"episode": checked(fans=[FAN], model=MODEL, **over)}), None)

    three, plain = props(engine="3d"), props()
    assert three["model"] == MODEL and three["ep"]["fans"][0]["x"] == 31 and "engine" not in three["ep"]
    assert plain.keys() == {"ep"} and not {"fans", "model", "engine"} & plain["ep"].keys()


@needs_ffmpeg
def test_a_3d_episode_is_rendered_by_the_tool_and_remotion_never_runs(committed, storage, remotion, monkeypatch):  # noqa: F811
    video_id, job_id = queue(committed, storage)
    with committed() as db:
        video = db.get(Video, video_id)
        video.sansale = {**video.sansale, "episode": {**video.sansale["episode"], "engine": "3d", "model": MODEL}}
        db.commit()
    ran = []

    def fake_run(argv, cwd, what, limit=0):
        ran.append((argv, cwd, limit))
        out = Path(argv[argv.index("--out") + 1])
        source = [
            "-f",
            "lavfi",
            "-i",
            "testsrc=size=270x480:rate=30:duration=3",
            "-f",
            "lavfi",
            "-i",
            "sine=440:duration=3",
        ]
        subprocess.run(["ffmpeg", "-v", "error", "-y", *source, "-pix_fmt", "yuv420p", str(out)], check=True)

    monkeypatch.setattr(sansale_render, "_run", fake_run)
    jobs.run_job(job_id, committed, storage)
    assert job_row(committed, job_id).status == "done", job_row(committed, job_id).error_detail
    [(argv, cwd, limit)] = ran
    assert argv[:2] == ["node", "build-pc/render.mjs"] and cwd == TOOL.parent and "props" not in remotion
    assert limit == sansale_render.RENDER_3D_SECONDS and "--logo" not in argv  # no channel, so no logo
    with committed() as db:
        video = db.get(Video, video_id)
        assert video.thumbnail_key and video.rendered_signature == sansale.signature(
            video.sansale["episode"], video.kind
        )


def test_a_3d_render_gets_more_time_on_the_worker(committed, storage, monkeypatch):  # noqa: F811
    monkeypatch.delenv("JOB_TIMEOUT_SECONDS", raising=False)
    video_id, job_id = queue(committed, storage)
    assert worker.allowed_seconds(committed, job_id) == worker.DEFAULT_JOB_TIMEOUT
    with committed() as db:
        video = db.get(Video, video_id)
        video.sansale = {**video.sansale, "episode": {**video.sansale["episode"], "engine": "3d"}}
        db.commit()
    assert worker.allowed_seconds(committed, job_id) == sansale_render.JOB_3D_SECONDS > sansale_render.RENDER_3D_SECONDS


def test_the_pc_channels_logo_is_drawn_by_the_tool(tmp_path, monkeypatch):
    ran = []
    monkeypatch.setattr(sansale_render, "_run", lambda argv, *_: (ran.append(argv), (tmp_path / "out.mp4").touch()))
    sansale_render.render_3d({"ep": {}}, tmp_path / "out.mp4", corner_logo=True)
    assert "--logo" in ran[0]


def test_a_model_that_left_the_library_stops_the_render_with_the_way_out(tmp_path):
    with pytest.raises(sansale_render.SansaleRenderError, match="không còn trong kho"):
        sansale_render.render_3d({"ep": {}, "model": "da-xoa"}, tmp_path / "out.mp4")


# --- the page's route and the tool ---


def test_the_assistant_switches_the_look_and_only_known_models_are_taken(mcp_client, db):  # noqa: F811
    _, _, tokens, _ = grant(mcp_client, db)
    token, video_id = tokens["access_token"], made(mcp_client, db)
    assert MODEL in [item["id"] for item in mcp_client.get("/api/sansale/models").json()]
    done = payload(call(mcp_client, token, "update_sansale_features", video_id=video_id, look="3d", model=MODEL))
    assert (done["look"], done["model"], stored(db, video_id)["engine"]) == ("3d", MODEL, "3d")
    wrong = call(mcp_client, token, "update_sansale_features", video_id=video_id, model="card-la")
    assert wrong["isError"] and "kho linh kiện" in str(wrong)
    back = payload(call(mcp_client, token, "update_sansale_features", video_id=video_id, look="classic", model=""))
    assert (back["look"], back["model"]) == ("classic", None) and "engine" not in stored(db, video_id)
    review = made(mcp_client, db, "sansale-review", REVIEW)
    assert call(mcp_client, token, "update_sansale_features", video_id=review, look="3d")["isError"]
