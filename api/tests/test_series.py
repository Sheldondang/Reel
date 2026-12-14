"""The series catalog through MCP (docs/decisions/2026-12-14-series-catalog.md): the list, the data check, the look and
title marker, the episode number and the warnings."""

from datetime import UTC, datetime

import pytest
from conftest import first_topic, login, make_user, make_video
from sqlalchemy import select
from test_mcp import call, grant, mcp_client, payload  # noqa: F401  (mcp_client is a fixture)
from worker_helpers import add_user, committed  # noqa: F401  (committed is a fixture)

from reels_api import series, series_questions
from reels_api.models import AffiliateProduct, PageComment, Publication, Scene, SceneLayer, SceneSound, Video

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
    assert makeable == set(series.CATALOG) and len(makeable) == 13
    assert {item["code"] for item in listed if not item["makeable"]} == {"review", "buildpc_sansale", "so_sanh"}
    assert payload(call(mcp_client, tokens["access_token"], "list_series"))["week"]["1"] == ["giai_dap"]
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


def second_scene(db, video_id) -> Scene:
    db.expire_all()
    return db.scalars(
        select(Scene).where(Scene.video_id == video_id, Scene.is_title.is_(False)).order_by(Scene.position)
    ).first()


def a_product(db, user, price=250_000) -> AffiliateProduct:
    row = AffiliateProduct(
        knowledge_topic_id=first_topic(db).id,
        name="Tản nhiệt khí 4 ống đồng",
        commission_rate=8,
        status="approved",
        created_by_id=user.id,
        shop_name="Shop",
        shop_type="mall",
        rating=4.9,
        sold=10,
        price=price,
    )
    db.add(row)
    db.commit()
    return row


DEAL = {
    "week_of": "2026-12-14",
    "valid_until": "2026-12-20",
    "items": [{"product_ref": 1, "price_deal": 250000, "price_ref": 400000}],
}


def test_a_price_card_has_the_card_the_coin_sound_and_the_badge(mcp_client, db, storage):
    user, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    product = a_product(db, user)
    made = payload(make(db, mcp_client, token, code="deal_tuan", series_data=DEAL))
    scene = second_scene(db, made["video_id"])
    done = call(
        mcp_client,
        token,
        "set_scene_product",
        scene_id=scene.id,
        product_ref=product.id,
        price_ref=400000,
        badge="sale",
    )
    assert not done.get("isError"), done
    db.expire_all()
    scene = db.get(Scene, scene.id)
    layers = db.scalars(select(SceneLayer).where(SceneLayer.scene_id == scene.id)).all()
    assert {layer.style for layer in layers} >= {"card"} and "sale" in {layer.sticker for layer in layers}
    assert "coin" in [sound.sound for sound in db.scalars(select(SceneSound).where(SceneSound.scene_id == scene.id))]
    assert scene.series_card["price_deal"] == 250000 and scene.series_card["badge"] == "sale"
    # Set again with the price hidden: the first layers and sound go, "???" then the price and the ding come.
    call(mcp_client, token, "set_scene_product", scene_id=scene.id, product_ref=product.id, reveal=True)
    db.expire_all()
    texts = [layer.text for layer in db.scalars(select(SceneLayer).where(SceneLayer.scene_id == scene.id))]
    assert {"250.000đ", "???"} <= set(texts)
    assert "sale" not in {
        layer.sticker for layer in db.scalars(select(SceneLayer).where(SceneLayer.scene_id == scene.id))
    }
    sounds = [sound.sound for sound in db.scalars(select(SceneSound).where(SceneSound.scene_id == scene.id))]
    assert "ding" in sounds and "coin" not in sounds


