"""The picture layer (docs/decisions/2026-12-15-visual-layer-phase-a.md): themes, the cut-out of a product picture, a
scene's `visual`, its checks and the studio picture drawn at render time."""

import io

from conftest import make_user
from PIL import Image, ImageDraw
from sqlalchemy import select
from test_mcp import call, grant, mcp_client, payload  # noqa: F401  (mcp_client is a fixture)
from test_series import a_product, make, second_scene

from reels_api import cutout, visual, visual_themes
from reels_api.models import Cutout, Job, User, Video


def png(size=(400, 300), fill=(250, 250, 250, 255)) -> bytes:
    image = Image.new("RGBA", size, (255, 255, 255, 255))
    ImageDraw.Draw(image).rectangle([40, 30, size[0] - 40, size[1] - 30], fill=fill)
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


def fake_cut(data: bytes) -> bytes:
    """Stands in for rembg: the white margin becomes transparent."""
    image = Image.open(io.BytesIO(data)).convert("RGBA")
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).rectangle([40, 30, image.width - 40, image.height - 30], fill=255)
    image.putalpha(mask)
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


def made_cutout(db, storage, monkeypatch, product=None, data=None) -> Cutout:
    monkeypatch.setattr(cutout, "remove_background", fake_cut)
    user = db.scalar(select(User)) or make_user(db)
    row = cutout.request(db, storage, user, data or png(), product)
    db.commit()
    job = db.scalar(select(Job).where(Job.kind == cutout.JOB_KIND).order_by(Job.id.desc()))
    cutout.run_job(db, job, storage)
    db.refresh(row)
    return row


def test_the_six_themes_are_listed_with_their_series(mcp_client, db):
    _, _, tokens, _ = grant(mcp_client, db)
    listed = payload(call(mcp_client, tokens["access_token"], "list_themes"))
    assert [item["code"] for item in listed["themes"]] == list(visual_themes.THEMES) and len(listed["themes"]) == 6
    assert listed["themes"][0]["led"] == "#9B4DFF"
    assert "so_sanh" in next(item for item in listed["themes"] if item["code"] == "do_den")["series"]


def test_a_theme_is_the_products_then_the_scenes_then_the_videos_then_the_series(db):
    video = Video(series_code="nang_cap_may_cu")
    scene = type("S", (), {"visual": None})()
    assert visual_themes.scene_theme(video, scene) == "trang_bac"  # the series' default
    video.theme = "xanh_navy"
    assert visual_themes.scene_theme(video, scene) == "xanh_navy"
    scene.visual = {"theme": "hong_pastel"}
    assert visual_themes.scene_theme(video, scene) == "hong_pastel"
    product = type("P", (), {"color_theme": "do_den"})()
    assert visual_themes.scene_theme(video, scene, product) == "do_den"
    assert visual_themes.scene_theme(Video(), type("S", (), {"visual": None})()) == "den_tim"


def test_the_video_and_product_themes_are_set_and_checked(mcp_client, db, storage):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    made = payload(make(db, mcp_client, token))
    call(mcp_client, token, "set_video_theme", video_id=made["video_id"], theme="do_den")
    db.expire_all()
    assert db.get(Video, made["video_id"]).theme == "do_den"
    bad = call(mcp_client, token, "set_video_theme", video_id=made["video_id"], theme="xanh_la")
    assert bad["isError"]
    product = a_product(db, db.scalar(select(User)) or make_user(db))
    call(mcp_client, token, "set_product_color_theme", product_id=product.id, theme="trang_bac")
    db.refresh(product)
    assert product.color_theme == "trang_bac"


def test_a_cutout_is_cut_trimmed_cached_and_checked(db, storage, monkeypatch):
    user = db.scalar(select(User)) or make_user(db)
    product = a_product(db, user)
    row = made_cutout(db, storage, monkeypatch, product)
    assert row.status == "done" and row.warnings == []
    with Image.open(storage.path(row.key)) as cut:
        assert cut.mode == "RGBA" and cut.getchannel("A").getpixel((0, 0)) == 0  # the margin around it is clear
    again = cutout.request(db, storage, user, png(), product)
    assert again.id == row.id and db.query(Job).filter(Job.kind == cutout.JOB_KIND).count() == 1  # not cut twice


