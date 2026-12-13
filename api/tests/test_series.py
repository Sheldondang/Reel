"""The series catalog through MCP (docs/decisions/2026-12-14-series-catalog.md): the list, the data check, the look and
title marker, the episode number and the warnings."""

from datetime import UTC, datetime

from conftest import first_topic
from sqlalchemy import select
from test_mcp import call, grant, mcp_client, payload  # noqa: F401  (mcp_client is a fixture)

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
    assert not [item for item in listed if not item["makeable"]]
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
