""" "Video mẫu" › "Đại chiến VS": the data's checks (QC round 1), the photos, the two QC rounds that stop the next step,
the steps through a faked render.mjs, and a real mix of the sound with a voice
(docs/decisions/2026-12-23-dai-chien-vs-template.md)."""

import io
import json
import re
import subprocess
from datetime import date
from pathlib import Path

import pytest
from PIL import Image, ImageDraw
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import dai_chien_vs, huyen_thoai_3d, mat_cat, template_kinds, template_qc
from reels_api.models import Job, MediaItem, TemplateVideoJob, User, Video

KEY = dai_chien_vs.TEMPLATE_KEY
TOOL = dai_chien_vs.tool_dir()
TODAY = date(2026, 12, 23)


@pytest.fixture(autouse=True)
def fixed_day(monkeypatch):
    monkeypatch.setattr(dai_chien_vs, "today", lambda: TODAY)


def sample() -> dict:
    """The sample episode with its two prices looked up today."""
    script = json.loads((TOOL / "data" / dai_chien_vs.EXAMPLE).read_text(encoding="utf-8"))
    for source in script["sources"]:
        if source["what"].startswith("Giá"):
            source["checked"] = TODAY.isoformat()
    return script


def codes(report: dict, level: str = "errors") -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in report[level]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post(
        "/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "build_mode": "code", **body}
    )
    assert response.status_code == 201, response.text
    return response.json()


# --- the page and the api hold the same numbers ---


def test_the_page_and_the_api_agree_on_the_scenes_and_their_lengths():
    text = (TOOL / "config.js").read_text(encoding="utf-8")
    base = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", re.search(r"BASE = \{(.+?)\}", text).group(1))}
    lead, tail = re.search(r"LEAD = ([\d.]+), TAIL = ([\d.]+)", text).groups()
    assert base == dai_chien_vs.BASE_SECONDS
    assert (float(lead), float(tail)) == (dai_chien_vs.LEAD, dai_chien_vs.TAIL)
    code = (
        "import('./config.js').then(c => console.log(JSON.stringify("
        "c.scenesOf(JSON.parse(process.argv[1])).map(s => [s.id, s.d]))))"
    )
    given = {**sample(), "voice_seconds": {"hook": 5.0, "t1": 1.0}}
    done = subprocess.run(["node", "-e", code, json.dumps(given)], cwd=TOOL, capture_output=True, text=True, timeout=30)
    scenes = json.loads(done.stdout)
    assert [key for key, _ in scenes] == [key for key, _ in dai_chien_vs.voice_pairs(sample())]
    assert scenes[0][1] == pytest.approx(5.4) and scenes[1][1] == 4.6  # a line longer than its scene stretches it


def test_the_colours_offered_are_the_ones_the_page_can_draw():
    palettes = json.loads((TOOL / "palettes.json").read_text(encoding="utf-8"))
    for side in dai_chien_vs.SIDES:
        rule = dai_chien_vs.schema()["properties"]["teams"]["properties"][side]["properties"]["color"]
        assert sorted(rule["enum"]) == sorted(palettes)


# --- QC round 1: the data ---


def test_the_sample_episode_passes_and_only_reminds_of_the_second_hand_source():
    report = dai_chien_vs.validate(sample(), [])
    assert report["errors"] == [] and codes(report, "warnings") == [("sources[3].url", "second_hand")]
    assert 35 <= report["seconds"] <= 45


def test_the_longest_data_breaks_no_limit():
    script = json.loads((TOOL / "data" / "dai-nhat.json").read_text(encoding="utf-8"))
    report = dai_chien_vs.validate(script, [])
    assert report["errors"] == [] and report["seconds"] <= template_qc.SECONDS[1]


@pytest.mark.parametrize(
    ("day", "code"),
    [("2026-12-21", None), ("2026-12-20", "price_old"), ("2026-12-24", "price_old"), ("", "price_unchecked"),
     ("23/12/2026", "checked_date")],
)  # fmt: skip
def test_a_price_must_have_been_looked_up_within_two_days(day, code):
    script = sample()
    script["sources"][1]["checked"] = day
    if not day:
        del script["sources"][1]["checked"]
    assert codes(dai_chien_vs.validate(script, [])) == ([("sources[1].checked", code)] if code else [])