def test_a_cut_that_covers_almost_nothing_or_is_in_pieces_warns(db, storage, monkeypatch):
    user = db.scalar(select(User)) or make_user(db)
    thin = Image.new("RGBA", (400, 300), (255, 255, 255, 255))
    ImageDraw.Draw(thin).rectangle([10, 10, 30, 30], fill=(0, 0, 0, 255))
    out = io.BytesIO()
    thin.save(out, "PNG")
    monkeypatch.setattr(cutout, "remove_background", lambda data: data)
    cutout.request(db, storage, user, out.getvalue(), None)
    db.commit()
    cutout.run_job(db, db.scalar(select(Job).where(Job.kind == cutout.JOB_KIND)), storage)
    row = db.scalar(select(Cutout))
    assert row.status == "done"
    pieces = Image.new("RGBA", (400, 300), (0, 0, 0, 0))
    draw = ImageDraw.Draw(pieces)
    draw.rectangle([10, 10, 150, 280], fill=(9, 9, 9, 255))
    draw.rectangle([250, 10, 390, 280], fill=(9, 9, 9, 255))
    codes = {item["code"] for item in cutout.warnings_of(pieces)}
    assert codes == {"visual_cutout_pieces"}
    assert "visual_cutout_suspect" in {item["code"] for item in row.warnings}


def test_a_failed_cut_keeps_why_and_is_tried_again_on_the_next_request(db, storage, monkeypatch):
    user = db.scalar(select(User)) or make_user(db)

    def broken(data):
        raise cutout.CutoutUnavailable("Máy này chưa cài rembg để tách nền")

    monkeypatch.setattr(cutout, "remove_background", broken)
    product = a_product(db, user)
    row = cutout.request(db, storage, user, png(), product)
    db.commit()
    cutout.run_job(db, db.scalar(select(Job).where(Job.kind == cutout.JOB_KIND)), storage)
    db.refresh(row)
    assert row.status == "failed" and "rembg" in row.error
    assert cutout.request(db, storage, user, png(), product).status == "queued"


def test_a_scene_visual_is_checked_and_blocks_until_the_cut_is_done(mcp_client, db, storage, monkeypatch):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    scene = second_scene(db, payload(make(db, mcp_client, token))["video_id"])
    row = made_cutout(db, storage, monkeypatch)
    for bad in (
        {"kind": "model3d"},
        {"kind": "cutout", "cutout": {"asset_id": 9999}},
        {"kind": "cutout", "cutout": {"asset_id": row.id, "scale": 5}},
        {"kind": "cutout", "cutout": {"asset_id": row.id, "studio": "rain"}},
        {"kind": "cutout", "cutout": {"asset_id": row.id}, "template": "price_slam"},
    ):
        assert call(mcp_client, token, "set_scene_visual", scene_id=scene.id, visual=bad)["isError"], bad
    call(
        mcp_client,
        token,
        "set_scene_visual",
        scene_id=scene.id,
        visual={"kind": "cutout", "cutout": {"asset_id": row.id}},
    )
    db.expire_all()
    assert db.get(type(scene), scene.id).visual["cutout"]["studio"] == "neon"
    video = db.get(Video, scene.video_id)
    blocking, _ = visual.issues(db, video, [db.get(type(scene), scene.id)])
    assert not blocking
    row.status = "failed"
    db.commit()
    blocking, _ = visual.issues(db, video, [db.get(type(scene), scene.id)])
    assert blocking and "visual_cutout_missing" in blocking[0].message
    call(mcp_client, token, "set_scene_visual", scene_id=scene.id, visual=None)
    db.expire_all()
    assert db.get(type(scene), scene.id).visual is None


