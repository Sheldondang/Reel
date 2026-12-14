"""The "So sánh 2 sản phẩm" video (docs/decisions/2026-12-14-compare-video.md): its data and warnings, the score after
each round, the text of its scenes, and making and changing one through MCP and the video page."""

from types import SimpleNamespace

import pytest
from conftest import first_topic, login, make_user
from sqlalchemy import select
from test_mcp import call, grant, mcp_client, payload  # noqa: F401  (mcp_client is a fixture)

from reels_api import compare, compare_render, remote_media
from reels_api.models import MusicTrack, Scene, Video


def side(name: str, short: str, price: int) -> dict:
    return {"name": name, "short": short, "price_deal": price}


def rnd(key: str, label: str, a: str, b: str, winner: str, sources: bool = True) -> dict:
    link = "https://example.com/spec" if sources else ""
    return {"key": key, "label": label, "a": a, "b": b, "winner": winner, "source_a": link, "source_b": link}


def data(winners=("a", "b", "tie", "b"), **extra) -> dict:
    criteria = [rnd("price" if n == 0 else f"r{n}", f"HIỆP {n}", "1", "2", w) for n, w in enumerate(winners)]
    return {
        "format": "value",
        "category": "mainboard",
        "product_a": side("MSI PRO B760M-A WIFI DDR4", "B760M", 1890000),
        "product_b": side("ASUS PRIME B650M-K", "B650M", 2290000),
        "criteria": criteria,
        "verdict": [{"need": "game nhiều", "pick": "a"}, {"need": "tiết kiệm", "pick": "b"}],
        **extra,
    }


def codes(info: dict, scenes=(), title=None, products=2) -> set[str]:
    return {w.code for w in compare.warnings(compare.check_compare(info), list(scenes), title, products)}


class Row:
    def __init__(self, text="", layout=None, image_b_key=None, voice_text="", criterion_key=None, id=1):
        self.text, self.layout, self.image_b_key = text, layout, image_b_key
        self.voice_text, self.criterion_key, self.id = voice_text, criterion_key, id


def test_the_score_adds_up_round_by_round_and_a_tie_counts_for_both():
    info = compare.check_compare(data())
    assert compare.scores(info["criteria"]) == [(1, 0), (1, 1), (2, 2), (2, 3)]
    assert compare.final_score(info) == (2, 3)


def test_the_data_is_checked_and_tidied():
    info = compare.check_compare(data(survey=" Chọn  gì? "))
    assert info["criteria"][0]["label"] == "HIỆP 0" and info["survey"] == "Chọn gì?"
    assert info["product_b"]["short"] == "B650M" and info["scoreboard"] is True
    for bad in (
        {**data(), "format": "x"},
        {**data(), "criteria": []},
        {**data(), "product_a": None},
        {**data(), "verdict": [{"need": "a", "pick": "c"}]},
        {**data(), "criteria": [{**rnd("price", "G", "1", "2", "a"), "winner": "c"}]},
        {**data(), "criteria": [rnd("price", "G", "1", "2", "a")] * 2},
    ):
        with pytest.raises(compare.CompareError):
            compare.check_compare(bad)


def test_faction_uses_the_teams_for_labels_and_the_value_format_keeps_none():
    faction = compare.check_compare(data(format="faction", teams={"a": "đội vram", "b": "đội đời mới"}))
    assert compare.side_label(faction, "a") == "ĐỘI VRAM" and compare.title_text(faction).endswith("ĐỘI NÀO?")
    assert compare.side_label(compare.check_compare(data()), "b") == "B650M"
    assert compare.check_compare(data(teams={"a": "x", "b": "y"}))["teams"] is None


def test_the_scene_texts_follow_the_data():
    info = compare.check_compare(data(winners=("a", "b", "tie")))
    assert compare.title_text(info) == "B760M\nVS B650M\nCHỌN CON NÀO?"
    assert compare.scene_text(info, "vs_split", "price") == "HIỆP 0\nA *1* B 2"
    assert compare.scene_text(info, "vs_split", "r2") == "HIỆP 2\nA 1 B 2"
    assert compare.scene_text(info, "vs_verdict", None) == "GAME NHIỀU → *A*\nTIẾT KIỆM → *B*"
    assert compare.scene_text(info, "vs_split", "none") is None and compare.scene_text(info, None, None) is None