def test_the_two_camps_need_two_colours_their_turns_and_something_to_boast_of():
    script = sample()
    script["teams"]["b"]["color"] = "do"
    assert codes(dai_chien_vs.validate(script, [])) == [("teams.b.color", "same_color")]
    script = sample()
    script["turns"] = [t for t in script["turns"] if t["side"] == "a"]
    assert ("turns", "turns_uneven") in codes(dai_chien_vs.validate(script, []))
    script = sample()
    for turn in script["turns"]:
        for bar in turn["bars"]:
            bar["a"], bar["b"] = 1, 2
    found = [e for e in dai_chien_vs.validate(script, [])["errors"] if e["code"] == "one_sided"]
    assert len(found) == 1 and "Phe A" in found[0]["message"]
    script["turns"][2]["bars"][0]["low_wins"] = True  # lower is better there: A leads in something
    assert dai_chien_vs.validate(script, [])["errors"] == []


def test_a_price_bar_needs_a_price_source_and_links_are_https():
    script = sample()
    script["sources"] = [{"what": "FPS", "url": "http://example.com"}]
    assert codes(dai_chien_vs.validate(script, [])) == [("sources", "price_source"), ("sources[0].url", "source_url")]


def test_digits_in_a_voice_line_and_banned_words_stop_and_letters_only_remind():
    script = sample()
    script["turns"][0]["voice"] = "Cùng 16 gờ mà đắt hơn"
    script["turns"][1]["voice"] = "Bật RTX lên xem"
    report = dai_chien_vs.validate(script, ["ngắm"])
    assert ("turns[0].voice", "spoken_digits") in codes(report)
    assert ("turns[1].voice", "spoken_letters") in codes(report, "warnings")
    assert ("turns[2].line1", "banned_word") in codes(report)


def test_data_of_the_wrong_shape_is_reported_not_raised():
    for bad in (None, [], {}, {"teams": 1, "turns": 2, "hook": 3, "end": [], "sources": [4]}):
        assert dai_chien_vs.validate(bad, [])["errors"]
    script = sample()
    script["turns"][0]["bars"] = [{"label": "X", "a": "nhiều", "b": True, "unit": "GB"}]
    assert dai_chien_vs.validate(script, [])["errors"]


def test_the_caption_has_both_camps_and_the_day_of_the_oldest_price():
    script = sample()
    script["sources"][2]["checked"] = "2026-12-22"
    caption = dai_chien_vs.caption_of(script)
    assert "PHE ĐỎ AMD: AMD RX 9060 XT" in caption and "Giá kiểm ngày 22/12/2026, có thể thay đổi." in caption
    assert dai_chien_vs.title_of(script) == "AMD RX 9060 XT đấu RTX 5060 Ti"


def test_the_prompt_asks_for_no_photo_and_carries_the_idea(topic):  # noqa: F811
    text = dai_chien_vs.prompt(topic, "Card A đấu card B, nguồn ...")
    assert "Card A đấu card B" in text and "data/rx-9060-xt-front.webp" not in text


# --- the template in the app ---


def test_the_template_is_only_built_by_code_and_plays_its_own_beat(an, topic):  # noqa: F811
    cards = {c["key"]: c for c in an.get("/api/template-videos/templates").json()["items"]}
    assert cards[KEY]["build_modes"] == ["code"]
    assert [key for key, card in cards.items() if card["has_qc"]] == [
        "mat-cat-3d",
        KEY,
        "review-3d",
    ]  # the tick says where a run stops
    refused = an.post(
        "/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "idea": "x", "build_mode": "ai"}
    )
    assert refused.status_code == 422
    assert made(an, topic, script_json=sample())["own_music"] is True
    assert template_kinds.get(KEY) is dai_chien_vs