def test_a_theme_that_differs_from_the_products_colour_warns(mcp_client, db, storage, monkeypatch):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    scene = second_scene(db, payload(make(db, mcp_client, token))["video_id"])
    product = a_product(db, db.scalar(select(User)) or make_user(db))
    product.color_theme = "trang_bac"
    row = made_cutout(db, storage, monkeypatch, product)
    call(
        mcp_client,
        token,
        "set_scene_visual",
        scene_id=scene.id,
        visual={"kind": "cutout", "theme": "do_den", "cutout": {"asset_id": row.id}},
    )
    db.expire_all()
    _, warnings = visual.issues(db, db.get(Video, scene.video_id), [db.get(type(scene), scene.id)])
    assert [w for w in warnings if "visual_theme_mismatch" in w.message]


def test_the_studio_picture_is_drawn_in_the_themes_colour_and_the_same_twice(db, storage, monkeypatch, tmp_path):
    row = made_cutout(db, storage, monkeypatch)
    video = Video(theme="do_den")
    scene = type("S", (), {})()
    scene.visual = {
        "kind": "cutout",
        "cutout": {"asset_id": row.id, "scale": 1.0, "offset": [0, 0], "rotate": 0.0, "studio": "neon"},
    }
    scene.series_card = None
    scene.video_key = None
    name = visual.draw(db, video, scene, tmp_path, storage, 1)
    first = Image.open(tmp_path / name).convert("RGB")
    assert first.size == (1080, 1920)
    video.theme = "den_tim"
    visual.draw(db, video, scene, tmp_path, storage, 2)
    second = Image.open(tmp_path / "studio-02.png").convert("RGB")
    assert first.tobytes() != second.tobytes()  # another theme, another glow
    visual.draw(db, Video(theme="do_den"), scene, tmp_path, storage, 3)
    assert (
        first.tobytes() == Image.open(tmp_path / "studio-03.png").convert("RGB").tobytes()
    )  # same inputs, same picture


def test_price_slam_markup_is_checked_by_the_motion_rules_and_is_the_same_every_time():
    from reels_api import motion, visual_templates

    html = visual_templates.price_slam_html(1_890_000, 2_190_000, 14, "sale", 4.0)
    assert motion.check_markup(html) == html.strip()
    assert html == visual_templates.price_slam_html(1_890_000, 2_190_000, 14, "sale", 4.0)
    assert "2.190.000đ" in html and "-14%" in html and "SALE" in html and "v: 1890000" in html
    assert "Math.random" not in html and "Date" not in html


def test_without_an_old_price_there_is_no_strike_count_or_percentage():
    from reels_api import visual_templates

    html = visual_templates.price_slam_html(1_890_000, None, None, None, 3.0)
    assert "1.890.000đ" in html and "strike" not in html and "disc" not in html and "onUpdate" not in html
    assert visual_templates.sound_times(3.0, False) == [("coin", round(2.3 * 3.0 / 3.8, 2))]


def test_a_price_slam_scene_gets_its_sounds_and_a_motion_job(mcp_client, db, storage, monkeypatch):
    from reels_api.models import SceneSound

    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    scene = second_scene(db, payload(make(db, mcp_client, token))["video_id"])
    row = made_cutout(db, storage, monkeypatch)
    call(
        mcp_client,
        token,
        "set_scene_visual",
        scene_id=scene.id,
        visual={"kind": "cutout", "cutout": {"asset_id": row.id}},
    )
    nothing = call(mcp_client, token, "set_scene_template", scene_id=scene.id, template="price_slam", params={})
    assert nothing["isError"] and "template_price_missing" in nothing["content"][0]["text"]
    done = call(
        mcp_client,
        token,
        "set_scene_template",
        scene_id=scene.id,
        template="price_slam",
        params={"price_deal": 1_890_000, "price_ref": 2_190_000, "badge": "hot"},
    )
    assert not done.get("isError"), done
    db.expire_all()
    scene = db.get(type(scene), scene.id)
    assert scene.visual["template"] == "price_slam" and scene.motion["pending"] and "v: 1890000" in scene.motion["html"]
    assert {s.sound for s in db.scalars(select(SceneSound).where(SceneSound.scene_id == scene.id))} >= {"coin", "pop"}
    assert db.scalar(select(Job).where(Job.kind == "motion", Job.scene_id == scene.id)) is not None