def test_a_verdict_stamps_and_clears(mcp_client, db, storage):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    made = payload(make(db, mcp_client, token))
    scene = second_scene(db, made["video_id"])
    call(mcp_client, token, "set_scene_verdict", scene_id=scene.id, verdict="fail")
    db.expire_all()

    def stickers():
        return {layer.sticker for layer in db.scalars(select(SceneLayer).where(SceneLayer.scene_id == scene.id))}

    def sounds():
        return {s.sound for s in db.scalars(select(SceneSound).where(SceneSound.scene_id == scene.id))}

    assert "cross" in stickers() and "wrong" in sounds()
    call(mcp_client, token, "set_scene_verdict", scene_id=scene.id, verdict=None)
    db.expire_all()
    assert "cross" not in stickers() and "wrong" not in sounds()


def test_each_tier_scene_adds_one_item_and_keeps_the_older(mcp_client, db, storage):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    data = {
        "category": "VGA",
        "items": [{"name": f"Card {n}", "tier": "S" if n % 2 else "A", "reason": "r"} for n in range(5)],
    }
    made = payload(make(db, mcp_client, token, code="tier_list", series_data=data))
    db.expire_all()
    rows = list(
        db.scalars(
            select(Scene).where(Scene.video_id == made["video_id"], Scene.is_title.is_(False)).order_by(Scene.position)
        )
    )
    keys = []
    for index, row in enumerate(rows):
        done = call(
            mcp_client,
            token,
            "set_tier_item",
            scene_id=row.id,
            tier_item={"name": f"Card {index}", "tier": "S" if index % 2 else "A"},
        )
        assert not done.get("isError"), done
        card = db.scalar(select(SceneLayer).where(SceneLayer.scene_id == row.id, SceneLayer.style == "card"))
        keys.append(card.image_key)
    assert len(set(keys)) == len(rows)  # each scene has a board of its own
    bad = call(mcp_client, token, "set_tier_item", scene_id=rows[0].id, tier_item={"name": "x", "tier": "Z"})
    assert bad["isError"]


def test_the_own_checks_of_the_later_series():
    now = datetime(2026, 12, 14, tzinfo=UTC)
    own = series._OWN
    cheap = {"checks": [{"label": "a", "verdict": "pass"}], "final": "BỎ QUA", "affiliate_product_id": 3}
    assert own["has_fail_or_reason"](cheap, "", "", "", 0, now) and own["skip_not_main"](cheap, "", "", "", 0, now)
    assert not own["has_fail_or_reason"]({**cheap, "no_fail_reason": "Món đơn giản"}, "", "", "", 0, now)
    assert own["deal_not_expired"]({"valid_until": "2026-12-01"}, "", "", "", 0, now)
    assert not own["deal_not_expired"]({"valid_until": "2026-12-20"}, "", "", "", 0, now)
    same = {"items": [{"name": str(n), "tier": "S", "reason": "r"} for n in range(5)]}
    assert [w["code"] for w in own["tier_items_ok"](same, "", "", "", 0, now)] == ["tier_items_ok"]
    assert series.estimated_seconds([]) == 0


def test_questions_are_gathered_counted_once_and_promoted(mcp_client, db, storage):
    user, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    made = payload(make(db, mcp_client, token))
    post = Publication(
        video_id=made["video_id"],
        platform="facebook",
        status="published",
        remote_id="r1",
        created_by_id=user.id,
        published_at=datetime.now(UTC),
    )
    db.add(post)
    db.flush()
    when = datetime.now(UTC)
    for n, text in enumerate(
        [
            "12400F gánh 5070 được không?",
            "Cho hỏi 12400F gánh 5070 ổn không ạ",
            "12400f có gánh 5070 ko?",
            "Hay quá",
            "Mua ở đâu",
        ]
    ):
        db.add(
            PageComment(
                publication_id=post.id, remote_id=f"c{n}", author_name=f"Khách {n}", message=text, created_at=when
            )
        )
    db.commit()
    found = payload(call(mcp_client, token, "harvest_series_questions", code="giai_dap"))["questions"]
    assert [(q["asker_count"], len(q["comment_ids"])) for q in found] == [(3, 3)]
    again = payload(call(mcp_client, token, "harvest_series_questions", code="giai_dap"))["questions"]
    assert [q["asker_count"] for q in again] == [3] and len(again) == 1
    idea = payload(
        call(
            mcp_client,
            token,
            "promote_series_question",
            question_id=found[0]["id"],
            knowledge_topic_id=first_topic(db).id,
            day=3,
        )
    )["idea"]
    assert idea["series_code"] == "giai_dap" and idea["source_comment_id"] == found[0]["comment_ids"][0]
    assert payload(call(mcp_client, token, "list_series_questions", code="giai_dap"))["questions"] == []
    assert call(mcp_client, token, "promote_series_question", question_id=found[0]["id"], knowledge_topic_id=1)[
        "isError"
    ]
    assert call(mcp_client, token, "harvest_series_questions", code="meo_30s")["isError"]