def test_the_caption_the_hashtags_and_the_prices():
    info = compare.check_compare(data())
    assert compare.price_text(1890000) == "1,89 triệu" and compare.price_text(2000000) == "2 triệu"
    assert compare.price_text(650000) == "650 nghìn"
    assert compare.hashtags(info) == ["#sosanh", "#mainboard", "#msi", "#asus", "#pcgaming"]
    text = compare.caption(info)
    assert text.startswith("🔥 SO SÁNH NHANH | B760M vs B650M – chọn con nào?")
    assert "B760M 1,89 triệu · B650M 2,29 triệu" in text and "Giá sau ưu đãi có thể thay đổi." in text
    assert "Shopee" not in text


def test_the_warnings_of_the_spec():
    fine = data(winners=("a", "b", "tie", "b"))
    assert codes(fine, [Row("ANH EM CHỌN A HAY B?")], Row("B760M\nVS B650M\nCHỌN CON NÀO?")) == set()
    assert "compare_price_gap" in codes(data(product_b=side("X Y", "XY", 9_000_000)))
    assert "compare_round_count" in codes(data(winners=("a", "b")))
    assert "compare_no_round_win" in codes(data(winners=("a", "a", "a")))
    assert "compare_one_sided" in codes(data(winners=("a", "a", "a")))
    assert "compare_one_sided" not in codes(data(winners=("a", "a", "a"), cons={"a": "", "b": "ÍT CỔNG"}))
    assert "compare_early_decided" in codes(data(winners=("a", "a", "a", "a", "b")))
    assert "compare_early_decided" not in codes(fine)
    assert "compare_missing_source" in codes({**fine, "criteria": [rnd("price", "G", "1", "2", "a", sources=False)]})
    assert "compare_bench_missing" in codes({**fine, "criteria": [rnd("fps_game", "FPS", "90", "70", "a")]})
    assert "compare_value_no_price_round" in codes({**fine, "criteria": [rnd("ram", "RAM", "1", "2", "a")] * 1})
    assert "compare_faction_no_teams" in codes({**fine, "format": "faction"})
    assert "compare_product_missing" in codes(fine, products=1)
    title = Row("B760M\nCHỌN CON NÀO?", layout="vs_title")
    assert {"compare_no_vs_title", "compare_missing_media_b"} <= codes(fine, [], title)
    assert "compare_no_survey" in codes(fine, [Row("CHỐT")])
    assert "compare_latin_in_voice" in codes(fine, [Row("A?", voice_text="mua Intel đi")])


def test_the_scoreboard_shows_from_the_first_round_to_the_verdict():
    info = compare.check_compare(data())
    keys = [None, None, "price", "r1", "r2", "r3", None, None]
    layouts = [None, None] + ["vs_split"] * 4 + ["vs_verdict", None]
    scenes = [Row(layout=layout, criterion_key=key, id=n) for n, (layout, key) in enumerate(zip(layouts, keys))]
    shown = [compare_render.score_before(info, scenes, scene) for scene in scenes]
    assert shown == [None, None, (1, 0), (1, 1), (2, 2), (2, 3), (2, 3), None]


# --- MCP and the video page ---


def scenes_of(db, video_id) -> list[Scene]:
    db.expire_all()
    return list(
        db.scalars(select(Scene).where(Scene.video_id == video_id).order_by(Scene.is_title.desc(), Scene.position))
    )


def make(mcp_client, db, **extra):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    plain = {"read": "Đọc.", "keywords": ["bo mạch chủ"]}
    scenes = [
        {"text": "B760M\nCON ĐẦU", "side": "a", **plain},
        {"text": "B650M\nCON HAI", "side": "b", **plain},
        {"criterion_key": "price", **plain},
        {"criterion_key": "r1", **plain},
        {"criterion_key": "r2", **plain},
        {"layout": "vs_verdict", **plain},
        {"text": "ANH EM CHỌN *A* HAY B?", **plain},
    ]
    result = call(
        mcp_client,
        token,
        "create_compare_video",
        knowledge_topic_id=first_topic(db).id,
        compare=data(winners=("a", "b", "tie")),
        title_scene={"keywords": ["bo mạch chủ"], "keywords_b": ["main asus"]},
        scenes=scenes,
        **extra,
    )
    return token, result