def test_hud_specs_markup_escapes_text_counts_numbers_and_keeps_boxes_on_screen():
    from reels_api import motion, visual_templates

    callouts = [
        {"x": 300, "y": 700, "label": "Quạt <b>", "value": 120, "unit": "mm"},
        {"x": 800, "y": 900, "label": "VRAM", "value": "16GB", "unit": None},
    ]
    html = visual_templates.hud_specs_html(callouts, True, 5.0)
    assert motion.check_markup(html) == html.strip()
    assert html == visual_templates.hud_specs_html(callouts, True, 5.0)
    assert "&lt;b&gt;" in html and "<b>" not in html and ">16GB<" in html and "v: 120" in html
    assert "r1" in html and "r1" not in visual_templates.hud_specs_html(callouts, False, 5.0)
    assert visual_templates.hud_times(5.0, 2) == [1.1, 1.7]


def test_hud_specs_needs_points_on_the_product_and_warns_without_sources(mcp_client, db, storage, monkeypatch):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    scene = second_scene(db, payload(make(db, mcp_client, token))["video_id"])
    row = made_cutout(db, storage, monkeypatch)
    call(
        mcp_client,
        token,
        "set_scene_visual",
        scene_id=scene.id,
        visual={"kind": "cutout", "cutout": {"asset_id": row.id}},
    )

    def hud(callouts):
        return call(
            mcp_client,
            token,
            "set_scene_template",
            scene_id=scene.id,
            template="hud_specs",
            params={"callouts": callouts},
        )

    assert hud([])["isError"] and hud([{"point": [2, 0.5], "label": "x", "value": 1}])["isError"]
    assert hud([{"point": [0.5, 0.5], "label": "Quạt", "value": 120, "unit": "mm"}]).get("isError") is not True
    db.expire_all()
    scene = db.get(type(scene), scene.id)
    assert scene.visual["template"] == "hud_specs" and scene.motion["pending"]
    _, warnings = visual.issues(db, db.get(Video, scene.video_id), [scene])
    assert [w for w in warnings if "hud_missing_source" in w.message]


def test_a_cutout_scene_needs_no_photo_and_its_preview_is_the_studio_picture(mcp_client, db, storage, monkeypatch):
    from reels_api import videos

    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    scene = second_scene(db, payload(make(db, mcp_client, token))["video_id"])
    row = made_cutout(db, storage, monkeypatch)
    scene.image_key = None
    db.commit()
    call(
        mcp_client,
        token,
        "set_scene_visual",
        scene_id=scene.id,
        visual={"kind": "cutout", "cutout": {"asset_id": row.id}},
    )
    db.expire_all()
    scene = db.get(type(scene), scene.id)
    assert videos.scene_still(storage, scene) is None  # without the db it cannot know the theme
    still = videos.scene_still(storage, scene, db=db)
    assert still.size == (1080, 1920)
    assert not [
        i
        for i in videos.run_checks(
            db, db.get(Video, scene.video_id), *videos.split_scenes(db, db.get(Video, scene.video_id))
        ).blocking
        if i.scene_id == scene.id and "ảnh" in i.message and "tách nền" not in i.message
    ]


def test_writing_stuck_on_the_product_warns_but_writing_in_the_removed_background_does_not(db, storage, monkeypatch):
    from reels_api import image_edit

    monkeypatch.setattr(image_edit, "find_marks", lambda data: [[0.4, 0.4, 0.2, 0.1]])  # over the middle: the product
    user = db.scalar(select(User)) or make_user(db)
    row = made_cutout(db, storage, monkeypatch)
    assert [w["code"] for w in row.warnings] == ["visual_cutout_text"]
    monkeypatch.setattr(image_edit, "find_marks", lambda data: [[0.0, 0.0, 0.05, 0.05]])  # a corner: transparent
    with Image.open(storage.path(row.key)) as cut:
        assert cutout.text_marks(cut) == []
    monkeypatch.setattr(image_edit, "find_marks", lambda data: (_ for _ in ()).throw(RuntimeError("no model")))
    with Image.open(storage.path(row.key)) as cut:
        assert cutout.text_marks(cut) == [] and user is not None