def test_what_counts_as_a_question():
    assert series_questions.is_question("Cho hỏi i5 12400F ghép gì?")
    assert series_questions.is_question("Làm tập về card 5070 đi shop")
    assert not series_questions.is_question("Hay quá")
    assert not series_questions.is_question("Xem thêm ở https://spam.example/abc nhé?")
    assert series_questions.key_of("12400F gánh 5070?") == series_questions.key_of("12400f có gánh 5070 ko")


def test_the_old_kinds_are_read_as_series_codes(mcp_client, db):
    from reels_api.series_kinds import code_of

    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    made = payload(make(db, mcp_client, token))
    video = db.get(Video, made["video_id"])
    assert code_of(video) == "giai_dap"
    video.series_code = None
    assert code_of(video) is None
    video.content_type = "Ưu và nhược"
    assert code_of(video) == "review"
    video.content_type = ""
    video.buildpc = {"x": 1}
    assert code_of(video) == "buildpc_sansale"
    listed = payload(call(mcp_client, token, "list_series"))["series"]
    assert {"review", "buildpc_sansale", "so_sanh"} <= {item["code"] for item in listed if item.get("external")}
    video.series_code = "giai_dap"
    video.buildpc = None
    db.commit()
    mine = payload(call(mcp_client, token, "list_videos", series_code="giai_dap"))["videos"]
    assert [row["id"] for row in mine] == [video.id]
    assert not payload(call(mcp_client, token, "list_videos", series_code="deal_tuan"))["videos"]


def test_the_caption_is_filled_from_the_template_and_empty_lines_are_left_out(mcp_client, db):
    _, _, tokens, _ = grant(mcp_client, db)
    made = payload(make(db, mcp_client, tokens["access_token"]))
    video = db.get(Video, made["video_id"])
    assert video.caption.startswith("🔥 GIẢI ĐÁP BUILD PC #01 | i5 12400F có gánh nổi RTX 5070 không?")
    assert "1080P: CPU KÉO CHÂN" in video.caption and "{" not in video.caption
    row = series.row_of(db, "meo_30s")
    spec = series.definition(row)
    caption = series.render_caption("meo_30s", spec, {"tip": "", "steps": []}, 3)
    assert caption.splitlines() == ["Lưu lại để dùng khi cần, anh em muốn mẹo gì tiếp theo?"]