def test_the_assistant_makes_a_compare_video(mcp_client, db):  # noqa: F811
    _, result = make(mcp_client, db)
    assert not result.get("isError"), result
    made = payload(result)
    assert made["content_type"] == "So sánh"
    assert made["compare"]["scores"] == [[1, 0], [1, 1], [2, 2]]
    assert made["scene_count"] == 7 and "compare_warnings" in made
    rows = scenes_of(db, made["id"])
    assert [row.layout for row in rows[:1] + rows[3:7]] == [
        "vs_title",
        "vs_split",
        "vs_split",
        "vs_split",
        "vs_verdict",
    ]
    assert rows[0].text == "B760M\nVS B650M\nCHỌN CON NÀO?" and rows[0].keywords_b == ["main asus"]
    assert rows[3].text == "HIỆP 0\nA *1* B 2" and rows[6].text.startswith("GAME NHIỀU → *A*")
    assert (rows[1].side, rows[2].side) == ("a", "b")
    video = db.get(Video, made["id"])
    assert video.options["text_font"] == "bungee" and video.options["scene_text_layout"] == "two_tier"
    assert video.caption.startswith("🔥 SO SÁNH NHANH") and "#sosanh" in video.hashtags
    assert video.pinned_survey == "Anh em chọn A hay B? Comment nhé 👇"


def test_the_preset_can_be_left_off(mcp_client, db):  # noqa: F811
    _, result = make(mcp_client, db, apply_preset=False)
    video = db.get(Video, payload(result)["id"])
    assert (video.options or {}).get("text_font") != "bungee"
    assert video.compare is not None


def test_changing_the_data_rewrites_generated_text_but_keeps_what_a_member_typed(mcp_client, db):  # noqa: F811
    token, result = make(mcp_client, db)
    video_id = payload(result)["id"]
    rows = scenes_of(db, video_id)
    rows[4].text = "TÔI TỰ VIẾT"  # a member typed the second round's text
    db.commit()
    done = call(
        mcp_client,
        token,
        "set_compare",
        video_id=video_id,
        changes={"product_b": {"short": "B650"}, "criteria": data()["criteria"]},
    )
    assert not done.get("isError"), done
    rows = scenes_of(db, video_id)
    assert rows[0].text == "B760M\nVS B650\nCHỌN CON NÀO?"
    assert rows[3].text == "HIỆP 0\nA *1* B 2" and rows[4].text == "TÔI TỰ VIẾT"
    assert rows[5].text == "HIỆP 2\nA 1 B 2"


def test_swapping_a_and_b_flips_the_data_the_winners_and_the_photos(mcp_client, db):  # noqa: F811
    token, result = make(mcp_client, db)
    video_id = payload(result)["id"]
    rows = scenes_of(db, video_id)
    rows[0].image_key, rows[0].image_b_key = "left.jpg", "right.jpg"
    db.commit()
    done = call(mcp_client, token, "set_compare", video_id=video_id, changes={}, swap_sides=True)
    assert not done.get("isError"), done
    video = db.get(Video, video_id)
    db.refresh(video)
    assert video.compare["product_a"]["short"] == "B650M"
    assert [item["winner"] for item in video.compare["criteria"]] == ["b", "a", "tie"]
    assert video.compare["verdict"][0]["pick"] == "b"
    rows = scenes_of(db, video_id)
    assert (rows[0].image_key, rows[0].image_b_key) == ("right.jpg", "left.jpg")
    assert (rows[1].side, rows[2].side) == ("b", "a") and rows[0].text == "B650M\nVS B760M\nCHỌN CON NÀO?"


