""" "Video mẫu" › "Review 3D": the data's checks, the marks that tie pictures to the voice, the photos, and the steps
through a faked render.mjs (docs/decisions/2026-12-24-review-3d-template.md)."""

import io
import json
import re
import subprocess
from datetime import date
from pathlib import Path

import pytest
from PIL import Image, ImageDraw
from test_dai_chien_vs import confirm, library_photo, rounds, step, video
from test_mat_cat import an, me, topic  # noqa: F401  (fixtures)

from reels_api import huyen_thoai_3d, mat_cat, review_3d, template_kinds, template_qc
from reels_api.models import TemplateVideoJob

KEY = review_3d.TEMPLATE_KEY
TOOL = review_3d.tool_dir()
TODAY = date(2026, 12, 24)


@pytest.fixture(autouse=True)
def fixed_day(monkeypatch):
    monkeypatch.setattr(review_3d, "today", lambda: TODAY)


def sample(name: str = review_3d.EXAMPLE) -> dict:
    return json.loads((TOOL / "data" / name).read_text(encoding="utf-8"))


def codes(report: dict, level: str = "errors") -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in report[level]]


def made(an, topic, **body) -> dict:  # noqa: F811
    given = {"template_key": KEY, "topic_id": topic.id, "build_mode": "code", **body}
    response = an.post("/api/template-videos", json=given)
    assert response.status_code == 201, response.text
    return response.json()