def test_the_week_takes_turns_and_skips_a_series_that_is_off(mcp_client, db):
    from datetime import date

    from reels_api.models import TopicPlanItem

    user, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    monday, thursday = date(2026, 12, 14), date(2026, 12, 17)
    assert series.series_for_date(db, monday) == "giai_dap"
    first = series.series_for_date(db, thursday)
    other = series.series_for_date(db, date(2026, 12, 24))
    assert {first, other} == {"hang_re", "setup_goc_may"}
    series.row_of(db, "hang_re").active = False
    db.flush()
    assert series.series_for_date(db, thursday) == "setup_goc_may" == series.series_for_date(db, date(2026, 12, 24))
    group = first_topic(db)
    db.add_all(
        [
            TopicPlanItem(knowledge_topic_id=group.id, day=1, position=1, topic="a"),
            TopicPlanItem(knowledge_topic_id=group.id, day=4, position=1, topic="b"),
            TopicPlanItem(knowledge_topic_id=group.id, day=None, position=1, topic="c"),
        ]
    )
    db.commit()
    done = payload(call(mcp_client, token, "assign_plan_series", knowledge_topic_id=group.id, start_date="2026-12-14"))[
        "assigned"
    ]
    assert [(row["day"], row["series_code"]) for row in sorted(done, key=lambda row: row["day"])] == [
        (1, "giai_dap"),
        (4, "setup_goc_may"),
    ]
    assert call(mcp_client, token, "assign_plan_series", knowledge_topic_id=group.id, start_date="hôm nay")["isError"]


def test_deal_suggestions_rank_by_discount_then_commission(mcp_client, db):
    user, _, tokens, _ = grant(mcp_client, db)
    cheap, plain = a_product(db, user, 600_000), a_product(db, user, 900_000)
    cheap.reference_price, plain.reference_price = 1_000_000, 1_000_000
    db.commit()
    items = payload(call(mcp_client, tokens["access_token"], "suggest_deal_items"))["items"]
    assert [(row["id"], row["discount_percent"]) for row in items[:2]] == [(cheap.id, 40), (plain.id, 10)]


def test_a_reply_is_suggested_for_the_comment_that_asked(mcp_client, db):
    user, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    asked = PageComment(
        publication_id=None,
        remote_id="q1",
        author_name="Khách",
        message="Gánh nổi không?",
        created_at=datetime.now(UTC),
    )
    old = payload(make(db, mcp_client, token))
    post = Publication(
        video_id=old["video_id"], platform="facebook", status="published", remote_id="123", created_by_id=user.id,
        published_at=datetime.now(UTC), post_url="https://facebook.com/reel/123",
    )  # fmt: skip
    db.add(post)
    db.flush()
    asked.publication_id = post.id
    db.add(asked)
    db.commit()
    assert call(mcp_client, token, "suggest_series_reply", video_id=old["video_id"])["isError"]  # no source comment yet
    call(mcp_client, token, "set_series_data", video_id=old["video_id"], series_data={"source_comment_id": asked.id})
    reply = payload(call(mcp_client, token, "suggest_series_reply", video_id=old["video_id"]))
    assert reply["reply"] == "Tập này giải đáp câu của bạn nè: https://facebook.com/reel/123"


def test_a_price_said_before_the_reveal_is_warned():
    now = datetime(2026, 12, 14, tzinfo=UTC)
    scene = Scene(voice_text="Món này giá 1 triệu 290 nghìn", series_card={"reveal": True, "price_deal": 1290000})
    safe = Scene(voice_text="Đoán xem bao nhiêu", series_card={"reveal": True, "price_deal": 1290000})
    spoken = Scene(voice_text="Giá 1.290.000 đồng", series_card={"reveal": True, "price_deal": 1290000})
    check = series._OWN["guess_cards_hidden"]
    assert not check({"mode": "guess_price"}, "", "", "", 0, now, [scene, safe])
    assert [w["code"] for w in check({"mode": "guess_price"}, "", "", "", 0, now, [spoken])] == ["guess_price_spoken"]


@pytest.fixture
def member(client, db):
    make_user(db)
    login(client)
    return client


