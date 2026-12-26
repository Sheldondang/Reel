""" "Video mẫu" › "Tin game": the data's checks (a dated source for each story, what a graphic needs), the line the app writes,
the photos, the steps through a faked render.mjs (docs/decisions/2026-12-25-tin-game-template.md)."""

import io
import json
import re
import subprocess
from datetime import date
from pathlib import Path
from types import SimpleNamespace

import pytest
from PIL import Image
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import huyen_thoai_3d, mat_cat, mat_cat_ops, template_kinds, tin_game
from reels_api.errors import ApiError
from reels_api.models import MediaItem, TemplateVideoJob, User
from reels_render import layout

KEY = tin_game.TEMPLATE_KEY
TOOL = tin_game.tool_dir()


@pytest.fixture(autouse=True)
def fixed_day(monkeypatch):
    monkeypatch.setattr(tin_game, "today", lambda: date(2026, 12, 24))


def sample(name: str = tin_game.EXAMPLE) -> dict:
    return json.loads((TOOL / "data" / name).read_text(encoding="utf-8"))


def codes(report: dict, level: str = "errors") -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in report[level]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post(
        "/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "build_mode": "code", **body}
    )
    assert response.status_code == 201, response.text
    return response.json()


def page(expression: str, script: dict, seconds: dict | None = None) -> object:
    """`expression` over config.js (`c`) and the data (`d`), as the page would work it out."""
    code = f"import('./config.js').then(c => {{ const d = JSON.parse(process.argv[1]); console.log(JSON.stringify({expression})); }})"
    given = {**script, "voice_seconds": seconds or {}}
    done = subprocess.run(["node", "-e", code, json.dumps(given)], cwd=TOOL, capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


# --- the page and the api hold the same numbers ---


@pytest.mark.parametrize("name", [tin_game.EXAMPLE, "dai-nhat.json"])
def test_the_page_and_the_api_agree_on_the_scenes_and_their_lengths(name):
    scenes = page("c.scenesOf(d).map(({ d, voice }) => ({ d, voice }))", sample(name))
    assert [key for s in scenes for key in s["voice"]] == [key for key, _ in tin_game.voice_pairs(sample(name))]
    assert [s["d"] for s in scenes] == pytest.approx(tin_game.scene_seconds(sample(name)), abs=0.002)


def test_the_page_keeps_every_word_above_the_captions_floor_of_the_apps():
    assert page("c.FLOOR", sample()) == layout.PROFILES["balanced"].subtitle_bottom


def test_a_graphic_comes_as_its_line_starts_and_the_voice_stretches_the_scene():
    seconds = {"s1_1": 3.0, "s1_2": 2.0, "s1_3": 4.0, "s1_4": 3.0}
    scene, at = page("((s) => [s, c.graphicAt(s)])(c.scenesOf(d)[1])", sample(), seconds)
    assert at == pytest.approx(scene["voice"]["s1_3"]) == pytest.approx(0.35 + 3 + 0.12 + 2 + 0.12)
    assert scene["d"] == pytest.approx(0.35 + 12 + 3 * 0.12 + 0.45)


# --- the line the app writes ---


@pytest.mark.parametrize(
    ("day", "words"),
    [
        ("2026-12-24", "hai mươi tư tháng mười hai"),
        ("2027-04-01", "một tháng tư"),
        ("2027-05-15", "mười lăm tháng năm"),
        ("2027-01-21", "hai mươi mốt tháng một"),
        ("2027-10-30", "ba mươi tháng mười"),
    ],
)
def test_the_date_is_read_from_the_one_on_the_screen(day, words):
    assert dict(tin_game.voice_pairs({**sample(), "date": day}))["hook_date"] == f"Bản tin ghêm ngày {words}."


# --- the data's checks ---


@pytest.mark.parametrize("name", [tin_game.EXAMPLE, "dai-nhat.json"])
def test_the_sample_and_the_longest_data_pass(name):
    report = tin_game.validate(sample(name), [])
    assert report["errors"] == [] and report["warnings"] == [] and 40 <= report["seconds"] <= 65


def test_a_story_needs_a_link_and_a_date_that_is_not_after_the_bulletin():
    script = sample()
    script["stories"][0]["source"]["url"] = "http://example.com"
    script["stories"][1]["source"]["date"] = "23/12"
    script["stories"][2]["source"]["date"] = "2026-12-25"
    del script["stories"][3]["source"]
    assert set(codes(tin_game.validate(script, []))) == {
        ("stories[0].source.url", "source_url"),
        ("stories[1].source.date", "date"),
        ("stories[2].source.date", "source_later"),
        ("stories[3].source", "missing"),
    }


def test_old_news_and_a_past_date_are_pointed_out_and_do_not_stop():
    script = sample()
    script["stories"][0]["source"]["date"] = "2026-12-10"
    script["date"] = "2026-12-23"
    script["stories"] = script["stories"][:3]
    report = tin_game.validate(script, [])
    assert report["errors"] == []
    assert set(codes(report, "warnings")) == {("date", "date_past"), ("stories[0].source.date", "old_news")}


@pytest.mark.parametrize(
    ("graphic", "missing"),
    [
        ({"kind": "number", "value": 0}, ["unit"]),
        ({"kind": "number"}, ["value", "unit"]),
        ({"kind": "timeline", "points": [{"label": "1", "text": "A"}]}, ["points"]),
        ({"kind": "list"}, ["rows"]),
        ({"kind": "note"}, ["text"]),
    ],
)
def test_a_graphic_has_what_its_kind_needs(graphic, missing):
    script = sample()
    script["stories"][0]["graphic"] = graphic
    found = codes(tin_game.validate(script, []))
    assert found == [(f"stories[0].graphic.{field}", "graphic") for field in missing]


def test_a_graphic_waits_for_a_line_the_story_has():
    script = sample()
    script["stories"][1]["graphic"]["at"] = 4
    assert codes(tin_game.validate(script, [])) == [("stories[1].graphic.at", "graphic_at")]


def test_digits_in_a_voice_line_and_banned_words_stop_and_letters_only_remind():
    script = sample()
    script["stories"][0]["lines"][0]["voice"] = "Có 67 món"
    script["stories"][0]["lines"][1]["voice"] = "Hãng EA nói vậy"
    report = tin_game.validate(script, ["mã độc"])
    assert ("stories[0].lines[0].voice", "spoken_digits") in codes(report)
    assert ("stories[0].lines[1].voice", "spoken_letters") in codes(report, "warnings")
    assert ("stories[0].headline2", "banned_word") in codes(report)


def test_data_of_the_wrong_shape_is_reported_not_raised():
    bad = {"date": 3, "stories": [3, {"graphic": {"kind": [], "at": "x"}, "lines": [1], "source": 4}]}
    for script in (None, [], {}, {"stories": 2, "hook": 1, "end": []}, bad):
        assert tin_game.validate(script, [])["errors"]


def test_the_caption_numbers_the_stories_as_the_last_scene_does_and_names_the_sources():
    caption = tin_game.caption_of(sample())
    assert "1. KHO MOD BROTATO DÍNH MÃ ĐỘC" in caption and "4. SILKSONG: STEELSLAYER" in caption
    assert caption.splitlines()[-1].startswith("Nguồn: ") and "playvalorant.com" in caption


def test_the_prompt_asks_for_no_photo_and_carries_the_idea(topic):  # noqa: F811
    text = tin_game.prompt(topic, "Valve ra bản vá, link https://x.vn")
    assert "Valve ra bản vá" in text and ".webp" not in text


# --- the template in the app ---


def test_the_template_is_only_built_by_code_and_has_music_of_its_own(an, topic):  # noqa: F811
    card = next(c for c in an.get("/api/template-videos/templates").json()["items"] if c["key"] == KEY)
    assert card["build_modes"] == ["code"] and card["has_qc"] is False and card["sample_url"] and card["poster_url"]
    assert made(an, topic, script_json=sample())["own_music"] is True
    assert template_kinds.get(KEY) is tin_game


def test_the_render_machine_gets_every_file_of_the_tool_and_every_sound_exists():
    files = dict(tin_game.tool_files())
    assert [name for name, file in files.items() if not file.is_file()] == []
    used = set(re.findall(r"add\((?:r\.mark === 'bad' \? 'alarm' : )?'(\w+)'", (TOOL / "config.js").read_text("utf-8")))
    assert {f"sfx/{name}.wav" for name in used | {"alarm"}} <= set(files) and "sfx/nen.flac" in files


def library_photo(db, storage, size: tuple[int, int]) -> MediaItem:
    out = io.BytesIO()
    Image.new("RGB", size, "red").save(out, "PNG")
    key = f"media/news-{size[0]}.png"
    storage.save_bytes(key, out.getvalue())
    item = MediaItem(kind="photo", storage_key=key, name="news.png", created_by_id=db.query(User).first().id)
    db.add(item)
    db.commit()
    return item


@pytest.mark.parametrize(
    ("size", "kept"),
    [((1920, 1080), (2204, 1240)), ((900, 1600), (1240, 1240)), ((4000, 800), (2480, 1240))],
)
def test_photos_are_sized_for_the_band_and_given_to_the_render(an, topic, db, storage, tmp_path, size, kept):  # noqa: F811
    tv = made(an, topic, script_json=sample())
    item = library_photo(db, storage, size)
    ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
    shown = an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": ref})
    assert Image.open(io.BytesIO(shown.content)).size == kept
    script = sample()
    script["stories"][3]["image2"] = ref
    row = db.get(TemplateVideoJob, tv["id"])
    given = tin_game._with_image_files(storage, row, script, tmp_path, relative=True)
    assert (tmp_path / given["stories"][0]["image"]).is_file() and (tmp_path / given["stories"][3]["image2"]).is_file()
    storage.delete(ref.removeprefix("storage:"))
    with pytest.raises(mat_cat.MatCatError, match="Tin 4 › Ảnh 2"):
        tin_game._with_image_files(storage, row, script, tmp_path)


def test_a_photo_too_small_to_be_sharp_is_refused(an, topic, db, storage):  # noqa: F811
    tv = made(an, topic, script_json=sample())
    item = library_photo(db, storage, (1000, 640))
    response = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id})
    assert response.status_code == 400 and "640 px" in response.text