def test_the_page_saves_the_data_and_a_duplicate_keeps_it(mcp_client, db, client):  # noqa: F811
    _, result = make(mcp_client, db)
    video_id = payload(result)["id"]
    login(client)
    saved = client.put(f"/api/videos/{video_id}/compare", json={"compare": {"audience": "chơi game"}})
    assert saved.status_code == 200, saved.text
    assert saved.json()["compare"]["audience"] == "chơi game"
    refused = client.put(f"/api/videos/{video_id}/compare", json={"compare": {"format": "x"}})
    assert refused.status_code == 422
    swapped = client.post(f"/api/videos/{video_id}/compare/swap")
    assert swapped.status_code == 200 and swapped.json()["compare"]["product_a"]["short"] == "B650M"
    copy = client.post(f"/api/videos/{video_id}/duplicate").json()
    assert copy["compare"]["product_a"]["short"] == "B650M"
    assert copy["title_scene"]["layout"] == "vs_title"


def new_body(db, **extra) -> dict:
    plain = {"read": "Đọc.", "keywords": ["bo mạch chủ"]}
    return {
        "knowledge_topic_id": first_topic(db).id,
        "compare": data(winners=("a", "b", "tie")),
        "title_scene": {"keywords": ["bo mạch chủ"]},
        "scenes": [{"text": "B760M\nCON ĐẦU", "side": "a", **plain}, {"criterion_key": "price", **plain}],
        **extra,
    }


def test_the_page_makes_a_compare_video_with_the_library_music_and_takes_photo_b_from_a_link(
    client, db, storage, monkeypatch
):
    me = make_user(db)
    login(client)
    track = MusicTrack(
        name="Lofi Chill (JonasBlakewood)",
        topics=["chung"],
        mood="piano",
        storage_key="music/l.mp3",
        created_by_id=me.id,
    )
    storage.save_bytes(track.storage_key, b"mp3")
    db.add(track)
    db.commit()
    made = client.post("/api/compare-videos", json=new_body(db))
    assert made.status_code == 201, made.text
    video = db.get(Video, made.json()["id"])
    assert (video.music_name, video.music_volume) == ("Lofi Chill (JonasBlakewood)", 15)
    assert video.compare["format"] == "value" and video.options["text_font"] == "bungee"
    bad = client.post("/api/compare-videos", json=new_body(db, compare={"format": "x"}))
    assert bad.status_code == 422
    title, split = scenes_of(db, video.id)[0], scenes_of(db, video.id)[2]
    monkeypatch.setattr(remote_media, "download", lambda url, folder: SimpleNamespace(photo=(b"img", "png"), clip=None))
    taken = client.post(f"/api/scenes/{split.id}/image-b/from-url", json={"url": "https://example.com/b.png"})
    assert taken.status_code == 200, taken.text
    db.refresh(split)
    assert split.image_b_key and storage.exists(split.image_b_key)
    # a scene that is no split has no right half
    plain = scenes_of(db, video.id)[1]
    assert (
        client.post(f"/api/scenes/{plain.id}/image-b/from-url", json={"url": "https://example.com/b.png"}).status_code
        == 409
    )
    assert title.layout == "vs_title"


def test_latin_words_are_the_foreign_ones_only():
    assert compare.latin_words("Cặp này gánh nổi không, anh em nghìn đồng") == []
    assert compare.latin_words("mua Intel đi") == ["Intel"]
    assert set(compare.latin_words("RTX 5070 chơi game i5 12400F")) >= {"RTX", "game", "i5", "12400F"}


def test_generated_round_and_verdict_text_fits_the_two_tier_layout():
    from reels_api.compare import _compact_unit
    from reels_render.markup import parse_scene_text
    from reels_render.tiers import parse_scene, scene_problems

    info = compare.check_compare(
        data(
            winners=("a", "b"),
            verdict=[{"need": "chơi game nhiều giờ liền", "pick": "a"}, {"need": "tiết kiệm điện năng", "pick": "b"}],
        )
    )
    info["criteria"][0].update({"a": "1", "b": "1,5", "unit": " triệu"})
    for text in (compare.scene_text(info, "vs_split", "price"), compare.scene_text(info, "vs_verdict", None)):
        assert scene_problems(parse_scene(parse_scene_text(text))) == [], text
    assert _compact_unit("1,5 triệu") == "1,5TR" and _compact_unit("650 nghìn") == "650K"
