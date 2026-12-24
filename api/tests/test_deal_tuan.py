""" "Video mẫu" › "Deal tuần": the data's checks (above all the age of a price), the price in words, the photos, the steps
through a faked render.mjs, and a real mix whose price lines start where the tags fall
(docs/decisions/2026-12-24-deal-tuan-template.md)."""

import io
import json
import re
import subprocess
from datetime import date
from pathlib import Path

import pytest
from PIL import Image, ImageDraw
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import deal_tuan, huyen_thoai_3d, mat_cat, template_kinds
from reels_api.models import MediaItem, TemplateVideoJob, User

KEY = deal_tuan.TEMPLATE_KEY
TOOL = deal_tuan.tool_dir()
TODAY = date(2026, 12, 24)


@pytest.fixture(autouse=True)
def fixed_day(monkeypatch):
    monkeypatch.setattr(deal_tuan, "today", lambda: TODAY)


def sample(name: str = deal_tuan.EXAMPLE) -> dict:
    """The sample episode with its prices looked up today."""
    script = json.loads((TOOL / "data" / name).read_text(encoding="utf-8"))
    for item in script["items"]:
        item["checked"] = TODAY.isoformat()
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
        ".map(({ id, d, price, voice }) => ({ id, d, price, voice })))))"
    )
    given = {**script, "voice_seconds": seconds or {}}
    done = subprocess.run(["node", "-e", code, json.dumps(given)], cwd=TOOL, capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


# --- the page and the api hold the same numbers ---


def test_the_page_and_the_api_agree_on_the_scenes_and_their_lengths():
    text = (TOOL / "config.js").read_text(encoding="utf-8")
    base = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", re.search(r"BASE = \{(.+?)\}", text).group(1))}
    assert base == deal_tuan.BASE_SECONDS
    given = {name: float(re.search(rf"const {name} = ([\d.]+)", text).group(1)) for name in ("LEAD", "GAP", "TAIL")}
    assert given == {"LEAD": deal_tuan.LEAD, "GAP": deal_tuan.GAP, "TAIL": deal_tuan.TAIL}
    keys = [key for scene in scenes_of(sample()) for key in scene["voice"]]
    assert keys == [key for key, _ in deal_tuan.voice_pairs(sample())]


def test_the_tag_falls_as_the_price_line_starts_and_a_long_line_stretches_the_scene():
    first = scenes_of(sample(), {"i1": 4.0, "i1_price": 2.5})[1]
    assert first["price"] == first["voice"]["i1_price"] == pytest.approx(4.55)  # lead 0.35 + 4.0 + gap 0.2
    assert first["d"] == pytest.approx(4.55 + 2.5 + 0.45)


# --- the price in words ---


@pytest.mark.parametrize(
    ("price", "words"),
    [
        (1_179_000, "một triệu một trăm bảy mươi chín nghìn"),
        (804_000, "tám trăm linh bốn nghìn"),
        (17_390_000, "mười bảy triệu ba trăm chín mươi nghìn"),
        (21_000_000, "hai mươi mốt triệu"),
        (1_005_000, "một triệu không trăm linh năm nghìn"),
        (2_015_000, "hai triệu không trăm mười lăm nghìn"),
        (155_000, "một trăm năm mươi lăm nghìn"),
        (90_000, "chín mươi nghìn"),
        (111_000, "một trăm mười một nghìn"),
        (100_000_000, "một trăm triệu"),
        (1_469_580, "khoảng một triệu bốn trăm bảy mươi nghìn"),
        (999_900, "khoảng một triệu"),
    ],
)
def test_a_price_is_read_as_people_say_it(price, words):
    assert deal_tuan.price_words(price) == words


def test_the_price_line_is_the_shown_price_unless_a_member_writes_one():
    script = sample()
    script["items"][1]["voice_price"] = "Ba triệu hai chín thôi."
    lines = dict(deal_tuan.voice_pairs(script))
    assert lines["i1_price"] == "Giá một triệu một trăm bảy mươi chín nghìn."
    assert lines["i2_price"] == "Ba triệu hai chín thôi."
    assert codes(deal_tuan.validate(script, []), "warnings") == [("items[1].voice_price", "own_price_line")]


# --- the data's checks ---


@pytest.mark.parametrize("name", [deal_tuan.EXAMPLE, "dai-nhat.json"])
def test_the_sample_and_the_longest_data_pass(name):
    script = sample(name)
    script["items"] = [{**item, "url": f"https://shopee.vn/{n}"} for n, item in enumerate(script["items"])]
    report = deal_tuan.validate(script, [])
    assert report["errors"] == [] and 35 <= report["seconds"] <= deal_tuan.LONG_SECONDS


def test_the_sample_as_kept_in_the_repository_asks_for_its_prices_to_be_looked_up_again():
    script = json.loads((TOOL / "data" / deal_tuan.EXAMPLE).read_text(encoding="utf-8"))
    assert {code for _, code in codes(deal_tuan.validate(script, []))} == {"price_old"}


@pytest.mark.parametrize(
    ("day", "code"),
    [("2026-12-23", None), ("2026-12-22", "price_old"), ("2026-12-25", "price_old"), ("24/12/2026", "checked_date")],
)
def test_a_price_must_have_been_looked_up_today_or_yesterday(day, code):
    script = sample()
    script["items"][2]["checked"] = day
    assert codes(deal_tuan.validate(script, [])) == ([("items[2].checked", code)] if code else [])


def test_an_offer_that_is_over_cannot_be_made():
    script = sample()
    script["valid_until"] = TODAY.isoformat()
    assert deal_tuan.validate(script, [])["errors"] == []
    script["valid_until"] = "2026-12-23"
    assert codes(deal_tuan.validate(script, [])) == [("valid_until", "deal_expired")]
    script["valid_until"] = "27/12"
    assert codes(deal_tuan.validate(script, [])) == [("valid_until", "valid_until")]


def test_a_reference_price_must_be_higher_and_links_are_https_and_different():
    script = sample()
    script["items"][0]["price_ref"] = script["items"][0]["price"]
    script["items"][1]["url"] = "http://shopee.vn/x"
    script["items"][3]["url"] = script["items"][2]["url"]
    assert codes(deal_tuan.validate(script, [])) == [
        ("items[0].price_ref", "price_ref"),
        ("items[1].url", "item_url"),
        ("items[3].url", "same_product"),
    ]


def test_digits_in_a_voice_line_and_banned_words_stop_and_letters_only_remind():
    script = sample()
    script["items"][0]["voice"] = "Nguồn 650 oát"
    script["items"][1]["voice"] = "Con CPU này ngon"
    report = deal_tuan.validate(script, ["bể cá"])
    assert ("items[0].voice", "spoken_digits") in codes(report)
    assert ("items[1].voice", "spoken_letters") in codes(report, "warnings")
    assert ("items[4].caption", "banned_word") in codes(report)


def test_two_products_or_a_missing_photo_are_errors():
    script = sample()
    script["items"] = script["items"][:2]
    del script["items"][0]["image"]
    assert {path for path, _ in codes(deal_tuan.validate(script, []))} >= {"items", "items[0].image"}


def test_data_of_the_wrong_shape_is_reported_not_raised():
    for bad in (None, [], {}, {"items": 1, "hook": 2, "end": []}, {"items": [3, {"price": "x", "chips": 4}]}):
        assert deal_tuan.validate(bad, [])["errors"]


def test_the_caption_lists_the_prices_and_says_they_may_change():
    caption = deal_tuan.caption_of(sample())
    assert caption.startswith("🔥 Deal tuần #01: 5 món ráp PC, đến hết 27/12 | đến 27/12")
    assert "• NGUỒN MSI MAG A650BN 650W: 1.179.000đ" in caption
    assert "Giá sau ưu đãi có thể thay đổi." in caption and caption.endswith("(có link tiếp thị)")


def test_the_prompt_asks_for_no_photo_and_carries_the_idea(topic):  # noqa: F811
    text = deal_tuan.prompt(topic, "Nguồn A650BN giá 1179000")
    assert "Nguồn A650BN giá 1179000" in text and ".webp" not in text


# --- the template in the app ---


def test_the_template_is_only_built_by_code_and_has_no_music_of_its_own(an, topic):  # noqa: F811
    card = next(c for c in an.get("/api/template-videos/templates").json()["items"] if c["key"] == KEY)
    assert card["build_modes"] == ["code"] and card["has_qc"] is False
    assert made(an, topic, script_json=sample())["own_music"] is False
    assert template_kinds.get(KEY) is deal_tuan


def test_the_render_machine_gets_every_file_of_the_tool():
    missing = [name for name, file in deal_tuan.tool_files() if not file.is_file()]
    names = {name for name, _ in deal_tuan.tool_files()}
    assert missing == [] and {"scene.js", "config.js", "sfx/hit.wav"} <= names


def library_photo(db, storage, picture: Image.Image) -> MediaItem:
    out = io.BytesIO()
    picture.save(out, "PNG")
    storage.save_bytes("media/psu.png", out.getvalue())
    item = MediaItem(kind="photo", storage_key="media/psu.png", name="psu.png", created_by_id=db.query(User).first().id)
    db.add(item)
    db.commit()
    return item


def test_a_product_photo_is_centred_sized_and_given_to_the_render(an, topic, db, storage, tmp_path):  # noqa: F811
    picture = Image.new("RGBA", (900, 700))
    ImageDraw.Draw(picture).rectangle((10, 20, 409, 219), fill="red")  # 400×200 in a corner
    item = library_photo(db, storage, picture)
    tv = made(an, topic, script_json=sample())
    ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
    kept = Image.open(io.BytesIO(an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": ref}).content))
    box = kept.getchannel("A").point(lambda v: 255 if v > 128 else 0).getbbox()
    assert kept.size == (1400, 1040) and box == pytest.approx((80, 210, 1320, 830), abs=3)
    script = sample()
    script["items"][0]["image"] = ref
    row = db.get(TemplateVideoJob, tv["id"])
    given = deal_tuan._with_image_files(storage, row, script, tmp_path, relative=True)
    assert all((tmp_path / one["image"]).is_file() for one in given["items"])
    storage.delete(ref.removeprefix("storage:"))
    with pytest.raises(mat_cat.MatCatError, match="Món 1 › Ảnh"):
        deal_tuan._with_image_files(storage, row, script, tmp_path)


def test_a_photo_with_a_background_is_refused(an, topic, db, storage):  # noqa: F811
    item = library_photo(db, storage, Image.new("RGB", (900, 700), "red"))
    tv = made(an, topic, script_json=sample())
    refused = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id})
    assert refused.status_code == 400 and "nền trong" in refused.json()["message"]


def test_the_steps_run_with_this_tool_and_two_lines_for_each_product(an, topic, db, monkeypatch):  # noqa: F811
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
    assert set(calls) == {TOOL} and len(read) == 12 and read[2][0] == "i1_price"


# --- a real mix ---


def test_the_price_lines_are_heard_where_the_tags_fall(tmp_path):
    """render.mjs --audio-only with a tone for each line, or a skip where the tool is not installed (no Chrome)."""
    if not (TOOL / "node_modules").is_dir():
        pytest.skip("tools/video-deal-tuan chưa npm ci")
    voices = tmp_path / "voice"
    voices.mkdir()
    script = sample()
    seconds = {key: 2.0 for key, _ in deal_tuan.voice_pairs(script)}
    for key in seconds:
        tone = (
            f"sine=f=440:r=48000:d={seconds[key]}" if key.endswith("_price") else f"anullsrc=r=48000:d={seconds[key]}"
        )
        command = ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", tone, "-t", "2", str(voices / f"{key}.wav")]
        subprocess.run(command, check=True, timeout=30)
    data = tmp_path / "episode.json"
    data.write_text(json.dumps(script), encoding="utf-8")
    out = tmp_path / "sound.wav"
    command = ["node", "render.mjs", str(data), "--voice-dir", str(voices), "--audio-only", "--out", str(out)]
    done = subprocess.run(command, cwd=TOOL, capture_output=True, text=True, timeout=120)
    if "Executable doesn't exist" in done.stderr:
        pytest.skip("Máy này không có Chrome")
    assert done.returncode == 0, done.stderr
    scenes, start = scenes_of(script, seconds), 0.0
    for scene in scenes:
        if "price" in scene and scene["price"]:
            at = start + scene["price"] + 1.2  # past the tag's own sound: only the tone is left
            level = ["ffmpeg", "-hide_banner", "-ss", str(at), "-t", "0.5", "-i", str(out), "-af"]
            log = subprocess.run([*level, "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
            assert float(re.search(r"mean_volume: (-?[\d.]+) dB", log).group(1)) > -30, scene["id"]
        start += scene["d"]