def test_the_other_templates_markup_passes_the_motion_rules_and_is_the_same_every_time():
    from reels_api import motion
    from reels_api import visual_templates as t

    made = {
        "stamp": lambda: t.checklist_stamp_html(
            [{"label": "Quạt", "verdict": "pass"}, {"label": "Nguồn <x>", "verdict": "fail"}], "CHỐT", 6
        ),
        "holo": lambda: t.hologram_in_html(3.0),
        "tier": lambda: t.tier_board_html(
            [{"name": "RTX 5070", "tier": "S"}, {"name": "GTX 1050", "tier": "D"}], "GPU", 6
        ),
        "arena": lambda: t.vs_arena_html(
            1, "FPS", {"name": "A", "value": "190 FPS"}, {"name": "B", "value": "150 FPS"}, "a", 4
        ),
    }
    for name, make_html in made.items():
        html = make_html()
        assert motion.check_markup(html) == html.strip(), name
        assert html == make_html(), name
    assert "&lt;x&gt;" in made["stamp"]() and "#22C55E" in made["stamp"]() and "#FF2D55" in made["stamp"]()
    assert [s for s, _ in t.stamp_sounds([{"verdict": "pass"}, {"verdict": "fail"}], 6)] == ["success", "wrong"]
    assert 'width: "100%"' in made["arena"]() and 'width: "79%"' in made["arena"]()  # 150 / 190
    assert [s for s, _ in t.tier_sounds([{"tier": "S"}, {"tier": "C"}], 6)] == ["ding", "pop"]


def test_checklist_and_tier_board_are_checked_and_queue_a_motion_job(mcp_client, db, storage, monkeypatch):
    from reels_api.models import SceneSound

    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    scene = second_scene(db, payload(make(db, mcp_client, token))["video_id"])

    def tpl(name, **params):
        return call(mcp_client, token, "set_scene_template", scene_id=scene.id, template=name, params=params)

    assert tpl("checklist_stamp", items=[{"label": "a", "verdict": "pass"}])[
        "isError"
    ]  # needs a cut-out scene and 2 items
    row = made_cutout(db, storage, monkeypatch)
    call(
        mcp_client,
        token,
        "set_scene_visual",
        scene_id=scene.id,
        visual={"kind": "cutout", "cutout": {"asset_id": row.id}},
    )
    assert tpl("checklist_stamp", items=[{"label": "a", "verdict": "pass"}, {"label": "b", "verdict": "maybe"}])[
        "isError"
    ]
    done = tpl(
        "checklist_stamp", items=[{"label": "a", "verdict": "pass"}, {"label": "b", "verdict": "fail"}], final="ĐẠT"
    )
    assert not done.get("isError"), done
    db.expire_all()
    sounds = {s.sound for s in db.scalars(select(SceneSound).where(SceneSound.scene_id == scene.id))}
    assert {"success", "wrong"} <= sounds
    assert tpl("tier_board", items=[{"name": f"m{i}", "tier": "S"} for i in range(5)])["isError"]  # 4 per row
    assert tpl("tier_board", items=[{"name": "m", "tier": "Z"}])["isError"]
    assert tpl("tier_board", items=[{"name": "m", "tier": "S", "cutout_id": 99999}])["isError"]  # no such cut-out
    assert tpl("tier_board", items=[{"name": "m", "tier": "S", "foo": 1}])["isError"]
    assert tpl("vs_arena")["isError"]  # not a compare scene
    assert tpl("bogus")["isError"]