def test_the_render_machine_gets_every_file_of_the_tool():
    missing = [name for name, file in dai_chien_vs.tool_files() if not file.is_file()]
    names = {name for name, _ in dai_chien_vs.tool_files()}
    assert missing == [] and {"scene.js", "config.js", "palettes.json", "sfx/beat.flac"} <= names


def library_photo(db, storage, picture: Image.Image) -> MediaItem:
    out = io.BytesIO()
    picture.save(out, "PNG")
    storage.save_bytes("media/card.png", out.getvalue())
    item = MediaItem(
        kind="photo", storage_key="media/card.png", name="card.png", created_by_id=db.query(User).first().id
    )
    db.add(item)
    db.commit()
    return item


def test_a_product_photo_is_centred_sized_and_given_to_the_render(an, topic, db, storage, tmp_path):  # noqa: F811
    picture = Image.new("RGBA", (900, 700))
    ImageDraw.Draw(picture).rectangle((10, 20, 409, 219), fill="red")  # 400×200 in a corner
    item = library_photo(db, storage, picture)
    tv = made(an, topic, script_json=sample())
    ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
    shown = an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": ref})
    assert shown.headers["content-type"] == "image/webp"
    kept = Image.open(io.BytesIO(shown.content))
    box = kept.getchannel("A").point(lambda v: 255 if v > 128 else 0).getbbox()
    assert kept.size == (1600, 1600) and box == pytest.approx((55, 427, 1545, 1172), abs=3)
    sampled = an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": "data/rx-9060-xt-front.webp"})
    assert sampled.status_code == 200
    script = sample()
    script["teams"]["a"]["front"] = ref
    row = db.get(TemplateVideoJob, tv["id"])
    given = dai_chien_vs._with_image_files(storage, row, script, tmp_path, relative=True)
    assert all((tmp_path / given["teams"][s][f]).is_file() for s in "ab" for f in ("front", "back"))
    storage.delete(ref.removeprefix("storage:"))
    with pytest.raises(mat_cat.MatCatError, match="Ảnh mặt trước"):
        dai_chien_vs._with_image_files(storage, row, script, tmp_path)


def test_a_photo_with_a_background_is_refused(an, topic, db, storage):  # noqa: F811
    item = library_photo(db, storage, Image.new("RGB", (900, 700), "red"))
    tv = made(an, topic, script_json=sample())
    refused = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id})
    assert refused.status_code == 400 and "nền trong" in refused.json()["message"]


# --- the two QC rounds in the flow ---

GOOD = [{"name": "Khung hình", "value": "đúng", "ok": True}]
BAD = [{"name": "Mất tiếng giữa chừng", "value": "ở giây 8.0", "ok": False}]


@pytest.fixture
def engine_fake(monkeypatch):
    """render.mjs, the voice service and the measuring replaced; `state` says what they answer."""
    state = {"layout": [], "measured": GOOD, "calls": []}

    def render(args, timeout, progress=None, folder=None):
        state["calls"].append((args, folder))
        scenes = [{"key": "hook", "start": 0, "dur": 3.6}]
        output = "TIMELINE " + json.dumps({"total": 39.6, "scenes": scenes})
        output += "\nLAYOUT " + json.dumps(state["layout"]) + "\n"
        if "--stills" in args:
            out = Path(args[args.index("--out-dir") + 1])
            out.mkdir(parents=True, exist_ok=True)
            (out / "still_00.jpg").write_bytes(b"jpg")
            output += f"STILL 2.7 {out / 'still_00.jpg'}\n"
        elif "--out" in args:
            Path(args[args.index("--out") + 1]).write_bytes(b"mp4")
        return output, 0

    def voice(db, storage, tv, script, folder, pairs=None):
        storage.save_bytes(f"template-videos/{tv.id}/line.mp3", b"mp3")
        storage.save_bytes(f"template-videos/{tv.id}/voice.wav", b"wav")
        tv.timing_json = [{"scene": k, "key": f"template-videos/{tv.id}/line.mp3", "seconds": 2} for k, _ in pairs]
        tv.voice_key, tv.final_key = f"template-videos/{tv.id}/voice.wav", None

    monkeypatch.setattr(mat_cat, "run_render", render)
    monkeypatch.setattr(huyen_thoai_3d, "_make_voice", voice)
    monkeypatch.setattr(template_qc, "measure", lambda file, step, length, fps: list(state["measured"]))
    return state