def test_the_series_screen_lists_edits_and_gathers(member, db):
    client = member
    listed = client.get("/api/series").json()
    assert len(listed["series"]) == 16 and listed["week"]["1"] == ["giai_dap"] and listed["topics"]
    giai_dap = next(row for row in listed["series"] if row["code"] == "giai_dap")
    assert giai_dap["survey_default"] and giai_dap["next_episode"] == 1
    edited = client.patch(
        "/api/series/giai_dap", json={"survey_default": "Hỏi gì tiếp?", "hashtags": ["#a", "#b"], "active": False}
    )
    assert edited.status_code == 200 and edited.json()["active"] is False
    after = next(row for row in client.get("/api/series").json()["series"] if row["code"] == "giai_dap")
    assert after["survey_default"] == "Hỏi gì tiếp?" and after["hashtags"] == ["#a", "#b"]
    assert client.patch("/api/series/giai_dap", json={"hashtags": ["thiếu thăng"]}).status_code == 400
    assert client.patch("/api/series/giai_dap", json={"weekdays": [9]}).status_code == 400
    assert client.patch("/api/series/khong_co", json={"active": True}).status_code == 400
    assert client.get("/api/series/giai_dap/questions").json() == {"questions": []}
    assert client.post("/api/series/giai_dap/questions/harvest").json() == {"questions": []}
    assert client.post("/api/series/meo_30s/questions/harvest").status_code == 400


def test_the_daily_harvest_runs_once_a_day(mcp_client, db, monkeypatch):
    from datetime import timedelta

    grant(mcp_client, db)
    row = series.row_of(db, "giai_dap")
    db.commit()
    calls = []
    monkeypatch.setattr(series_questions, "gather", lambda session, code, now=None: calls.append(code))

    def factory():
        return _Same(db)

    series_questions.run_due(factory)
    series_questions.run_due(factory)
    assert calls.count("giai_dap") == 1 and "meo_30s" not in calls
    row.overrides = {**row.overrides, "harvested_at": (datetime.now(UTC) - timedelta(hours=25)).isoformat()}
    series_questions.run_due(factory)
    assert calls.count("giai_dap") == 2


class _Same:
    """A session factory's context that hands back the test's own session and never closes it."""

    def __init__(self, db):
        self.db = db

    def __enter__(self):
        return self.db

    def __exit__(self, *exc):
        return False


def test_tiktok_caption_drops_lines_naming_facebook():
    from reels_api import hashtags

    caption = "Build 15 triệu chơi mượt\nTheo dõi fanpage để xem tập mới\nBình luận trên Facebook nhé"
    out = hashtags.tiktok_caption(caption, None)
    assert "Build 15 triệu" in out
    assert "fanpage" not in out.lower() and "facebook" not in out.lower()


def test_tier_boards_stand_up_scene_by_scene():
    from types import SimpleNamespace as S

    from reels_api import series_look

    scenes = [
        S(id=1, series_card=None),
        S(id=2, series_card={"tier_item": {"name": "A", "tier": "S"}}),
        S(id=3, series_card={"tier_item": {"name": "B", "tier": "C"}}),
        S(id=4, series_card={"tier_item": {"name": "A", "tier": "B"}}),
        S(id=5, series_card={"board": True}),
    ]
    boards = series_look.tier_boards(scenes)
    assert 1 not in boards
    assert [i["name"] for i in boards[3]] == ["A", "B"]
    assert {i["name"]: i["tier"] for i in boards[5]} == {"A": "B", "B": "C"}


def test_backdrop_without_a_cutout_fills_the_frame(tmp_path):
    from types import SimpleNamespace as S

    from reels_api import visual
    from reels_api.storage import DirectoryStorage

    storage = DirectoryStorage(tmp_path)
    assert visual.backdrop(S(image_key=None), storage).size == (1080, 1920)