def test_role_transitions_fill_only_scenes_without_their_own(mcp_client, db):
    from reels_api.models import Scene

    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    made = payload(make(db, mcp_client, token))
    scenes = list(
        db.scalars(
            select(Scene).where(Scene.video_id == made["video_id"], Scene.is_title.is_(False)).order_by(Scene.position)
        )
    )
    scenes[1].transition = "zoom"
    db.commit()
    done = payload(call(mcp_client, token, "apply_role_transitions", video_id=made["video_id"]))
    expected = {scenes[0].id: "digital_scan", scenes[-1].id: "light_sweep_wipe"}
    assert {int(key): value for key, value in done["transitions_set"].items()} == expected
    db.expire_all()
    assert db.get(Scene, scenes[1].id).transition == "zoom"


def test_the_3d_registry_matches_the_javascript_library():
    from reels_api import parts3d

    assert sorted(parts3d.script_ids()) == sorted(parts3d.MODELS)
    for model_id, spec in parts3d.MODELS.items():
        assert sorted(parts3d.script_anchors(model_id)) == sorted(spec["anchors"]), model_id


def test_the_3d_markup_is_allowed_and_marked_for_the_libraries():
    from reels_api import motion, parts3d

    callouts = [
        {"anchor": parts3d.MODELS["gpu_3fan"]["anchors"][0], "label": "VRAM", "value": "16", "unit": "GB", "at": 1.0}
    ]
    markup = parts3d.model3d_markup("gpu_3fan", "den_tim", "turntable", {}, 6.0, callouts)
    motion.check_markup(markup)
    assert 'data-models3d="1"' in markup and motion.MODELS3D_MARK in markup
    assert "assets/models3d.js" in motion.composition(markup, 6.0, None)


def test_a_3d_scene_queues_a_motion_job_and_is_checked(mcp_client, db, storage):
    from reels_api import parts3d

    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    scene = second_scene(db, payload(make(db, mcp_client, token))["video_id"])
    listed = payload(call(mcp_client, token, "list_models"))
    assert {m["model_id"] for m in listed["models"]} == set(parts3d.MODELS)
    bad = {"kind": "model3d", "model3d": {"model_id": "gpu_9000"}}
    assert call(mcp_client, token, "set_scene_visual", scene_id=scene.id, visual=bad)["isError"]
    good = {"kind": "model3d", "model3d": {"model_id": "gpu_3fan", "motion": "hero_orbit"}}
    done = call(mcp_client, token, "set_scene_visual", scene_id=scene.id, visual=good)
    assert not done.get("isError"), done
    db.expire_all()
    assert db.scalar(select(Job).where(Job.kind == "motion")) is not None
    row = db.get(type(scene), scene.id)
    assert row.visual["model3d"]["motion"] == "hero_orbit"
    video = db.get(Video, row.video_id)
    blocking, _ = visual.issues(db, video, [row])
    assert not blocking
    row.visual = {**row.visual, "model3d": {**row.visual["model3d"], "model_id": "nope"}}
    blocking, _ = visual.issues(db, video, [row])
    assert "visual_model_unknown" in blocking[0].message
    many = []
    for _ in range(4):
        clone = type(scene)(video_id=video.id, text="x", visual=good)
        many.append(clone)
    _, warnings = visual.issues(db, video, many)
    assert [w for w in warnings if "visual_model3d_many" in w.message]


def test_a_tier_board_item_can_carry_a_cutout_picture(mcp_client, db, storage, monkeypatch):
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    scene = second_scene(db, payload(make(db, mcp_client, token))["video_id"])
    row = made_cutout(db, storage, monkeypatch)

    def tpl(name, **params):
        return call(mcp_client, token, "set_scene_template", scene_id=scene.id, template=name, params=params)

    shown = tpl("tier_board", items=[{"name": "RTX", "tier": "S", "cutout_id": row.id}, {"name": "GTX", "tier": "C"}])
    assert not shown.get("isError"), shown
    db.expire_all()
    job = db.scalar(select(Job).where(Job.kind == "motion").order_by(Job.id.desc()))
    assert job is not None
    stored = db.get(type(scene), scene.id).visual["template_params"]["items"]
    assert stored[0]["cutout_id"] == row.id and "thumb" not in stored[0]  # the picture is not kept in the scene