def test_the_steps_run_with_this_tool_and_every_line_of_the_stories(an, topic, db, monkeypatch):  # noqa: F811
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
    assert set(calls) == {TOOL} and len(read) == 16
    assert [key for key, _ in read[:3]] == ["hook_date", "hook", "s1_1"]


def test_a_photo_can_be_named_by_its_library_number(an, me, topic, db, storage):  # noqa: F811
    """What a daily run through MCP sends: the photos named in the data, no picker."""
    member, item = SimpleNamespace(user_id=me.id), library_photo(db, storage, (1920, 1080))
    script = sample()
    script["stories"][0]["image"] = f"media:{item.id}"
    tv = mat_cat_ops.create(db, member, topic.id, "", None, script, KEY, None, False, "code", storage)
    ref = tv.script_json["stories"][0]["image"]
    assert ref == f"storage:template-videos/{tv.id}/image-{item.id}.webp" and tin_game.image_file(storage, tv, ref)
    assert tv.script_json["stories"][1]["image"] == script["stories"][1]["image"]

    script["stories"][0]["image"] = "media:999999"
    with pytest.raises(ApiError, match="media:999999: Không thấy ảnh này") as refused:
        mat_cat_ops.save_script(db, tv, script, storage)
    assert refused.value.status == 404 and tv.script_json["stories"][0]["image"] == ref
