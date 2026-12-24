""" "Video mẫu" › "Hàng rẻ": the data's checks (a source for each point, an honest weak point), the lines the app writes, the
photos, the steps through a faked render.mjs (docs/decisions/2026-12-24-hang-re-template.md)."""

import io
import json
import re
import subprocess
from datetime import date
from pathlib import Path

import pytest
from PIL import Image, ImageDraw
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import hang_re, huyen_thoai_3d, mat_cat, template_kinds
from reels_api.models import MediaItem, TemplateVideoJob, User

KEY = hang_re.TEMPLATE_KEY
TOOL = hang_re.tool_dir()
TODAY = date(2026, 12, 24)


@pytest.fixture(autouse=True)
def fixed_day(monkeypatch):
    monkeypatch.setattr(hang_re, "today", lambda: TODAY)


def sample(name: str = hang_re.EXAMPLE) -> dict:
    """The sample episode with its price looked up today."""
    script = json.loads((TOOL / "data" / name).read_text(encoding="utf-8"))
    script["product"]["checked"] = TODAY.isoformat()
    return script


def codes(report: dict, level: str = "errors") -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in report[level]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post(
        "/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "build_mode": "code", **body}
    )
    assert response.status_code == 201, response.text
    return response.json()


def scenes_of(script: dict, seconds: dict | None = None) -> list[dict]:
    """The page's own scenes (config.js) for the data, with the voice's seconds when given."""
    code = (
        "import('./config.js').then(c => console.log(JSON.stringify(c.scenesOf(JSON.parse(process.argv[1]))"
        ".map(({ id, d, mark, voice }) => ({ id, d, mark, voice })))))"
    )
    given = {**script, "voice_seconds": seconds or {}}
    done = subprocess.run(["node", "-e", code, json.dumps(given)], cwd=TOOL, capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


# --- the page and the api hold the same numbers ---


def test_the_page_and_the_api_agree_on_the_scenes_and_their_lengths():
    text = (TOOL / "config.js").read_text(encoding="utf-8")
    base = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", re.search(r"BASE = \{(.+?)\}", text).group(1))}
    assert base == hang_re.BASE_SECONDS
    given = {name: float(re.search(rf"const {name} = ([\d.]+)", text).group(1)) for name in ("LEAD", "GAP", "TAIL")}
    assert given == {"LEAD": hang_re.LEAD, "GAP": hang_re.GAP, "TAIL": hang_re.TAIL}
    scenes = scenes_of(sample())
    assert [key for s in scenes for key in s["voice"]] == [key for key, _ in hang_re.voice_pairs(sample())]
    assert len(scenes) == len(hang_re.scene_seconds(sample()))


def test_a_mark_falls_as_its_line_starts_and_long_lines_stretch_the_scene():
    scenes = scenes_of(sample(), {"c1": 6.0, "c1_mark": 0.8, "final_mark": 1.5, "final": 6.0})
    check, final = scenes[1], scenes[-2]
    assert check["mark"] == check["voice"]["c1_mark"] == pytest.approx(6.5)  # lead 0.3 + 6.0 + gap 0.2
    assert check["d"] == pytest.approx(6.5 + 0.8 + 0.4)
    assert final["mark"] == final["voice"]["final_mark"] == pytest.approx(0.3)
    assert final["voice"]["final"] == pytest.approx(2.0) and final["d"] == pytest.approx(8.4)


# --- the lines the app writes ---


def test_the_price_and_the_verdicts_are_read_from_the_shown_data():
    script = sample()
    script["final"]["verdict"] = "TẠM ĐƯỢC"
    lines = dict(hang_re.voice_pairs(script))
    assert lines["hook_price"] == "Giá bốn trăm chín mươi nghìn."
    assert [lines[f"c{n}_mark"] for n in (1, 2, 3, 4)] == ["Đạt.", "Đạt.", "Đạt.", "Không đạt."]
    assert lines["final_mark"] == "Kết luận, tạm được."


def test_every_verdict_of_the_schema_has_a_line():
    rules = hang_re.schema()["properties"]
    assert set(rules["checks"]["items"]["properties"]["verdict"]["enum"]) == set(hang_re.MARK_LINES)
    assert set(rules["final"]["properties"]["verdict"]["enum"]) == set(hang_re.FINAL_LINES)


# --- the data's checks ---


@pytest.mark.parametrize("name", [hang_re.EXAMPLE, "dai-nhat.json"])
def test_the_sample_and_the_longest_data_pass(name):
    report = hang_re.validate(sample(name), [])
    assert report["errors"] == [] and 35 <= report["seconds"] <= 55


@pytest.mark.parametrize(
    ("day", "code"),
    [("2026-12-23", None), ("2026-12-22", "price_old"), ("2026-12-25", "price_old"), ("24/12/2026", "checked_date")],
)
def test_the_price_must_have_been_looked_up_today_or_yesterday(day, code):
    script = sample()
    script["product"]["checked"] = day
    assert codes(hang_re.validate(script, [])) == ([("product.checked", code)] if code else [])


def test_a_product_without_a_weak_point_needs_a_reason():
    script = sample()
    script["checks"][3]["verdict"] = "pass"
    assert codes(hang_re.validate(script, [])) == [("no_fail_reason", "no_fail")]
    script["no_fail_reason"] = "Đã kiểm đủ các điểm hay lỗi của tản khí"
    assert hang_re.validate(script, [])["errors"] == []


def test_a_point_needs_a_link_or_tried_by_the_team():
    script = sample()
    script["checks"][0]["source"] = "nghe nói"
    script["checks"][1]["source"] = " "
    assert set(codes(hang_re.validate(script, []))) == {
        ("checks[0].source", "check_source"),
        ("checks[1].source", "too_short"),
    }
    script["checks"][0]["source"] = script["checks"][1]["source"] = "Tự thử"
    assert hang_re.validate(script, [])["errors"] == []


def test_nobody_says_they_tried_it_when_nobody_did():
    script = sample()
    script["checks"][2]["voice"] = "Mình đã thử rồi, chạy êm lắm."
    assert codes(hang_re.validate(script, [])) == [("checks[2].voice", "not_tried")]
    script["checks"][2]["source"] = "tự thử"
    assert hang_re.validate(script, [])["errors"] == []


def test_a_product_to_skip_is_not_offered_and_names_its_replacement():
    script = sample()
    script["final"]["verdict"] = "BỎ QUA"
    assert ("replacement", "no_replacement") in codes(hang_re.validate(script, []), "warnings")
    assert "link tiếp thị" not in hang_re.caption_of(script)
    script["replacement"] = {"name": "SE-224-XTS", "url": "http://shopee.vn/x"}
    report = hang_re.validate(script, [])
    assert codes(report) == [("replacement.url", "item_url")] and codes(report, "warnings") == []
    caption = hang_re.caption_of(script)
    assert "Thay bằng: SE-224-XTS" in caption and caption.endswith("(có link tiếp thị)")


def test_a_verdict_that_does_not_follow_from_the_points_is_pointed_out():
    script = sample()
    script["checks"][0]["verdict"] = "fail"
    assert codes(hang_re.validate(script, []), "warnings") == [("final.verdict", "verdict_mismatch")]


def test_a_fan_is_optional_and_stays_on_the_photo():
    script = sample()
    script["product"]["fan"]["x"] = 140
    assert codes(hang_re.validate(script, [])) == [("product.fan.x", "range")]
    del script["product"]["fan"]
    assert hang_re.validate(script, [])["errors"] == []


def test_digits_in_a_voice_line_and_banned_words_stop_and_letters_only_remind():
    script = sample()
    script["checks"][0]["voice"] = "Có 4 ống đồng"
    script["checks"][1]["voice"] = "Con CPU nào cũng lắp được"
    report = hang_re.validate(script, ["ép xung"])
    assert ("checks[0].voice", "spoken_digits") in codes(report)
    assert ("checks[1].voice", "spoken_letters") in codes(report, "warnings")
    assert ("final.not_for", "banned_word") in codes(report)


def test_data_of_the_wrong_shape_is_reported_not_raised():
    bad = {"product": {"price": "x"}, "checks": [3, {"verdict": [], "source": 4}], "final": {"verdict": []}}
    for script in (None, [], {}, {"product": 1, "checks": 2, "final": []}, bad):
        assert hang_re.validate(script, [])["errors"]


def test_the_caption_lists_each_point_with_its_mark():
    caption = hang_re.caption_of(sample())
    assert caption.startswith("🔥 Hàng rẻ #01") and "SE-214-XT ARGB: 490.000đ" in caption
    assert "✅ Áp thẳng mặt CPU" in caption and "❌ Tản 180W, i9-14900K tới 253W" in caption


def test_the_prompt_asks_for_no_photo_and_carries_the_idea(topic):  # noqa: F811
    text = hang_re.prompt(topic, "Tản SE-214-XT giá 490000")
    assert "Tản SE-214-XT giá 490000" in text and ".webp" not in text and '"fan": {"x": 5' not in text


# --- the template in the app ---


def test_the_template_is_only_built_by_code_and_has_no_music_of_its_own(an, topic):  # noqa: F811
    card = next(c for c in an.get("/api/template-videos/templates").json()["items"] if c["key"] == KEY)
    assert card["build_modes"] == ["code"] and card["has_qc"] is False
    assert made(an, topic, script_json=sample())["own_music"] is False
    assert template_kinds.get(KEY) is hang_re


def test_the_render_machine_gets_every_file_of_the_tool():
    missing = [name for name, file in hang_re.tool_files() if not file.is_file()]
    names = {name for name, _ in hang_re.tool_files()}
    assert missing == [] and {"scene.js", "config.js", "sfx/wrong.wav"} <= names


def library_photo(db, storage, picture: Image.Image) -> MediaItem:
    out = io.BytesIO()
    picture.save(out, "PNG")
    storage.save_bytes("media/cooler.png", out.getvalue())
    item = MediaItem(
        kind="photo", storage_key="media/cooler.png", name="cooler.png", created_by_id=db.query(User).first().id
    )
    db.add(item)
    db.commit()
    return item


def test_photos_stand_on_the_bench_and_are_given_to_the_render(an, topic, db, storage, tmp_path):  # noqa: F811
    picture = Image.new("RGBA", (900, 700))
    ImageDraw.Draw(picture).rectangle((10, 20, 409, 219), fill="red")  # 400×200 in a corner
    item = library_photo(db, storage, picture)
    tv = made(an, topic, script_json=sample())
    ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
    kept = Image.open(io.BytesIO(an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": ref}).content))
    box = kept.getchannel("A").point(lambda v: 255 if v > 128 else 0).getbbox()
    assert kept.size == (1400, 1000) and box == pytest.approx((50, 350, 1350, 1000), abs=3)
    script = sample()
    script["checks"][1]["image"] = ref
    script["checks"][2].pop("image", None)
    row = db.get(TemplateVideoJob, tv["id"])
    given = hang_re._with_image_files(storage, row, script, tmp_path, relative=True)
    assert (tmp_path / given["product"]["image"]).is_file() and (tmp_path / given["checks"][1]["image"]).is_file()
    assert "image" not in given["checks"][2]
    storage.delete(ref.removeprefix("storage:"))
    with pytest.raises(mat_cat.MatCatError, match="Mục kiểm 2 › Ảnh"):
        hang_re._with_image_files(storage, row, script, tmp_path)


def test_the_steps_run_with_this_tool_and_two_lines_for_each_point(an, topic, db, monkeypatch):  # noqa: F811
    calls, read = [], []

    def render(args, timeout, progress=None, folder=None):
        calls.append(folder)
        output = 'TIMELINE {"total": 40, "scenes": [{"key": "hook", "start": 0, "dur": 3.4}]}\nLAYOUT []\n'
        if "--stills" in args:
            out = Path(args[args.index("--out-dir") + 1])
            out.mkdir(parents=True, exist_ok=True)
            (out / "still_00.jpg").write_bytes(b"jpg")
            output += f"STILL 2.7 {out / 'still_00.jpg'}\n"
        elif "--out" in args:
            Path(args[args.index("--out") + 1]).write_bytes(b"mp4")
        return output, 0

    def voice(db, storage, tv, script, folder, pairs=None):
        read.extend(pairs)
        storage.save_bytes(f"template-videos/{tv.id}/line.mp3", b"mp3")
        storage.save_bytes(f"template-videos/{tv.id}/voice.wav", b"wav")
        tv.timing_json = [{"scene": k, "key": f"template-videos/{tv.id}/line.mp3", "seconds": 2} for k, _ in pairs]
        tv.voice_key, tv.final_key = f"template-videos/{tv.id}/voice.wav", None

    monkeypatch.setattr(mat_cat, "run_render", render)
    monkeypatch.setattr(huyen_thoai_3d, "_make_voice", voice)
    tv_id = made(an, topic, script_json=sample())["id"]
    for route, name in (
        ("stills", "stills"),
        ("render", "draft"),
        ("generate-voice", "voice"),
        ("render-final", "final"),
    ):
        response = an.post(f"/api/template-videos/{tv_id}/{route}")
        assert response.status_code == 202, response.text
        job = run_queued(db, name)
        assert job.status == "done", (job.error, job.error_detail)
        db.expire_all()
    assert an.get(f"/api/template-videos/{tv_id}").json()["status"] == "final_ready"
    assert set(calls) == {TOOL} and len(read) == 13 and read[3][0] == "c1_mark"