def test_parts_and_qa_templates_validate_and_build_markup():
    import pytest

    from reels_api import series_look, visual, visual_templates
    from reels_api.errors import ApiError

    rows, title, total, budget = visual._parts(
        {"items": [{"role": "CPU", "name": "R5 5600", "price": 2390000}], "total": 2390000}
    )
    html = visual_templates.parts_table_html(title, rows, total, budget, 6.0)
    assert "R5 5600" in html and "2.390.000" in html
    with pytest.raises(ApiError):
        visual._parts({"items": []})
    with pytest.raises(ApiError):
        visual._qa({"question": "", "answers": ["a"]})
    question, lines, kicker = visual._qa({"question": "Card nào?", "answers": ["A", "B"]})
    assert "Card nào?" in visual_templates.qa_reveal_html(question, lines, kicker, 5.0)

    from types import SimpleNamespace as S

    video = S(
        series_data={
            "question": "Q?",
            "verdicts": [{"case": "1080p", "result": "ổn"}],
            "suggest": {"text": "Chọn X"},
            "parts": [{"role": "GPU", "name": "RTX 4060", "price_deal": 7000000}],
            "total": 7000000,
            "budget": 8000000,
        }
    )
    assert series_look.qa_of(video) == ("Q?", ["1080p: ổn", "Chọn X"])
    assert series_look.parts_of(video) == ([{"role": "GPU", "name": "RTX 4060", "price": 7000000}], 7000000, 8000000)


def test_every_remaining_series_asks_for_its_template():
    from types import SimpleNamespace as S

    import pytest

    from reels_api import series_look, visual
    from reels_api.errors import ApiError

    scenes = [S(id=1), S(id=2), S(id=3)]

    def ask(code, data):
        return series_look.single_of(S(series_code=code, series_data=data), scenes)

    steps = ask("sua_loi_pc", {"symptom": "Không lên hình", "steps": [{"title": "Rút điện", "risk": "power"}]})
    assert steps[1][0] == "steps_flow" and visual._steps(steps[1][1])[0][0]["risk"] == "power"
    assert ask("meo_30s", {"tip": "Dọn bụi", "steps": ["Tắt máy", "Thổi bụi"]})[1][0] == "steps_flow"
    legend = ask("huyen_thoai", {"product": "GTX 1080 Ti", "launch_year": 2017, "launch_price": "16tr", "why": ["a"]})
    assert visual._legend(legend[1][1])[1] == 2017
    game = ask("cau_hinh_game_moi", {"game": "G", "min": {"cpu": "i5"}, "recommended": {"cpu": "i7"}})
    assert game[1][0] == "spec_versus" and visual._specs(game[1][1])[0] == "G"
    guesses = ask("doan_gia", {"items": [{"name": "A", "price_deal": 100000}, {"name": "B", "price_deal": 200000}]})
    assert [guesses[i][0] for i in sorted(guesses)] == ["price_guess", "price_guess"] and 1 not in guesses
    checks = [{"label": "a", "verdict": "pass"}, {"label": "b", "verdict": "fail"}]
    assert ask("hang_re", {"checks": checks, "final": "TẠM ĐƯỢC"})[3][0] == "checklist_stamp"
    assert ask("doan_gia", {"mode": "which_pricier", "items": [{"name": "A", "price_deal": 1}]}) == {}
    with pytest.raises(ApiError):
        visual._guess({"name": "x", "price": 0})


def test_every_template_with_parameters_is_an_allowed_template_and_the_tool_offers_it():
    import inspect

    from reels_api import mcp_server, visual, visual_templates

    assert set(visual.PARAMS) == set(visual_templates.TEMPLATES)
    source = inspect.getsource(mcp_server)
    for name in visual_templates.TEMPLATES:
        assert f'"{name}"' in source, name


