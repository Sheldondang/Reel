""" "Video mẫu" › "Huyền thoại phần cứng 3D": the data's checks, the template picker, the steps through a faked render.mjs
and the whole "Tự động" run (docs/decisions/2026-12-19-template-video-huyen-thoai-3d.md). Mặt cắt 2D's own tests are in
test_mat_cat.py and must keep passing: both templates share the table, the queue and the routes."""

import copy
import json
import subprocess
from pathlib import Path

import pytest
from conftest import first_topic
from sqlalchemy import select
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)
from test_mcp import call, grant, mcp_client, payload  # noqa: F401  (mcp_client is a fixture)
from test_upload_mp4 import make_mp4

from reels_api import huyen_thoai_3d, mat_cat, template_kinds
from reels_api.models import Brand, Job, TemplateVideoJob, Video
from reels_api.series import PC_NEON

KEY = huyen_thoai_3d.TEMPLATE_KEY


def sample() -> dict:
    return json.loads((huyen_thoai_3d.tool_dir() / "data" / huyen_thoai_3d.EXAMPLE).read_text(encoding="utf-8"))


def codes(report: dict, kind: str = "errors") -> list[str]:
    return [item["code"] for item in report[kind]]


def fields(report: dict) -> list[str | None]:
    return [item["keyword"] for item in report["errors"]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post("/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, **body})
    assert response.status_code == 201, response.text
    return response.json()


# --- the data's checks ---


def test_the_sample_episode_passes_the_checks_and_runs_longer_than_its_motion_for_its_voice():
    report = huyen_thoai_3d.validate(sample(), [])
    assert report["errors"] == []
    assert (
        sum(huyen_thoai_3d.BASE_SECONDS) <= report["seconds"] <= 60
    )  # 34.5 s of motion; a long line lengthens its scene


@pytest.mark.parametrize(
    ("change", "field", "code"),
    [
        (lambda d: d.update(product="GEFORCE GTX 1060"), "product", "too_long"),
        (lambda d: d["launch"].update(year=1980), "launch.year", "range"),
        (lambda d: d.pop("tagline"), "tagline", "missing"),
        (lambda d: d["specs"].__delitem__(slice(2, None)), "specs", "too_few"),
        (lambda d: d["specs"][0].update(anchor="nowhere"), "specs[0].anchor", "enum"),
        (lambda d: d["compare"]["a"].update(value=0), "compare.a.value", "range"),
        (lambda d: d["today"].update(rows=[{"label": "A", "ok": "yes"}] * 2), "today.rows[0].ok", "type"),
        (lambda d: d.update(sources=[]), "sources", "too_few"),
    ],
)
def test_data_over_the_schemas_limits_is_refused_and_names_the_field(change, field, code):
    data = sample()
    change(data)
    report = huyen_thoai_3d.validate(data, [])
    assert (field, code) in [(i["keyword"], i["code"]) for i in report["errors"]]


@pytest.mark.parametrize(
    ("style", "field", "code"),
    [
        ("random", "style", "style"),
        ({"hook": "spin"}, "style.hook", "enum"),
        ({"bg": "stars"}, "style.bg", "enum"),
        ({"transition": "scan"}, "style.transition", "enum"),
        (3, "style", "type"),
    ],
)
def test_an_effect_style_outside_the_templates_list_is_refused(style, field, code):
    data = sample()
    data["style"] = style
    assert (field, code) in [(i["keyword"], i["code"]) for i in huyen_thoai_3d.validate(data, [])["errors"]]


@pytest.mark.parametrize(
    "style",
    ["auto", {"hook": "shatter", "bg": "circuit", "transition": "pixel"}, {"hook": "auto"}, {}],
)
def test_an_effect_style_is_auto_or_one_choice_a_group_and_its_names_are_not_checked_for_banned_words(style):
    data = sample()
    data["style"] = style
    assert huyen_thoai_3d.validate(data, ["auto", "shatter"])["errors"] == []


PACKS = [
    name for name in huyen_thoai_3d.schema()["properties"]["style_pack"]["enum"] if name not in ("classic", "auto")
]


@pytest.mark.parametrize("pack", ["classic", "auto", *PACKS])
def test_a_style_pack_from_the_templates_list_passes_and_its_name_is_not_checked_for_banned_words(pack):
    data = sample()
    data["style_pack"] = pack
    assert huyen_thoai_3d.validate(data, [pack])["errors"] == []


def test_a_style_pack_outside_the_templates_list_is_refused_and_named_in_vietnamese():
    data = sample()
    data["style_pack"] = "xyz"
    errors = huyen_thoai_3d.validate(data, [])["errors"]
    assert [(i["keyword"], i["code"]) for i in errors] == [("style_pack", "enum")]
    assert "Phong cách" in errors[0]["message"]


@pytest.mark.parametrize("pack", PACKS)
def test_every_style_pack_the_template_allows_exists_in_the_library_with_sounds_the_template_has(pack):
    folder = huyen_thoai_3d.styles_dir() / "styles" / pack
    assert (folder / "style.js").is_file()
    cues = json.loads((folder / "sfx.json").read_text(encoding="utf-8"))
    names = [cue["name"] for cue in cues.get("hook", [])] + ([cues["transition"]] if cues.get("transition") else [])
    assert names
    sounds = huyen_thoai_3d.tool_dir() / "sfx"
    assert [n for n in names if not (sounds / f"{n}.wav").is_file()] == []


def _library() -> dict:
    return json.loads((huyen_thoai_3d.styles_dir() / "templates.json").read_text(encoding="utf-8"))


def test_the_template_offers_exactly_the_styles_approved_for_it():
    assert PACKS == _library()["templates"]["huyen-thoai-3d"]


def test_every_approved_style_of_every_template_is_in_the_library_with_a_label_and_known_sounds():
    library = _library()
    sounds = huyen_thoai_3d.tool_dir() / "sfx"
    approved = {name for names in library["templates"].values() for name in names}
    assert len(approved) == 19  # the 18 of the spec and the Tier list's `judge`
    for name in sorted(approved):
        folder = huyen_thoai_3d.styles_dir() / "styles" / name
        assert (folder / "style.js").is_file(), name
        assert library["labels"].get(name), name
        cues = json.loads((folder / "sfx.json").read_text(encoding="utf-8"))
        names = [cue["name"] for cue in cues.get("hook", [])] + [cues["transition"]]
        assert [n for n in names if not (sounds / f"{n}.wav").is_file()] == [], name


def test_the_library_ships_each_font_family_it_declares_with_its_licence():
    fonts = huyen_thoai_3d.styles_dir() / "fonts"
    for folder in ("jetbrains-mono", "lora", "tiny5"):
        assert (fonts / folder / "OFL.txt").is_file(), folder
        assert any((fonts / folder).glob("*-vietnamese-*.woff2")), folder


def test_a_render_machine_gets_the_style_library_inside_the_tool_folder():
    names = {name for name, _ in huyen_thoai_3d.tool_files()}
    assert "video-styles/core/core.js" in names
    assert {f"video-styles/styles/{pack}/style.js" for pack in PACKS} <= names
    assert any(name.startswith("video-styles/fonts/") and name.endswith(".woff2") for name in names)


def test_the_style_library_folder_can_be_moved_with_its_variable(monkeypatch, tmp_path):
    monkeypatch.setenv("HT3D_STYLES_DIR", str(tmp_path))
    assert huyen_thoai_3d.styles_dir() == tmp_path


def test_every_colour_set_of_the_build_pc_templates_is_a_theme_of_this_one():
    themes = json.loads(
        (huyen_thoai_3d.tool_dir().parents[1] / "web/src/components/video/sansaleTemplates.json").read_text("utf-8")
    )["themes"]
    allowed = huyen_thoai_3d.schema()["properties"]["theme"]["enum"]
    assert sorted(allowed) == sorted(themes) and len(allowed) == 18
    data = sample()
    data["theme"] = "den_vang"
    assert ("theme", "enum") in [(i["keyword"], i["code"]) for i in huyen_thoai_3d.validate(data, [])["errors"]]


def test_a_fan_in_the_middle_needs_a_card_with_three_fans():
    data = sample()
    data["specs"][0]["anchor"] = "fan_m"
    assert "specs[0].anchor" in fields(huyen_thoai_3d.validate(data, []))
    data["model"]["fans"] = 3
    assert huyen_thoai_3d.validate(data, [])["errors"] == []


def test_the_poll_title_is_two_lines_of_twelve_and_a_voice_line_is_one_a_scene():
    data = sample()
    data["poll"]["title"] = "MỘT DÒNG QUÁ DÀI Ở ĐÂY"
    data["voice"].append(copy.deepcopy(data["voice"][0]))
    report = huyen_thoai_3d.validate(data, [])
    assert {"poll_title", "voice_twice"} <= set(codes(report))


def test_the_groups_banned_words_block_anywhere_on_screen_or_in_the_voice():
    data = sample()
    data["voice"][0]["text"] = "Card số một, mạnh nhất thế giới."
    data["tagline"] = "ĐỈNH NHẤT"
    report = huyen_thoai_3d.validate(data, ["mạnh nhất", "đỉnh nhất"])
    assert sorted(fields(report)) == ["tagline", "voice[0].text"]
    assert codes(report) == ["banned_word", "banned_word"]


def test_only_warnings_for_a_repeated_anchor_digits_in_a_voice_line_and_an_unsourced_year():
    data = sample()
    data["specs"][1]["anchor"] = data["specs"][0]["anchor"]
    data["voice"][1]["text"] = "Ra mắt năm 2016 giá 249 đô."
    data["sources"] = ["NVIDIA, trang sản phẩm"]
    report = huyen_thoai_3d.validate(data, [])
    assert report["errors"] == []
    assert {"anchor_twice", "spoken_digits", "source_year"} <= set(codes(report, "warnings"))


def test_a_scene_lasts_at_least_its_base_length_and_longer_for_a_long_voice_line():
    data = sample()
    base = huyen_thoai_3d.scene_seconds({"voice": []})
    assert base == list(huyen_thoai_3d.BASE_SECONDS)
    read = {"hook": 8.0, "poll": 0.5}
    seconds = huyen_thoai_3d.scene_seconds(data, read)
    assert seconds[0] == pytest.approx(8.0 + huyen_thoai_3d.LEAD + huyen_thoai_3d.TAIL)
    assert seconds[6] == 4  # a short line never makes a scene shorter


def test_the_title_and_caption_come_from_the_episode():
    data = sample()
    assert huyen_thoai_3d.title_of(data) == f"Huyền thoại #01 {data['product']}"
    assert huyen_thoai_3d.caption_of(data) == f"{data['poll']['question']} {data['poll']['note']}"
    assert huyen_thoai_3d.voice_lines(data) == [v["text"] for v in data["voice"]]


# --- the picker ---


def test_the_picker_lists_every_template_with_its_samples_only_when_they_exist(an, monkeypatch, tmp_path):  # noqa: F811
    monkeypatch.setattr(huyen_thoai_3d, "sample_file", lambda name: None)  # the repository's own samples aside
    items = an.get("/api/template-videos/templates").json()["items"]
    assert [i["key"] for i in items] == [
        mat_cat.TEMPLATE_KEY,
        KEY,
        "tier-list",
        "rap-pc",
        "giai-dap",
        "dai-chien-vs",
        "deal-tuan",
    ]
    by_key = {i["key"]: i for i in items}
    assert by_key[KEY]["name"] == huyen_thoai_3d.TEMPLATE_NAME and by_key[KEY]["upload_voice"] is False
    assert by_key[mat_cat.TEMPLATE_KEY]["upload_voice"] is True
    assert (
        by_key[KEY]["sample_url"] is None
        and an.get(f"/api/template-videos/templates/{KEY}/sample.mp4").status_code == 404
    )
    clip = tmp_path / "sample.mp4"
    clip.write_bytes(make_mp4(tmp_path, seconds=2))
    monkeypatch.setattr(huyen_thoai_3d, "sample_file", lambda name: clip if name == "sample.mp4" else None)
    again = {i["key"]: i for i in an.get("/api/template-videos/templates").json()["items"]}[KEY]
    assert again["sample_url"] == f"/api/template-videos/templates/{KEY}/sample.mp4" and again["poster_url"] is None
    served = an.get(again["sample_url"])
    assert served.status_code == 200 and served.headers["content-type"] == "video/mp4"
    assert an.get(f"/api/template-videos/templates/{KEY}/anything.exe").status_code == 404


def test_the_data_editor_reads_the_schema_and_a_template_without_one_says_so(an):  # noqa: F811
    schema = an.get(f"/api/template-videos/templates/{KEY}/schema").json()
    assert schema["properties"]["product"]["maxLength"] == 11
    assert an.get(f"/api/template-videos/templates/{mat_cat.TEMPLATE_KEY}/schema").status_code == 404
    assert an.get("/api/template-videos/templates/nope/schema").status_code == 422


def test_a_template_that_does_not_exist_is_refused_on_create(an, topic):  # noqa: F811
    refused = an.post("/api/template-videos", json={"template_key": "nope", "topic_id": topic.id, "idea": "x"})
    assert refused.status_code == 422 and "Chưa có mẫu video này" in refused.text


def test_every_registered_template_has_the_names_the_shared_code_calls():
    names = [
        "TEMPLATE_KEY",
        "TEMPLATE_NAME",
        "DESCRIPTION",
        "TAGS",
        "UPLOAD_VOICE",
        "validate",
        "title_of",
        "caption_of",
        "voice_lines",
        "item_count",
        "generate",
        "run_step",
        "remove_leftovers",
        "sample_file",
    ]
    for key, kind in template_kinds.KINDS.items():
        assert kind.TEMPLATE_KEY == key
        assert [name for name in names if not hasattr(kind, name)] == []


# --- the page and MCP's calls ---


def test_a_video_of_this_template_is_made_with_data_read_back_and_checked(an, topic):  # noqa: F811
    tv = made(an, topic, script_json=sample())
    assert (tv["template_key"], tv["template_name"], tv["upload_voice"]) == (KEY, huyen_thoai_3d.TEMPLATE_NAME, False)
    assert tv["sentence_count"] == 7 and tv["title"] == "Huyền thoại #01 GTX 1060" and tv["checks"]["errors"] == []
    text = an.get(f"/api/template-videos/{tv['id']}/voice-script.txt").text
    assert text.splitlines() == huyen_thoai_3d.voice_lines(sample())


def test_data_that_fails_the_checks_is_refused_with_the_field_and_the_check_route_uses_the_same(an, topic):  # noqa: F811
    bad = sample()
    bad["product"] = "QUÁ DÀI QUÁ DÀI"
    refused = an.post("/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "script_json": bad})
    assert refused.status_code == 422 and "product" in refused.text
    tv = made(an, topic, idea="GTX 1060")
    report = an.post(f"/api/template-videos/{tv['id']}/check", json={"script_json": bad}).json()
    assert fields(report) == ["product"]
    assert an.put(f"/api/template-videos/{tv['id']}/script", json={"script_json": bad}).status_code == 422
    saved = an.put(f"/api/template-videos/{tv['id']}/script", json={"script_json": sample()}).json()
    assert saved["has_script"] and saved["title"] == "Huyền thoại #01 GTX 1060"


def test_one_voice_file_for_the_whole_video_is_refused_and_so_is_hand_edited_timing(an, topic):  # noqa: F811
    tv_id = made(an, topic, script_json=sample())["id"]
    upload = an.post(f"/api/template-videos/{tv_id}/voice", files={"file": ("v.mp3", b"ID3xxxx", "audio/mpeg")})
    assert upload.status_code == 409 and "từng cảnh" in upload.text
    timing = an.put(f"/api/template-videos/{tv_id}/timing", json={"timing": [[0, 1]] * 7})
    assert timing.status_code == 409
    assert an.post(f"/api/template-videos/{tv_id}/render-final").status_code == 409  # no voice yet
    assert "tạo giọng đọc" in an.post(f"/api/template-videos/{tv_id}/render-final").text


def test_the_voice_cost_counts_one_line_a_scene_and_asking_changes_nothing(an, db, topic):  # noqa: F811
    tv_id = made(an, topic, script_json=sample())["id"]
    cost = an.get(f"/api/template-videos/{tv_id}/cost", params={"voice_id": "vieneu:Hải Đăng"}).json()["voice"]
    lines = huyen_thoai_3d.voice_lines(sample())
    assert (cost["sentences"], cost["to_read"], cost["characters"], cost["free"]) == (
        7,
        7,
        sum(map(len, lines)),
        True,
    )
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).voice_id is None


def test_mcp_makes_a_video_of_this_template_and_refuses_a_voice_file(mcp_client, db):  # noqa: F811
    _, _, tokens, _ = grant(mcp_client, db)
    token = tokens["access_token"]
    result = call(
        mcp_client, token, "template_video_create", topic_id=first_topic(db).id, template_key=KEY, script_json=sample()
    )
    assert not result.get("isError"), result
    tv = payload(result)
    assert (tv["template_key"], tv["sentence_count"], tv["upload_voice"]) == (KEY, 7, False)
    other = call(mcp_client, token, "template_video_create", topic_id=first_topic(db).id, template_key="nope", idea="x")
    assert other.get("isError")
    attach = call(
        mcp_client,
        token,
        "template_video_attach_voice",
        template_video_id=tv["id"],
        voice_url="https://example.com/v.mp3",
    )
    assert attach.get("isError")


# --- the worker's steps, render.mjs faked ---


def fake_render(monkeypatch, tmp_path, layout="[]", given: list[dict] | None = None) -> list[list[str]]:
    """render.mjs faked for every step: the stills (`STILL <s> <file>` lines), the layout check, an MP4 for --out, and the
    voice made by the Studio's service (an 0.5 s tone). Returns each call's arguments; `given` collects the data files."""
    tone = tmp_path / "tone.mp3"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=300:duration=0.5", str(tone)], check=True
    )
    monkeypatch.setattr(mat_cat.tts, "synthesize", lambda *a, **k: tone.read_bytes())
    mp4 = make_mp4(tmp_path, seconds=3)
    calls: list[list[str]] = []

    def fake(args, timeout, on_progress=None, folder=None):
        calls.append(list(args))
        if given is not None:  # the data, and the photo files it names while they still exist
            data = json.loads(Path(args[0]).read_text(encoding="utf-8"))
            photos = [data.get("hero_image"), (data.get("spec_image") or {}).get("src"), data.get("brand_logo")]
            photos += list((data.get("scene_images") or {}).values())
            data["_files"] = {p: Path(p).read_bytes() for p in photos if p and Path(p).is_absolute()}
            given.append(data)
        assert folder == huyen_thoai_3d.tool_dir()  # this template's folder, not Mặt cắt 2D's
        timeline = 'TIMELINE {"duration": 34.5, "scenes": []}'
        if "--check" in args:
            return f"{timeline}\nLAYOUT {layout}", 0
        if "--out" in args:
            Path(args[args.index("--out") + 1]).write_bytes(mp4)
            return f"khung 1/1\n{timeline}", 0
        out = Path(args[args.index("--out-dir") + 1])
        out.mkdir(parents=True, exist_ok=True)
        lines = []
        for n in range(3):
            file = out / f"s{n}.jpg"
            file.write_bytes(b"\xff\xd8x")
            lines.append(f"STILL {n * 5}.5 {file}")
        return "\n".join([*lines, timeline, "LAYOUT []"]), 0

    monkeypatch.setattr(mat_cat, "run_render", fake)
    return calls


def test_the_stills_are_asked_of_the_tool_and_kept_with_the_timeline(an, db, topic, monkeypatch, tmp_path):  # noqa: F811
    calls = fake_render(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    job = run_queued(db, "stills")
    assert job.status == "done", (job.error, job.error_detail)
    assert calls[0][1:3] == ["--stills", "auto"] and "--voice-dir" not in calls[0]  # no voice yet
    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert done["status"] == "stills_ready" and [s["t"] for s in done["stills"]] == [0.5, 5.5, 10.5]
    assert done["timeline"] == {"duration": 34.5, "scenes": [], "layout": []}


def test_the_voice_is_one_line_a_scene_kept_for_the_final_render_and_read_again_for_free(  # noqa: F811
    an, db, topic, monkeypatch, tmp_path
):
    calls = fake_render(monkeypatch, tmp_path)
    heard: list[str] = []
    real = mat_cat.tts.synthesize

    def listen(text, *args, **kwargs):
        heard.append(text)
        return real(text, *args, **kwargs)

    monkeypatch.setattr(mat_cat.tts, "synthesize", listen)
    tv_id = made(an, topic, script_json=sample())["id"]
    assert an.post(f"/api/template-videos/{tv_id}/generate-voice").status_code == 202
    job = run_queued(db, "voice")
    assert job.status == "done", (job.error, job.error_detail)
    assert heard == huyen_thoai_3d.voice_lines(sample()) and calls == []  # the voice step never starts the renderer
    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert done["has_voice"] and done["timing"] is None
    assert [t["scene"] for t in done["scene_voice"]] == list(huyen_thoai_3d.SCENES)
    assert all(t["seconds"] == pytest.approx(0.5, abs=0.1) for t in done["scene_voice"])
    again = an.get(f"/api/template-videos/{tv_id}/cost").json()["voice"]
    assert again["to_read"] == 0  # every line is already read by this voice at this speed: nothing is paid twice


def test_the_final_render_checks_the_layout_first_and_gives_the_tool_the_voice_folder(  # noqa: F811
    an, db, topic, monkeypatch, tmp_path
):
    blocking = json.dumps([{"scene": "hook", "level": "blocking", "issue": "chữ ra ngoài vùng an toàn", "text": "ABC"}])
    calls = fake_render(monkeypatch, tmp_path, layout=blocking)
    tv_id = made(an, topic, script_json=sample())["id"]
    an.post(f"/api/template-videos/{tv_id}/generate-voice")
    assert run_queued(db, "voice").status == "done"
    an.post(f"/api/template-videos/{tv_id}/render-final")
    failed = run_queued(db, "final")
    assert failed.status == "failed"
    db.expire_all()
    stopped = an.get(f"/api/template-videos/{tv_id}").json()
    assert stopped["status"] == "failed" and "Bố cục chưa qua kiểm tra" in stopped["error"]
    assert "ABC" in stopped["renders"][0]["log"] and not any("--out" in c for c in calls)  # nothing was rendered
    calls = fake_render(monkeypatch, tmp_path)
    assert an.post(f"/api/template-videos/{tv_id}/render-final").status_code == 202
    assert run_queued(db, "final").status == "done"
    assert calls[0][1] == "--check" and "--voice-dir" in calls[0] and "--voice-dir" in calls[1]
    db.expire_all()
    assert an.get(f"/api/template-videos/{tv_id}").json()["status"] == "final_ready"


def test_the_draft_is_the_small_render_without_the_voice(an, db, topic, monkeypatch, tmp_path):  # noqa: F811
    calls = fake_render(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    assert an.post(f"/api/template-videos/{tv_id}/render").status_code == 202
    assert run_queued(db, "draft").status == "done"
    assert "--scale" in calls[0] and "--voice-dir" not in calls[0]
    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert done["status"] == "rendered" and done["draft_url"]


def test_auto_mode_runs_the_idea_to_cho_duyet_with_the_episodes_caption(an, db, topic, monkeypatch, tmp_path):  # noqa: F811
    calls = fake_render(monkeypatch, tmp_path)
    made_one = made(an, topic, idea="GTX 1060", auto=True, voice_id="vieneu:Hải Đăng")
    assert (made_one["auto"], made_one["status"]) == (True, "script_running")
    prompts: list[str] = []

    def ai(prompt, label):
        prompts.append(prompt)
        return json.dumps(sample())

    for step in ("script", "stills", "voice", "final"):
        job = run_queued(db, step, ai)
        assert job.status == "done", (step, job.error, job.error_detail)
    assert len(prompts) == 1 and "GTX 1060" in prompts[0] and "ĐÚNG MỘT object JSON" in prompts[0]
    assert db.scalar(select(Job).where(Job.kind == mat_cat.JOB_KIND, Job.status == "queued")) is None
    assert [c[1] for c in calls if "--out" not in c][:2] == ["--stills", "--check"]
    db.expire_all()
    done = an.get(f"/api/template-videos/{made_one['id']}").json()
    assert (done["status"], done["auto"], done["draft_url"]) == ("published", False, None)
    video = db.get(Video, done["video_id"])
    assert video.review_status == "pending_review" and video.name == "Huyền thoại #01 GTX 1060"
    assert video.caption == huyen_thoai_3d.caption_of(sample())
    assert f"{huyen_thoai_3d.TEMPLATE_NAME} #{made_one['id']}" in video.upload_note


def test_auto_mode_stops_where_the_ais_data_fails_the_checks_and_says_why(an, db, topic):  # noqa: F811
    bad = sample()
    bad["specs"][0]["anchor"] = "fan_m"  # a card of two fans has no middle fan
    tv_id = made(an, topic, idea="GTX 1060", auto=True)["id"]
    assert run_queued(db, "script", lambda prompt, label: json.dumps(bad)).status == "done"
    assert db.scalar(select(Job).where(Job.kind == mat_cat.JOB_KIND, Job.status == "queued")) is None
    db.expire_all()
    stopped = an.get(f"/api/template-videos/{tv_id}").json()
    assert stopped["status"] == "failed" and stopped["error"].startswith("Chế độ Tự động dừng ở bước kịch bản")
    assert "fan_m" in stopped["error"] and stopped["script_json"]["specs"][0]["anchor"] == "fan_m"  # kept to fix


def test_a_failed_step_marks_only_its_own_video_failed(an, db, topic, monkeypatch):  # noqa: F811
    one = made(an, topic, script_json=sample())["id"]
    other = made(an, topic, script_json=sample())["id"]
    an.post(f"/api/template-videos/{one}/stills")
    monkeypatch.setattr(mat_cat, "run_render", lambda *a, **k: ("Lỗi giả: Chrome không mở được", 1))
    assert run_queued(db, "stills").status == "failed"
    db.expire_all()
    assert an.get(f"/api/template-videos/{one}").json()["status"] == "failed"
    assert an.get(f"/api/template-videos/{other}").json()["status"] == "draft"


def test_the_tool_folder_is_found_with_its_page_and_sample(monkeypatch):
    folder = huyen_thoai_3d.tool_dir()
    assert (folder / "render.mjs").is_file() and (folder / "huyen_thoai.html").is_file()
    monkeypatch.setenv("HT3D_DIR", str(folder / "elsewhere"))
    assert huyen_thoai_3d.tool_dir() == folder / "elsewhere"


def test_the_picker_names_the_default_group_and_build_modes_of_a_template(an):  # noqa: F811
    items = {item["key"]: item for item in an.get("/api/template-videos/templates").json()["items"]}
    assert items[mat_cat.TEMPLATE_KEY]["default_topic_name"] == mat_cat.DEFAULT_TOPIC
    assert items[KEY]["default_topic_name"] is None
    assert items[KEY]["build_modes"] == ["ai", "code"]


def test_a_video_keeps_how_it_was_built(an, topic):  # noqa: F811
    for mode in (None, "ai", "code"):
        body = {"template_key": KEY, "topic_id": topic.id, "idea": "GTX 1060"} | ({"build_mode": mode} if mode else {})
        made = an.post("/api/template-videos", json=body)
        assert made.status_code == 201 and made.json()["build_mode"] == (mode or "ai")
    wrong = {"template_key": KEY, "topic_id": topic.id, "idea": "x", "build_mode": "zz"}
    assert an.post("/api/template-videos", json=wrong).status_code == 422


# --- the episode's own product photos (hero_image, spec_image) ---


def cutout_png(size=(90, 60)) -> bytes:
    """A PNG with an alpha channel and a clear background: a product photo with its background taken away."""
    import io

    from PIL import Image

    picture = Image.new("RGBA", size, (0, 0, 0, 0))
    picture.paste((200, 30, 40, 255), (20, 15, 70, 45))
    buffer = io.BytesIO()
    picture.save(buffer, "PNG")
    return buffer.getvalue()


def library_photo(db, me, storage, data: bytes, name="card.png") -> int:
    from reels_api.models import MediaItem

    storage.save_bytes(f"media/{name}", data)
    item = MediaItem(kind="photo", name=name, folder="", storage_key=f"media/{name}", created_by_id=me.id)
    db.add(item)
    db.commit()
    return item.id


def test_a_png_without_an_alpha_channel_or_a_photo_that_is_not_a_png_is_not_a_cutout():
    from conftest import photo_bytes

    assert huyen_thoai_3d.png_problem(cutout_png()) is None
    assert "alpha" in huyen_thoai_3d.png_problem(photo_bytes(kind="PNG"))
    assert huyen_thoai_3d.png_problem(photo_bytes()) == "Ảnh không phải file PNG"


def test_the_sample_shows_its_own_photos_and_the_ai_is_never_given_them(topic):  # noqa: F811
    data = sample()
    assert data["hero_image"] == "data/gtx1060_hop.png" and data["spec_image"]["src"].startswith("data/")
    for ref in (data["hero_image"], data["spec_image"]["src"]):
        assert huyen_thoai_3d.png_problem((huyen_thoai_3d.tool_dir() / ref).read_bytes()) is None
    written = huyen_thoai_3d.prompt(topic, "GTX 970")
    assert "gtx1060_hop" not in written and "gtx1060_mat_truoc" not in written and "hero_image" in written


@pytest.mark.parametrize(
    ("change", "field", "code"),
    [
        (lambda d: d.update(hero_image="C:/anh/card.png"), "hero_image", "image"),
        (lambda d: d["spec_image"].update(src="data/../../secret.png"), "spec_image.src", "image"),
        (lambda d: d["spec_image"]["anchors"].update(fan_l=[120, 40]), "spec_image.anchors.fan_l[0]", "range"),
        (lambda d: d["spec_image"]["anchors"].update(pcie=[40]), "spec_image.anchors.pcie", "too_few"),
        (lambda d: d["spec_image"].pop("src"), "spec_image.src", "missing"),
        (lambda d: d.update(scene_images={"launch": "C:/anh/hop.png"}), "scene_images.launch", "image"),
        (lambda d: d.update(scene_images={"today": 5}), "scene_images.today", "type"),
    ],
)
def test_a_photo_is_one_kept_for_the_video_or_a_sample_and_its_anchors_are_percents(change, field, code):
    data = sample()
    change(data)
    assert (field, code) in [(i["keyword"], i["code"]) for i in huyen_thoai_3d.validate(data, [])["errors"]]


def test_a_cutout_from_the_library_is_copied_for_the_video_and_shown_back(an, db, me, storage, topic):  # noqa: F811
    tv_id = made(an, topic, script_json=sample())["id"]
    media_id = library_photo(db, me, storage, cutout_png())
    kept = an.post(f"/api/template-videos/{tv_id}/images", json={"media_id": media_id})
    assert kept.status_code == 200, kept.text
    ref = kept.json()["ref"]
    assert ref.startswith("storage:template-videos/") and storage.exists(ref.removeprefix("storage:"))
    shown = an.get(f"/api/template-videos/{tv_id}/image", params={"ref": ref})
    assert shown.status_code == 200 and shown.headers["content-type"] == "image/png"
    assert shown.content == cutout_png()
    sample_shown = an.get(f"/api/template-videos/{tv_id}/image", params={"ref": "data/gtx1060_hop.png"})
    assert sample_shown.status_code == 200
    data = sample()
    data["hero_image"] = ref
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": data}).status_code == 200
    for other in ("storage:media/card.png", "data/gtx1060.json", "media/poster.jpg", "../huyen_thoai.html"):
        assert an.get(f"/api/template-videos/{tv_id}/image", params={"ref": other}).status_code == 404


def test_a_photo_with_its_background_or_a_clip_is_refused_with_why(an, db, me, storage, topic):  # noqa: F811
    from conftest import photo_bytes

    tv_id = made(an, topic, script_json=sample())["id"]
    opaque = library_photo(db, me, storage, photo_bytes(kind="PNG"), "opaque.png")
    refused = an.post(f"/api/template-videos/{tv_id}/images", json={"media_id": opaque})
    assert refused.status_code == 400 and "nền trong" in refused.json()["message"]
    assert an.post(f"/api/template-videos/{tv_id}/images", json={"media_id": 99999}).status_code == 404


def test_the_render_gets_the_videos_own_photo_as_a_file_and_stops_when_it_is_gone(
    an, db, me, storage, topic, monkeypatch, tmp_path
):  # noqa: F811
    seen: list[dict] = []
    fake_render(monkeypatch, tmp_path, given=seen)
    tv_id = made(an, topic, script_json=sample())["id"]
    ref = an.post(
        f"/api/template-videos/{tv_id}/images", json={"media_id": library_photo(db, me, storage, cutout_png())}
    ).json()["ref"]
    data = sample()
    data["spec_image"]["src"] = ref
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": data}).status_code == 200
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    assert run_queued(db, "stills").status == "done"
    given = Path(seen[0]["spec_image"]["src"])
    assert given.is_absolute() and seen[0]["_files"][str(given)] == cutout_png()
    assert seen[0]["hero_image"] == "data/gtx1060_hop.png"  # the tool's own sample photo is found by the tool

    storage.delete(ref.removeprefix("storage:"))
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    failed = run_queued(db, "stills")
    assert failed.status == "failed" and "Ảnh mặt trước" in failed.error


# --- a photo in place of the 3D card in the other scenes (scene_images) ---


def test_each_other_scene_may_have_its_own_photo_and_the_ai_leaves_them_to_the_member(topic):  # noqa: F811
    data = sample()
    data["scene_images"] = {"launch": "data/gtx1060_hop.png", "today": "data/gtx1060_mat_truoc.png"}
    assert huyen_thoai_3d.validate(data, [])["errors"] == []
    data["scene_images"] = {}  # none: every scene keeps the 3D card
    assert huyen_thoai_3d.validate(data, [])["errors"] == []
    written = huyen_thoai_3d.prompt(topic, "GTX 970")
    assert '"scene_images"' in written and "Kho tư liệu" in written
    assert set(huyen_thoai_3d.schema()["properties"]["scene_images"]["properties"]) == {
        "launch",
        "compare",
        "big_stat",
        "today",
    }


def test_a_scene_photo_is_not_checked_for_banned_words():
    data = sample()
    data["scene_images"] = {"compare": "data/gtx1060_hop.png"}
    assert huyen_thoai_3d.validate(data, ["hop"])["errors"] == []


def test_the_render_gets_each_scene_photo_as_a_file_and_names_the_scene_when_one_is_gone(
    an, db, me, storage, topic, monkeypatch, tmp_path
):  # noqa: F811
    seen: list[dict] = []
    fake_render(monkeypatch, tmp_path, given=seen)
    tv_id = made(an, topic, script_json=sample())["id"]
    box = an.post(
        f"/api/template-videos/{tv_id}/images", json={"media_id": library_photo(db, me, storage, cutout_png())}
    ).json()["ref"]
    front = an.post(
        f"/api/template-videos/{tv_id}/images",
        json={"media_id": library_photo(db, me, storage, cutout_png((60, 90)), "front.png")},
    ).json()["ref"]
    data = sample()
    data["scene_images"] = {"compare": box, "big_stat": front, "today": "data/gtx1060_mat_truoc.png"}
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": data}).status_code == 200
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    assert run_queued(db, "stills").status == "done"
    given = seen[0]["scene_images"]
    assert set(given) == {"compare", "big_stat", "today"}  # launch has none: it keeps the 3D card
    assert seen[0]["_files"][given["compare"]] == cutout_png()
    assert seen[0]["_files"][given["big_stat"]] == cutout_png((60, 90))
    assert given["today"] == "data/gtx1060_mat_truoc.png"  # the tool's own sample photo is found by the tool

    storage.delete(front.removeprefix("storage:"))
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    failed = run_queued(db, "stills")
    assert failed.status == "failed" and "Ảnh cảnh Số liệu lớn" in failed.error


# --- the corner logo is the series' real brand logo, never a stand-in ---


def test_the_render_gets_the_series_brand_badge_and_none_when_it_has_no_logo(
    an, db, me, storage, topic, monkeypatch, tmp_path
):  # noqa: F811
    seen: list[dict] = []
    fake_render(monkeypatch, tmp_path, given=seen)
    tv_id = made(an, topic, script_json=sample())["id"]
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    assert run_queued(db, "stills").status == "done"
    assert "brand_logo" not in seen[0]  # no brand, no logo: nothing is drawn in its place

    brand = Brand(id=PC_NEON["brand_id"], name="Kênh thật", slug="kenh-that", owner_id=me.id)
    db.add(brand)
    db.commit()
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    assert run_queued(db, "stills").status == "done"
    assert "brand_logo" not in seen[1]  # a brand without a logo file is the same

    brand.logo_badge_path = "brands/9/badge-x.png"
    storage.save_bytes(brand.logo_badge_path, cutout_png((58, 58)))
    db.commit()
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    assert run_queued(db, "stills").status == "done"
    given = seen[2]["brand_logo"]
    assert Path(given).is_absolute() and seen[2]["_files"][given] == cutout_png((58, 58))