def in_node(code: str, *given: object):
    command = ["node", "-e", f"import('./config.js').then(c => console.log(JSON.stringify({code})))"]
    command += [json.dumps(x) for x in given]
    done = subprocess.run(command, cwd=TOOL, capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


# --- the page and the api hold the same numbers ---


def test_the_page_and_the_api_agree_on_the_scenes_and_their_lengths():
    text = (TOOL / "config.js").read_text(encoding="utf-8")
    base = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", re.search(r"BASE = \{(.+?)\}", text).group(1))}
    assert base == review_3d.BASE_SECONDS
    for name in ("aula-f75.json", "rx-9060-xt.json"):
        script = sample(name)
        scenes = in_node("c.scenesOf(JSON.parse(process.argv[1])).map(s => [s.id, c.timing(s).dur])", script)
        assert [key for key, _ in scenes] == [key for key, _ in review_3d.voice_pairs(script)]
        assert [seconds for _, seconds in scenes] == pytest.approx(review_3d.scene_seconds(script), abs=0.01)


def test_a_picture_changes_when_the_voice_starts_again():
    """A phrase starts at the end of the pause nearest to where its words should be, and "/" only cuts the caption."""
    scene = {"kind": "part", "voice": "một hai ba bốn| năm sáu/ bảy tám", "caption": "1234|56/78"}
    code = "c.timing(JSON.parse(process.argv[1]), 4, JSON.parse(process.argv[2]))"
    timing = in_node(code, scene, [[1.6, 2.0], [2.9, 3.1]])
    assert timing["phrases"] == pytest.approx([0.3, 2.3])
    assert timing["captions"] == [[0.3, "1234"], [2.3, "56"], [3.4, "78"]]
    assert timing["dur"] == pytest.approx(4.55)


def test_photos_share_the_phrases_unless_told_when_to_appear():
    code = "c.shotTimes(JSON.parse(process.argv[1]), [0.3, 3, 6], 9)"
    assert in_node(code, [{}, {}, {}]) == [0, 3, 6]
    assert in_node(code, [{"at": 1}, {"at": 3}]) == [0, 6]
    assert in_node(code, [{"at": 1}, {"at": 2}, {"at": 2}]) == [0, 3, 6]  # two photos split what is left


# --- QC round 1: the data ---


def test_no_text_goes_lower_than_the_captions_floor_of_every_video():
    """The first episodes had their captions at y 1790, behind the page name and caption of Reels and TikTok."""
    from reels_render import layout

    assert in_node("c.FLOOR") == layout.PROFILES["balanced"].subtitle_bottom


def test_a_photo_cut_close_to_a_rectangular_product_is_not_framed():
    """A keyboard cut to its edge is clear only at its round corners (0.2%): framed, it lost its outer keys."""
    keyboard = "c.isCutout((x, y) => (x + y < 30 ? 0 : 255), 1800, 760)"
    assert in_node(keyboard) is True
    assert in_node("c.isCutout(() => 255, 1800, 760)") is False


def test_the_approved_episode_passes_clean():
    report = review_3d.validate(sample(), [])
    assert (report["errors"], report["warnings"]) == ([], [])
    assert 45 <= report["seconds"] <= review_3d.LONG_SECONDS


def test_another_kind_of_product_passes_and_is_only_asked_for_more_photos():
    report = review_3d.validate(sample("rx-9060-xt.json"), [])
    assert report["errors"] == [] and codes(report, "warnings") == [("parts", "few_photos")]


def test_the_caption_is_cut_like_the_voice_and_nothing_waits_for_a_phrase_that_is_not_there():
    script = sample()
    script["parts"][0]["caption"] = script["parts"][0]["caption"].replace("|", " ")
    script["parts"][1]["shots"][0]["at"] = 6
    script["parts"][2]["panel"]["items"][0]["at"] = 5
    assert codes(review_3d.validate(script, [])) == [
        ("parts[0].caption", "caption_marks"),
        ("parts[1].shots[0].at", "no_phrase"),
        ("parts[2].panel.items[0].at", "no_phrase"),
    ]


def test_digits_and_banned_words_stop_and_only_praise_reminds():
    script = sample()
    script["parts"][0]["voice"] = "Phím dài 32 xăng ti,/ gọn| và khó mờ"
    script["parts"] = script["parts"][:4]
    report = review_3d.validate(script, ["hàn"])
    assert ("parts[0].voice", "spoken_digits") in codes(report)
    assert ("parts[1].voice", "banned_word") in codes(report)
    assert ("parts", "only_praise") in codes(report, "warnings")


@pytest.mark.parametrize(("day", "code"), [("2026-12-22", None), ("2026-12-21", "price_old"), ("", "price_unchecked")])
def test_a_price_needs_a_source_looked_up_within_two_days(day, code):
    script = sample()
    script["parts"][0]["panel"]["items"][0] = {"label": "Giá", "value": "1,2 triệu"}
    assert codes(review_3d.validate(script, [])) == [("sources", "price_source")]
    script["sources"].append(
        {"what": "Giá tại shop", "url": "https://example.com", **({"checked": day} if day else {})}
    )
    assert codes(review_3d.validate(script, [])) == ([("sources[2].checked", code)] if code else [])


def test_a_panel_needs_its_figures_and_bars_need_numbers():
    script = sample("rx-9060-xt.json")
    script["parts"][1]["panel"]["items"][0]["value"] = "nhiều"
    del script["parts"][0]["panel"]["items"][1]["value"]
    assert codes(review_3d.validate(script, [])) == [
        ("parts[0].panel.items[1].value", "missing"),
        ("parts[1].panel.items[0].value", "bar_number"),
    ]


def test_an_episode_over_ninety_seconds_is_refused():
    script = sample()
    line = " ".join(["gõ"] * 75)
    for part in script["parts"]:
        part.update(voice=line, caption="gõ", shots=part["shots"][:1])
        part.pop("panel", None)
        part["shots"][0].pop("at", None)
    assert ("parts", "too_long") in codes(review_3d.validate(script, []))


def test_data_of_the_wrong_shape_is_reported_not_raised():
    for bad in (None, [], {}, {"parts": 2, "hook": 3, "end": [], "sources": [4], "colors": "x"}):
        assert review_3d.validate(bad, [])["errors"]


def test_the_marks_are_never_read_aloud_and_the_caption_names_good_and_bad():
    script = sample()
    assert len(review_3d.voice_lines(script)) == 7
    assert not any(re.search(r"[|/]", line) for line in review_3d.voice_lines(script))
    caption = review_3d.caption_of(script)
    assert "✅ Cảm giác gõ" in caption and "⚠️ Trước khi mua" in caption and "Tìm món khác nếu: Cần phím số" in caption


def test_the_prompt_asks_for_no_photo_and_carries_the_idea(topic):  # noqa: F811
    text = review_3d.prompt(topic, "Chuột X, nguồn ...")
    assert "Chuột X" in text and "data/aula" not in text


# --- photos ---


def test_a_photo_keeps_its_clear_background_and_any_other_is_taken_too(an, topic, db, storage):  # noqa: F811
    cut = Image.new("RGBA", (2400, 1200))
    ImageDraw.Draw(cut).rectangle((400, 300, 1999, 899), fill="red")
    tv = made(an, topic, script_json=sample())
    for picture, mode, size in ((cut, "RGBA", (1800, 900)), (Image.new("RGB", (900, 700), "red"), "RGB", (900, 700))):
        item = library_photo(db, storage, picture)
        ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
        shown = an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": ref})
        kept = Image.open(io.BytesIO(shown.content))
        assert (kept.mode, kept.size) == (mode, size)


def test_every_photo_goes_to_the_render_once_and_a_lost_one_is_named(an, topic, db, storage, tmp_path):  # noqa: F811
    script = sample()
    tv = db.get(TemplateVideoJob, made(an, topic, script_json=script)["id"])
    given = review_3d._with_image_files(storage, tv, script, tmp_path, relative=True)
    names = {shot["photo"] for _, shot in review_3d._shots(given)}
    assert all((tmp_path / name).is_file() for name in names)
    assert len(names) == len({shot["photo"] for _, shot in review_3d._shots(script)}) >= 10
    script["parts"][1]["shots"][2]["photo"] = f"storage:template-videos/{tv.id}/gone.webp"
    with pytest.raises(mat_cat.MatCatError, match="Ý 2 › Ảnh 3"):
        review_3d._with_image_files(storage, tv, script, tmp_path)


def test_the_render_machine_gets_every_file_of_the_tool():
    missing = [name for name, file in review_3d.tool_files() if not file.is_file()]
    names = {name for name, _ in review_3d.tool_files()}
    assert missing == [] and {"scene.js", "config.js", "sfx/nen.flac"} <= names


# --- the steps ---


def test_the_flow_waits_for_both_rounds_and_allows_ninety_seconds(an, topic, db, monkeypatch):  # noqa: F811
    lengths = []

    def render(args, timeout, progress=None, folder=None):
        assert folder == TOOL
        output = 'TIMELINE {"total": 69, "scenes": [{"key": "hook", "start": 0, "dur": 9}]}\nLAYOUT []\n'
        if "--stills" in args:
            out = Path(args[args.index("--out-dir") + 1])
            out.mkdir(parents=True, exist_ok=True)
            (out / "still_00.jpg").write_bytes(b"jpg")
            output += f"STILL 2.7 {out / 'still_00.jpg'}\n"
        elif "--out" in args:
            Path(args[args.index("--out") + 1]).write_bytes(b"mp4")
        return output, 0

    def measure(file, step, length, fps):
        lengths.append(length)
        return [{"name": "Khung hình", "value": "đúng", "ok": True}]

    monkeypatch.setattr(mat_cat, "run_render", render)
    monkeypatch.setattr(template_qc, "measure", measure)
    tv = made(an, topic, script_json=sample())
    assert tv["own_music"] is True
    refused = an.post(f"/api/template-videos/{tv['id']}/render")
    assert (refused.status_code, refused.json()["code"]) == (409, "qc_not_passed")
    step(an, db, tv["id"], "stills", "stills")
    assert confirm(an, tv["id"], 1).status_code == 200
    step(an, db, tv["id"], "render", "draft")
    assert lengths == [review_3d.QC_SECONDS] and rounds(an, tv["id"])[1]["measured"][0]["ok"] is True


def test_a_seventy_second_video_is_right_for_this_template_and_long_for_the_others(tmp_path):
    file = video(tmp_path / "long.mp4", "testsrc2=duration=80", "sine=f=440:r=48000,volume=7.4dB", seconds=70)
    assert [r for r in template_qc.measure(file, "draft", review_3d.QC_SECONDS) if not r["ok"]] == []
    assert [r["name"] for r in template_qc.measure(file, "draft") if not r["ok"]] == ["Thời lượng 30–60 giây"]


def test_the_template_is_registered_and_only_built_by_code(an):  # noqa: F811
    cards = {c["key"]: c for c in an.get("/api/template-videos/templates").json()["items"]}
    assert template_kinds.get(KEY) is review_3d and cards[KEY]["build_modes"] == ["code"]
    assert cards[KEY]["sample_url"] and cards[KEY]["poster_url"]
    assert huyen_thoai_3d.TEMPLATE_KEY in cards