def step(an, db, tv_id, route, name):  # noqa: F811
    response = an.post(f"/api/template-videos/{tv_id}/{route}")
    assert response.status_code == 202, response.text
    job = run_queued(db, name)
    assert job.status == "done", (job.error, job.error_detail)
    db.expire_all()


def confirm(an, tv_id, number):  # noqa: F811
    return an.post(f"/api/template-videos/{tv_id}/qc", json={"round": number})


def rounds(an, tv_id):  # noqa: F811
    return an.get(f"/api/template-videos/{tv_id}").json()["qc"]


def test_nothing_goes_on_until_each_round_passes_and_a_member_confirms(an, topic, db, engine_fake):  # noqa: F811
    tv_id = made(an, topic, script_json=sample())["id"]
    assert confirm(an, tv_id, 1).status_code == 409  # no stills to look at yet
    step(an, db, tv_id, "stills", "stills")
    for route in ("render", "generate-voice"):
        refused = an.post(f"/api/template-videos/{tv_id}/{route}")
        assert (refused.status_code, refused.json()["code"]) == (409, "qc_not_passed")
    assert confirm(an, tv_id, 1).json()["qc"][0]["confirmed"]["name"]
    step(an, db, tv_id, "render", "draft")
    assert rounds(an, tv_id)[1]["measured"] == GOOD
    step(an, db, tv_id, "generate-voice", "voice")
    step(an, db, tv_id, "render-final", "final")
    assert all(folder == TOOL for _, folder in engine_fake["calls"])
    refused = an.post(f"/api/template-videos/{tv_id}/publish", json={})
    assert refused.status_code == 409 and "vòng 2" in refused.json()["message"]
    assert confirm(an, tv_id, 2).status_code == 200
    kind, row = template_kinds.get(KEY), db.get(TemplateVideoJob, tv_id)
    db.refresh(row)
    assert template_qc.publish_problem(kind, row) is None
    assert "Giọng đọc đủ mọi cảnh" in [r["name"] for r in rounds(an, tv_id)[1]["measured"]]


def test_an_error_on_the_stills_or_the_draft_stops_the_next_step(an, topic, db, engine_fake):  # noqa: F811
    tv_id = made(an, topic, script_json=sample())["id"]
    engine_fake["layout"] = [{"scene": "t1", "level": "blocking", "issue": "Chữ tràn khung", "text": "ABC"}]
    step(an, db, tv_id, "stills", "stills")
    assert confirm(an, tv_id, 1).status_code == 409 and rounds(an, tv_id)[0]["measured"][0]["ok"] is False
    engine_fake["layout"], engine_fake["measured"] = [], BAD
    step(an, db, tv_id, "stills", "stills")
    assert confirm(an, tv_id, 1).status_code == 200
    step(an, db, tv_id, "render", "draft")
    refused = an.post(f"/api/template-videos/{tv_id}/generate-voice")
    assert refused.status_code == 409 and "Mất tiếng" in refused.json()["message"]


def test_a_saved_script_or_a_new_final_asks_for_the_round_again(an, topic, db, engine_fake):  # noqa: F811
    tv_id = made(an, topic, script_json=sample())["id"]
    step(an, db, tv_id, "stills", "stills")
    confirm(an, tv_id, 1)
    step(an, db, tv_id, "generate-voice", "voice")
    step(an, db, tv_id, "render-final", "final")
    confirm(an, tv_id, 2)
    step(an, db, tv_id, "render-final", "final")
    assert [bool(r["confirmed"]) for r in rounds(an, tv_id)] == [True, False]
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": sample()}).status_code == 200
    assert [bool(r["confirmed"]) for r in rounds(an, tv_id)] == [False, False]