def test_the_series_form_makes_a_video_from_data_and_a_script(member, db):
    client = member
    topic = first_topic(db).id
    got = client.get("/api/series/giai_dap").json()
    assert "question" in got["data_schema"]["properties"] and got["topics"]
    assert client.get("/api/series/review").status_code == 404
    script = (
        "I5 12400F / GÁNH NỔI 5070?\nĐọc: Cặp này gánh nổi không.\n\n"
        "1080P\nKÉO CHÂN\nĐọc: Ở một nghìn tám mươi p thì cpu kéo chân.\n\n"
        "ANH EM MUỐN GÌ?\nĐọc: Anh em muốn mình giải đáp gì ở tập tiếp theo? Bình luận nhé."
    )
    done = client.post(
        "/api/series/giai_dap/videos", json={"knowledge_topic_id": topic, "series_data": QUESTION, "script": script}
    )
    assert done.status_code == 201, done.text
    made = done.json()
    assert made["episode_no"] == 1 and made["series_code"] == "giai_dap"
    wrong = client.post(
        "/api/series/giai_dap/videos", json={"knowledge_topic_id": topic, "series_data": {"x": 1}, "script": script}
    )
    assert wrong.status_code in (400, 422)
    assert client.post("/api/series/giai_dap/videos", json={"series_data": QUESTION, "script": " "}).status_code == 422


def test_the_compare_form_writes_its_scenes_from_the_data(member, db):
    from test_compare import data

    client = member
    body = {
        "knowledge_topic_id": first_topic(db).id,
        "compare": data(winners=("a", "b", "tie")),
        "keywords_a": ["b760m"],
        "keywords_b": ["b650m"],
    }
    done = client.post("/api/compare-videos/simple", json=body)
    assert done.status_code == 201, done.text
    video = db.get(Video, done.json()["id"])
    layouts = [s.layout for s in db.scalars(select(Scene).where(Scene.video_id == video.id).order_by(Scene.position))]
    assert layouts.count("vs_split") == 3 and "vs_verdict" in layouts and video.compare["criteria"]


def test_look_route_marks_the_video_for_the_moving_look(member, db):
    from test_compare import data

    body = {
        "knowledge_topic_id": first_topic(db).id,
        "compare": data(winners=("a", "b")),
        "keywords_a": ["b760m"],
        "keywords_b": ["b650m"],
    }
    made = member.post("/api/compare-videos/simple", json=body).json()
    done = member.post(f"/api/series/videos/{made['id']}/look")
    assert done.status_code == 200, done.text
    assert done.json()["templates_total"] >= 1
    assert (db.get(Video, made["id"]).options or {}).get("look") is True or done.json()["queued"] is None


def test_series_clip_props_and_request(committed, storage):  # noqa: F811  (committed is a fixture)
    from types import SimpleNamespace

    from reels_api import series_clip

    props = series_clip.vs_props(
        1,
        "GIÁ",
        {"name": "A", "value": "1", "unit": "TRIỆU"},
        {"name": "B", "value": "1,5", "unit": "TRIỆU"},
        "a",
        4.0,
        "SO SÁNH",
    )
    assert (props["a"]["pct"], props["b"]["pct"], props["kind"]) == (67, 100, "vs")
    assert series_clip.title_props("SO SÁNH", None, "TIÊU ĐỀ", 3.0)["episode"] == 1
    user = add_user(committed)
    with committed() as db:
        video = make_video(db, storage, user)
        scene = db.scalar(select(Scene).where(Scene.video_id == video.id, Scene.is_title.is_(False)).limit(1))
        series_clip.request(db, storage, scene.id, props, {"a": scene.image_key}, SimpleNamespace(user_id=user.id))
        stored = db.get(Scene, scene.id).motion
        assert stored["pending"] and stored["remotion"]["props"]["round"] == 1
        assert storage.exists(stored["remotion"]["photos"]["a"])


def test_price_and_stamp_props():
    from reels_api import series_clip

    price = series_clip.price_props({"price_deal": 1490000, "price_ref": 2190000, "badge": "hot"}, 32, 4.0)
    assert (price["kind"], price["deal"], price["ref"], price["percent"]) == ("price", 1490000, 2190000, 32)
    stamp = series_clip.stamp_props({"items": [{"label": "A", "verdict": "pass"}], "final": None}, 3.0)
    assert stamp["kind"] == "stamp" and stamp["items"][0]["verdict"] == "pass"
