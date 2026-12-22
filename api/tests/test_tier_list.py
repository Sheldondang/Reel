""" "Video mẫu" › "Tier list": the data's checks (the score and tier are worked out by code, never typed), the style `auto`
takes, the picker, the steps through a faked render.mjs and the page's real layout check when Chrome is there
(docs/decisions/2026-12-22-tier-list-template.md). Huyền thoại 3D's tests keep passing: both share the table, the queue and
the routes."""

import copy
import json
import shutil
import subprocess
from pathlib import Path

import pytest
from test_huyen_thoai_3d import cutout_png, library_photo
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)
from test_upload_mp4 import make_mp4

from reels_api import mat_cat, template_kinds, tier_list
from reels_api.models import Video

KEY = tier_list.TEMPLATE_KEY
TOOL = tier_list.tool_dir()
STYLES = tier_list.styles_dir()


def data(name: str = tier_list.EXAMPLE) -> dict:
    return json.loads((TOOL / "data" / name).read_text(encoding="utf-8"))


def sample() -> dict:
    return data()


def longest() -> dict:
    return data("vga-dai-nhat.json")


def errors_of(report: dict) -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in report["errors"]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post("/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, **body})
    assert response.status_code == 201, response.text
    return response.json()


# --- the score and the tier ---


@pytest.mark.parametrize(
    ("score", "tier"),
    [
        (100, "S"),
        (75, "S"),
        (74.5, "A"),
        (60, "A"),
        (59.5, "B"),
        (50, "B"),
        (49.5, "C"),
        (35, "C"),
        (34.5, "D"),
        (0, "D"),
    ],
)
def test_a_score_belongs_to_the_tier_the_brief_names(score, tier):
    assert tier_list.tier_for(score) == tier


def test_a_criterion_counts_full_half_or_nothing_of_its_weight():
    rubric = [{"name": str(n), "weight": w} for n, w in enumerate([40, 20, 15, 15, 10])]
    item = {"criteria": [{"level": lv} for lv in ("good", "ok", "bad", "good", "ok")]}
    assert tier_list.score_of(item, rubric) == 40 + 10 + 0 + 15 + 5


def test_the_sample_episode_scores_as_the_demo_ranked_it():
    script = sample()
    scores = [tier_list.score_of(i, script["rubric"]) for i in script["items"]]
    assert scores == [27.5, 47.5, 67.5, 45, 80]
    assert [tier_list.tier_for(s) for s in scores] == [i["tier"] for i in script["items"]]


# --- the data's checks ---


def test_the_sample_and_the_longest_episode_pass_the_checks():
    for script in (sample(), longest()):
        report = tier_list.validate(script, [])
        assert report["errors"] == [] and report["warnings"] == []
    assert len(longest()["items"]) == 7 and max(len(i["name"]) for i in longest()["items"]) == 24


def test_empty_optional_fields_are_as_good_as_missing_ones():
    script = sample()
    assert script["items"][0]["image"] is None  # the sample says `null`, as a form does
    assert tier_list.validate(script, [])["errors"] == []


def _swap_tier(d):
    d["items"][0]["tier"] = "A"


def _no_source(d):
    d["items"][1]["source"] = ""


def _three_s(d):
    for item in d["items"][:3]:
        item["criteria"] = copy.deepcopy(d["items"][4]["criteria"])
        item["tier"] = "S"
    d["items"].append(copy.deepcopy(d["items"][4]))
    d["voice"].insert(1, d["voice"][1])


def _no_low(d):
    d["items"][0]["criteria"] = copy.deepcopy(d["items"][4]["criteria"])
    d["items"][0]["tier"] = "S"
    for n in (1, 3):
        d["items"][n]["criteria"] = copy.deepcopy(d["items"][2]["criteria"])
        d["items"][n]["tier"] = "A"


def _last_a(d):
    d["items"][4], d["items"][2] = d["items"][2], d["items"][4]


def _low_without_bad(d):
    # 5060 Ti 16GB is C because its first criterion is bad; made ok it scores 52.5 (B), so give it a bad one elsewhere
    item = d["items"][1]
    item["criteria"][0]["level"] = "ok"
    item["criteria"][1]["level"] = "ok"
    item["criteria"][2]["level"] = "ok"
    item["criteria"][3]["level"] = "ok"
    item["criteria"][4]["level"] = "ok"
    item["tier"] = tier_list.tier_for(tier_list.score_of(item, d["rubric"]))


def _weights(d):
    d["rubric"][0]["weight"] = 35


def _tiers(d):
    d["tiers"][4]["key"] = "C"


def _voice_short(d):
    d["voice"].pop()


def _voice_long_item(d):
    d["voice"][2] = "x" * 151


def _image_path(d):
    d["items"][0]["image"] = "C:/anh/card.png"


def _banned(d):
    d["items"][0]["reason"] = "Hàng dỏm"


@pytest.mark.parametrize(
    ("change", "field", "code"),
    [
        (_swap_tier, "items[0].tier", "tier_mismatch"),
        (_no_source, "items[1].source", "too_short"),
        (_three_s, "items", "row_full"),
        (_no_low, "items", "needs_low"),
        (_last_a, "items[4].tier", "last_is_s"),
        (_weights, "rubric", "weights"),
        (_tiers, "tiers", "tiers"),
        (_voice_short, "voice", "voice_count"),
        (_voice_long_item, "voice[2]", "voice_long"),
        (_image_path, "items[0].image", "image"),
        (lambda d: d.update(sources=[]), "sources", "too_few"),
        (lambda d: d["items"].__delitem__(slice(4, None)), "items", "too_few"),
        (
            lambda d: d["items"][0].update(name="Một cái tên rất dài hơn hai mươi bốn ký tự"),
            "items[0].name",
            "too_long",
        ),
        (lambda d: d["rubric"].pop(), "rubric", "too_few"),
        (lambda d: d["items"][2]["criteria"][1].update(level="great"), "items[2].criteria[1].level", "enum"),
        (lambda d: d.update(hook_text="x" * 41), "hook_text", "too_long"),
    ],
)
def test_data_that_breaks_a_rule_is_refused_and_names_the_field(change, field, code):
    script = sample()
    change(script)
    report = tier_list.validate(script, [])
    assert (field, code) in errors_of(report), report["errors"]


def test_the_voice_limits_are_the_new_ones_and_a_short_item_line_only_warns():
    script = sample()
    script["voice"][0] = "x" * 180
    script["voice"][1] = "y" * 150
    script["voice"][-2] = "z" * 180
    script["voice"][-1] = "w" * 180
    report = tier_list.validate(script, [])
    assert report["errors"] == []
    script["voice"][1] = "y" * 151
    script["voice"][0] = "x" * 181
    assert {i["keyword"] for i in tier_list.validate(script, [])["errors"]} == {"voice[0]", "voice[1]"}
    script = sample()
    script["voice"][2] = "Ngắn quá"
    report = tier_list.validate(script, [])
    assert report["errors"] == [] and [(i["keyword"], i["code"]) for i in report["warnings"]] == [
        ("voice[2]", "voice_short")
    ]


def test_seven_items_are_the_most_and_the_estimate_warns_above_eighty_seconds():
    assert len(longest()["items"]) == 7 and 50 <= tier_list.validate(sample(), [])["seconds"] <= 65
    assert tier_list.validate(longest(), [])["seconds"] <= 80
    script = longest()
    script["items"].append(copy.deepcopy(script["items"][-1]))
    script["voice"].insert(-2, script["voice"][2])
    assert ("items", "too_many") in errors_of(tier_list.validate(script, []))
    slow = longest()
    slow["voice"] = [" ".join(["lời"] * 36) if 0 < n < 8 else v for n, v in enumerate(slow["voice"])]
    report = tier_list.validate(slow, [])
    assert [i["code"] for i in report["warnings"]].count("too_long") == 1 and report["seconds"] > 80


def test_a_low_item_needs_a_bad_criterion():
    script = sample()
    item = script["items"][1]  # C, with one bad criterion
    for criterion in item["criteria"]:
        criterion["level"] = "ok"
    # 47.5 → 50: B. Written as C it is also a mismatch; the missing bad criterion is the second error
    item["tier"] = "C"
    assert "low_needs_bad" in [i["code"] for i in tier_list.validate(script, [])["errors"]]


def test_the_tier_is_never_corrected_for_the_member():
    script = sample()
    script["items"][2]["tier"] = "S"
    tier_list.validate(script, [])
    assert script["items"][2]["tier"] == "S"
    message = next(i["message"] for i in tier_list.validate(script, [])["errors"] if i["code"] == "tier_mismatch")
    assert "67.5" in message and "A" in message and "S" in message and "không tự sửa" in message


def test_errors_name_the_field_in_words_the_member_reads():
    script = sample()
    script["items"][2]["criteria"][0]["fact"] = "x" * 40
    message = tier_list.validate(script, [])["errors"][0]["message"]
    assert message.startswith("Món 3 › Tiêu chí 1 › Dữ kiện (items[2].criteria[0].fact)")


def test_the_board_shows_each_items_score_and_whether_its_tier_agrees():
    script = sample()
    script["items"][0]["tier"] = "B"
    shown = tier_list.board(script)
    assert shown["items"][0] == {"score": 27.5, "tier": "D", "written": "B"}
    assert shown["style"] == "judge"


# --- the style `auto` takes ---


def test_auto_takes_judge_with_two_low_items_and_tier_otherwise():
    script = sample()
    script["style_pack"] = "auto"
    assert tier_list.chosen_style(script) == "judge"  # D, C and C
    script["items"][0]["tier"] = "B"
    script["items"][3]["tier"] = "B"
    assert tier_list.chosen_style(script) == "tier"  # one C left
    script["style_pack"] = "judge"
    assert tier_list.chosen_style(script) == "judge"  # a style written in the data is kept


def test_a_scene_is_as_long_as_the_demos_pace_and_grows_with_its_voice():
    script = sample()
    script["style_pack"] = "tier"
    keys = tier_list.scene_keys(script)
    assert keys == ["hook", "item1", "item2", "item3", "item4", "item5", "board", "poll"]
    bare = {**script, "voice": []}
    assert tier_list.scene_seconds(bare) == [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 2.6, 2.0]
    judge = {**bare, "style_pack": "judge"}
    assert tier_list.scene_seconds(judge)[1] == 3.7
    assert tier_list.scene_seconds(script, {"item1": 6.0})[1] == pytest.approx(6.6)


# --- the library and the picker ---


def test_the_template_offers_exactly_the_styles_approved_for_it():
    library = json.loads((STYLES / "templates.json").read_text(encoding="utf-8"))
    packs = tier_list.schema()["properties"]["style_pack"]["enum"]
    assert packs == [*library["templates"][KEY], "auto"]
    for name in library["templates"][KEY]:
        assert library["labels"].get(name) and (STYLES / "styles" / name / "style.js").is_file()


def test_each_style_keeps_the_scene_lengths_the_api_estimates_with(tmp_path):
    script = tmp_path / "base.mjs"
    script.write_text(
        "import { pathToFileURL } from 'node:url';\n"
        "const out = {};\n"
        "for (const name of ['tier', 'judge']) out[name] = (await import(pathToFileURL(process.argv[2] + '/styles/' + name + '/style.js').href)).default.tierBoard.base;\n"
        "process.stdout.write(JSON.stringify(out));\n",
        encoding="utf-8",
    )
    done = subprocess.run(
        [shutil.which("node") or "node", str(script), str(STYLES)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    assert json.loads(done.stdout) == tier_list.BASE


def test_the_template_is_in_the_picker_and_the_schema_is_served(an):  # noqa: F811
    assert KEY in template_kinds.KINDS
    catalog = an.get("/api/template-videos/templates").json()["items"]
    assert KEY in [c["key"] for c in catalog]
    served = an.get(f"/api/template-videos/templates/{KEY}/schema").json()
    assert served["properties"]["items"]["maxItems"] == 7


def test_a_render_machine_gets_the_tool_and_the_style_library():
    names = {name for name, _ in tier_list.tool_files()}
    assert {"render.mjs", "tier_list.html", "schema.json", "video-styles/core/tier_board.js"} <= names
    assert "video-styles/styles/judge/style.js" in names and "sfx/stamp.wav" in names


# --- the AI writes the data ---


def test_the_ai_prompt_carries_the_rules_the_checks_enforce_and_the_sample_without_photos(topic):  # noqa: F811
    text = tier_list.prompt(topic, "VGA 15–20 triệu")
    assert "S từ 75, A 60–74, B 50–59, C 35–49, D dưới 35" in text and "VGA 15–20 triệu" in text
    assert "RTX 5060 Ti 16GB" in text and '"image"' not in text.split("Tập mẫu đầy đủ")[1]


# --- the worker's steps, render.mjs faked ---


def fake_render(monkeypatch, tmp_path, layout="[]", given: list[dict] | None = None) -> list[list[str]]:
    tone = tmp_path / "tone.mp3"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=300:duration=0.5", str(tone)], check=True
    )
    monkeypatch.setattr(mat_cat.tts, "synthesize", lambda *a, **k: tone.read_bytes())
    mp4 = make_mp4(tmp_path, seconds=3)
    calls: list[list[str]] = []

    def fake(args, timeout, on_progress=None, folder=None):
        calls.append(list(args))
        if given is not None:
            script = json.loads(Path(args[0]).read_text(encoding="utf-8"))
            files = [i.get("image") for i in script["items"]] + [script.get("brand_logo")]
            script["_files"] = {p: Path(p).read_bytes() for p in files if p and Path(p).is_absolute()}
            given.append(script)
        assert folder == TOOL  # this template's folder, not Huyền thoại's
        timeline = 'TIMELINE {"total": 26.1, "scenes": []}'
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


def test_the_stills_are_asked_of_this_tool_and_kept(an, db, topic, monkeypatch, tmp_path):  # noqa: F811
    calls = fake_render(monkeypatch, tmp_path)
    tv_id = made(an, topic, script_json=sample())["id"]
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    job = run_queued(db, "stills")
    assert job.status == "done", (job.error, job.error_detail)
    assert calls[0][1:3] == ["--stills", "auto"]
    db.expire_all()
    assert an.get(f"/api/template-videos/{tv_id}").json()["status"] == "stills_ready"


def test_the_voice_reads_one_line_a_scene_named_hook_items_board_poll(an, db, topic, monkeypatch, tmp_path):  # noqa: F811
    fake_render(monkeypatch, tmp_path)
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
    assert heard == sample()["voice"]
    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert [t["scene"] for t in done["scene_voice"]] == tier_list.scene_keys(sample())
    assert done["sentence_count"] == 8


def test_the_final_render_checks_the_layout_first_then_renders_with_the_voice(an, db, topic, monkeypatch, tmp_path):  # noqa: F811
    blocking = json.dumps([{"scene": "item2", "level": "blocking", "issue": "Chữ tràn khung", "text": "ABC"}])
    calls = fake_render(monkeypatch, tmp_path, layout=blocking)
    tv_id = made(an, topic, script_json=sample())["id"]
    an.post(f"/api/template-videos/{tv_id}/generate-voice")
    assert run_queued(db, "voice").status == "done"
    an.post(f"/api/template-videos/{tv_id}/render-final")
    assert run_queued(db, "final").status == "failed"
    assert not any("--out" in c for c in calls)
    calls = fake_render(monkeypatch, tmp_path)
    an.post(f"/api/template-videos/{tv_id}/render-final")
    assert run_queued(db, "final").status == "done"
    assert calls[0][1] == "--check" and "--voice-dir" in calls[1]
    db.expire_all()
    assert an.get(f"/api/template-videos/{tv_id}").json()["status"] == "final_ready"


def test_data_that_fails_the_checks_is_refused_on_saving_so_it_never_reaches_the_renderer(an, topic):  # noqa: F811
    script = sample()
    script["items"][0]["tier"] = "A"
    refused = an.post("/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "script_json": script})
    assert refused.status_code == 422 and "điểm 27.5 thuộc hạng D" in refused.text
    tv_id = made(an, topic, script_json=sample())["id"]
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": script}).status_code == 422
    report = an.post(f"/api/template-videos/{tv_id}/check", json={"script_json": script}).json()
    assert errors_of(report)[0] == ("items[0].tier", "tier_mismatch")


def test_an_items_photo_is_kept_for_the_video_and_handed_to_the_tool_as_a_file(  # noqa: F811
    an, db, me, storage, topic, monkeypatch, tmp_path
):
    seen: list[dict] = []
    fake_render(monkeypatch, tmp_path, given=seen)
    tv_id = made(an, topic, script_json=sample())["id"]
    media = library_photo(db, me, storage, cutout_png(), "rx9070.png")
    kept = an.post(f"/api/template-videos/{tv_id}/images", json={"media_id": media})
    assert kept.status_code == 200, kept.text
    ref = kept.json()["ref"]
    assert an.get(f"/api/template-videos/{tv_id}/image", params={"ref": ref}).content == cutout_png()
    script = sample()
    script["items"][4]["image"] = ref
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": script}).status_code == 200
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    assert run_queued(db, "stills").status == "done"
    given = seen[0]["items"][4]["image"]
    assert Path(given).is_absolute() and seen[0]["_files"][given] == cutout_png()
    assert "image" not in seen[0]["items"][0]  # an item without a photo is drawn by the tool
    storage.delete(ref.removeprefix("storage:"))
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    failed = run_queued(db, "stills")
    assert failed.status == "failed" and "RX 9070 16GB" in failed.error


def test_auto_mode_runs_the_idea_to_cho_duyet_with_the_episodes_caption(an, db, topic, monkeypatch, tmp_path):  # noqa: F811
    fake_render(monkeypatch, tmp_path)
    made_one = made(an, topic, idea="VGA 15–20 triệu", auto=True)
    assert (made_one["auto"], made_one["status"]) == (True, "script_running")
    prompts: list[str] = []

    def ai(prompt, label):
        prompts.append(prompt)
        return json.dumps(sample())

    for step in ("script", "stills", "voice", "final"):
        job = run_queued(db, step, ai)
        assert job.status == "done", (step, job.error, job.error_detail)
    assert len(prompts) == 1 and "VGA 15–20 triệu" in prompts[0] and "ĐÚNG MỘT object JSON" in prompts[0]
    db.expire_all()
    done = an.get(f"/api/template-videos/{made_one['id']}").json()
    assert (done["status"], done["auto"]) == ("published", False)
    video = db.get(Video, done["video_id"])
    assert video.review_status == "pending_review" and "TIER LIST #01" in video.name
    assert video.caption == tier_list.caption_of(sample())


# --- the real page (needs Chrome and the tool's node_modules; the worker image runs the same check at build) ---

CHROME = [
    Path(p)
    for p in ("C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/usr/bin/chromium")
]
READY = (
    shutil.which("node") and (TOOL / "node_modules" / "playwright-core").is_dir() and any(p.exists() for p in CHROME)
)


@pytest.mark.skipif(not READY, reason="needs Node, playwright-core in tools/video-tier-list and Chrome")
@pytest.mark.parametrize("style", ["tier", "judge"])
@pytest.mark.parametrize("name", ["vga-15-20tr.json", "vga-dai-nhat.json"])
def test_the_page_draws_both_styles_of_both_episodes_with_no_blocking_layout_issue(name, style):
    done = subprocess.run(
        ["node", "render.mjs", f"data/{name}", "--check", "--preview-style", style],
        cwd=TOOL,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=170,
    )
    assert done.returncode == 0, done.stderr
    layout = json.loads(
        next(line for line in done.stdout.splitlines() if line.startswith("LAYOUT ")).removeprefix("LAYOUT ")
    )
    assert [i for i in layout if i["level"] == "blocking"] == []
    assert f"({style})" in done.stdout


def test_an_item_scene_is_paced_by_its_length_so_it_never_stands_still(tmp_path):
    # With a 7 s voice line the animation is spread over the whole scene (the base 3 / 3.7 s only is the shortest it takes).
    script = tmp_path / "plan.mjs"
    script.write_text(
        "import { pathToFileURL } from 'node:url';\n"
        "const out = {};\n"
        "for (const name of ['tier', 'judge']) out[name] = (await import(pathToFileURL(process.argv[2] + '/styles/' + name + '/style.js').href)).default.tierBoard.params.item.plan(7);\n"
        "process.stdout.write(JSON.stringify(out));\n",
        encoding="utf-8",
    )
    done = subprocess.run(
        [shutil.which("node") or "node", str(script), str(STYLES)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    plans = json.loads(done.stdout)
    judge, tier = plans["judge"], plans["tier"]
    assert [round(c / 7, 2) for c in judge["crit"]] == [0.15, 0.27, 0.39, 0.51, 0.63]  # spread over 15-75%
    assert judge["count"] == [5.25, 5.95] and judge["fly"] == [6.3, 7] and round(judge["stamp"][0] / 7, 2) == 0.85
    assert round(tier["reason"] / 7, 2) == 0.3 and round(tier["stamp"][0] / 7, 2) == 0.8 and tier["fly"] == [5.95, 7]


@pytest.mark.skipif(not READY, reason="needs Node, playwright-core in tools/video-tier-list and Chrome")
def test_the_tool_mixes_a_scene_voice_into_the_sound(tmp_path):
    # The final render's voice path once crashed (`LEAD` undefined) while every faked-render test passed.
    voices = tmp_path / "voice"
    voices.mkdir()
    for key in ["hook", "item1", "item2", "item3", "item4", "item5", "board", "poll"]:
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "lavfi",
                "-i",
                "sine=frequency=200:duration=1",
                str(voices / f"{key}.mp3"),
            ],
            check=True,
        )
    out = tmp_path / "sound.wav"
    done = subprocess.run(
        ["node", "render.mjs", "data/vga-15-20tr.json", "--audio-only", "--voice-dir", str(voices), "--out", str(out)],
        cwd=TOOL,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=170,
    )
    assert done.returncode == 0, done.stderr
    assert out.stat().st_size > 10_000 and "8 đoạn giọng" in done.stdout
