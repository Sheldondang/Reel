"""The series catalog through MCP (docs/decisions/2026-12-14-series-catalog.md): the list, the data check, the look and
title marker, the episode number and the warnings."""

from datetime import UTC, datetime

from conftest import first_topic
from sqlalchemy import select
from test_mcp import call, grant, mcp_client, payload  # noqa: F401  (mcp_client is a fixture)

from reels_api import series
from reels_api.models import Publication, Scene, Video

QUESTION = {
    "question": "i5 12400F có gánh nổi RTX 5070 không?",
    "parts": [{"role": "cpu", "name": "Intel Core i5-12400F"}, {"role": "gpu", "name": "RTX 5070"}],
    "verdicts": [{"case": "1080P", "result": "CPU KÉO CHÂN"}],
}
SCENES = [
    {"text": "I5 12400F\nGÁNH 5070?", "read": "Cặp này có ổn không."},
    {"text": "1080P\nKÉO CHÂN", "read": "Ở một nghìn tám mươi p thì cpu kéo chân."},
    {"text": "ANH EM MUỐN GÌ?", "read": "Anh em muốn mình giải đáp gì ở tập tiếp theo? Bình luận nhé."},
]


def make(db, client, token, **extra):
    args = {
        "code": "giai_dap",
        "series_data": QUESTION,
        "title_scene": {"text": "I5 12400F / GÁNH NỔI 5070?", "read": "Cặp này gánh nổi không."},
        "scenes": SCENES,
        "knowledge_topic_id": first_topic(db).id,
    }
    return call(client, token, "create_video_from_series", **(args | extra))


def test_the_list_has_the_eight_phase_one_series_and_the_locked_ones(mcp_client, db):
    _, _, tokens, _ = grant(mcp_client, db)
    listed = payload(call(mcp_client, tokens["access_token"], "list_series"))["series"]
    makeable = {item["code"] for item in listed if item["makeable"]}
    assert makeable == set(series.CATALOG) and len(makeable) == 8
    assert {item["code"] for item in listed if not item["makeable"]} == set(series.LOCKED)
    got = payload(call(mcp_client, tokens["access_token"], "get_series", code="giai_dap"))
    assert got["preset"]["options"]["text_font"] == "bungee"
    assert "question" in got["data_schema"]["properties"] and got["next_episode"] == 1


def test_a_video_gets_the_look_the_marker_and_the_episode_number(mcp_client, db, storage):
    _, _, tokens, _ = grant(mcp_client, db)
    made = make(db, mcp_client, tokens["access_token"])
    assert not made.get("isError"), made
    reply = payload(made)
    video = db.get(Video, reply["video_id"])
    assert (video.series_code, video.episode_no, video.series_data["question"]) == (
        "giai_dap",
        1,
        QUESTION["question"],
    )
    title = db.scalar(select(Scene).where(Scene.video_id == video.id, Scene.is_title.is_(True)))
    assert title.text.split("\n")[0] == "GIẢI ĐÁP #01"
    assert video.options["text_font"] == "bungee" and video.options["title_layout"] == "three_tier"
    assert video.pinned_survey and video.music_volume == 15
    assert video.hashtags == ["#buildpc", "#hoidappc", "#pcgaming"]
    assert reply["series_warnings"] == [] or all(w["level"] == "warning" for w in reply["series_warnings"])


def test_wrong_data_names_the_field_and_makes_nothing(mcp_client, db):
    _, _, tokens, _ = grant(mcp_client, db)
    made = make(db, mcp_client, tokens["access_token"], series_data={"questin": "x", "verdicts": [{"case": "1"}]})
    assert made["isError"]
    text = made["content"][0]["text"]
    assert "question" in text and "verdicts.0.result" in text
    assert db.scalar(select(Video)) is None


def test_the_next_episode_follows_the_posted_ones_not_the_drafts(mcp_client, db):
    user, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    first = payload(make(db, mcp_client, token))
    second = payload(make(db, mcp_client, token))
    assert (first["episode_no"], second["episode_no"]) == (1, 1)  # nothing posted yet: a draft uses no number
    db.add(
        Publication(
            video_id=first["video_id"],
            platform="facebook",
            status="published",
            remote_id="r1",
            created_by_id=user.id,
            published_at=datetime.now(UTC),
        )
    )
    db.commit()
    third = payload(make(db, mcp_client, token))
    assert third["episode_no"] == 2


def test_a_budget_over_five_percent_warns_and_set_series_data_checks_again(mcp_client, db):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    data = {
        "budget": 15_000_000,
        "parts": [
            {"role": "cpu", "name": "i5", "price_deal": 6_000_000},
            {"role": "gpu", "name": "5070", "price_deal": 12_000_000},
        ],
    }
    made = payload(make(db, mcp_client, token, code="cau_hinh_ngan_sach", series_data=data))
    assert "total_within_budget" in {w["code"] for w in made["series_warnings"]}
    fixed = payload(
        call(
            mcp_client,
            token,
            "set_series_data",
            video_id=made["video_id"],
            series_data={"parts": [{"role": "cpu", "name": "i5", "price_deal": 6_000_000}]},
        )
    )
    assert "total_within_budget" not in {w["code"] for w in fixed["series_warnings"]}
    bad = call(mcp_client, token, "set_series_data", video_id=made["video_id"], series_data={"budget": "nhiều"})
    assert bad["isError"]


def test_the_own_checks_of_a_series():
    now = datetime(2026, 12, 14, tzinfo=UTC)
    own = series._OWN
    assert own["no_bottleneck_percent"]({}, "", "Nghẽn cổ chai 20%", "", 0, now)
    assert not own["no_bottleneck_percent"]({}, "", "Hợp với 1440p", "", 0, now)
    assert own["title_has_model"]({}, "GIẢI ĐÁP / CÂU HỎI", "", "", 0, now)
    assert not own["title_has_model"]({}, "I5 12400F", "", "", 0, now)
    steps = {"steps": [{"title": "Tháo ốc", "risk": "power"}], "safety_note": ""}
    assert own["safety_note"](steps, "", "", "", 0, now)
    assert not own["safety_note"]({**steps, "safety_note": "Rút điện trước khi mở máy"}, "", "", "", 0, now)
    assert own["requirements_have_official_source"](
        {"source": "abc", "checked_at": "2026-12-01T00:00:00Z"}, "", "", "", 0, now
    )