def test_an_automatic_run_waits_finished_for_a_member_to_watch_it(an, topic, db, engine_fake):  # noqa: F811
    tv_id = made(an, topic, script_json=sample(), idea="AMD đấu RTX", auto=True)["id"]
    for name in ("stills", "voice", "final"):
        job = run_queued(db, name)
        assert job.status == "done", (job.error, job.error_detail)
    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert (done["status"], done["error"], done["auto"]) == ("final_ready", None, False)
    assert db.query(Video).count() == 0 and db.query(Job).filter(Job.status == "queued").count() == 0
    assert done["qc"][1]["can_confirm"] is True


def test_a_video_from_a_render_machine_is_measured_too(an, topic, db, storage, engine_fake, tmp_path):  # noqa: F811
    tv = db.get(TemplateVideoJob, made(an, topic, script_json=sample())["id"])
    (tmp_path / "made.mp4").write_bytes(b"mp4")
    manifest = {"version": tv.script_version, "step": "final"}
    log = dai_chien_vs.attach(db, storage, tv, manifest, tmp_path / "made.mp4", {"log": "xong"})
    rows = {r["name"]: r["ok"] for r in tv.qc_json["final"]}
    assert rows == {"Khung hình": True, "Giọng đọc đủ mọi cảnh": False} and "LỖI Giọng đọc" in log


def test_a_video_is_measured_before_it_is_said_to_be_ready(an, topic, db, engine_fake, monkeypatch):  # noqa: F811
    seen = []
    tv_id = made(an, topic, script_json=sample())["id"]
    step(an, db, tv_id, "stills", "stills")
    confirm(an, tv_id, 1)
    monkeypatch.setattr(
        template_qc,
        "measure",
        lambda file, step, length, fps: seen.append(db.get(TemplateVideoJob, tv_id).status) or GOOD[:],
    )
    commits = []
    monkeypatch.setattr(db, "commit", lambda original=db.commit: (commits.append(len(seen)), original())[1])
    step(an, db, tv_id, "render", "draft")
    assert seen == ["rendered"] and 1 in commits  # set in the session, committed only after the measuring


def test_other_templates_have_no_qc_round(an, topic):  # noqa: F811
    script = json.loads((huyen_thoai_3d.tool_dir() / "data" / "gtx1060.json").read_text(encoding="utf-8"))
    body = {"template_key": huyen_thoai_3d.TEMPLATE_KEY, "topic_id": topic.id, "script_json": script}
    tv_id = an.post("/api/template-videos", json=body).json()["id"]
    assert rounds(an, tv_id) is None and confirm(an, tv_id, 1).status_code == 400


# --- what is measured, on real files ---


def video(path: Path, picture: str, sound: str, seconds: int = 32) -> Path:
    command = ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"{picture}:s=540x960:r=30"]
    command += [
        "-f",
        "lavfi",
        "-i",
        sound,
        "-t",
        str(seconds),
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-c:a",
        "aac",
    ]
    subprocess.run([*command, str(path)], check=True, timeout=120)
    return path


def test_a_moving_picture_with_even_sound_passes(tmp_path):
    file = video(tmp_path / "good.mp4", "testsrc2=duration=60", "sine=f=440:r=48000,volume=7.4dB")
    assert [r for r in template_qc.measure(file, "draft") if not r["ok"]] == []


def test_a_black_silent_short_or_wrongly_sized_video_is_named(tmp_path):
    file = video(tmp_path / "bad.mp4", "color=c=black", "anullsrc", seconds=5)
    failed = {r["name"] for r in template_qc.measure(file, "final") if not r["ok"]}
    assert {"Khung hình", "Thời lượng 30–60 giây", "Đoạn đen", "Đứng hình", "Mất tiếng giữa chừng"} <= failed
    assert "Khung mở đầu không trống" in failed


def test_a_file_that_cannot_be_measured_is_an_error_of_the_round_not_a_crash(tmp_path):
    tv = TemplateVideoJob(script_version=1)
    (tmp_path / "x.mp4").write_bytes(b"not a video")
    assert "LỖI" in template_qc.record(tv, "draft", tmp_path / "x.mp4")
    assert tv.qc_json["draft"][0]["ok"] is False
