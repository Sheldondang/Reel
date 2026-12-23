""" "Video mẫu" › "Giải đáp": the data's checks (phrases, pictures, numbers), the captions' timing, the pictures kept for a
video, the steps through a faked render.mjs (docs/decisions/2026-12-23-giai-dap-template.md)."""

import io
import json
import re
import subprocess
from pathlib import Path

import pytest
from PIL import Image
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)
from test_upload_mp4 import make_mp4

from reels_api import giai_dap, mat_cat, template_kinds
from reels_api.models import MediaItem, User, Video

KEY = giai_dap.TEMPLATE_KEY
TOOL = giai_dap.tool_dir()


def sample() -> dict:
    return json.loads((TOOL / "data" / giai_dap.EXAMPLE).read_text(encoding="utf-8"))


def codes(report: dict, level: str = "errors") -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in report[level]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post("/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, **body})
    assert response.status_code == 201, response.text
    return response.json()


def node(code: str, *args: object):
    done = subprocess.run(
        ["node", "--input-type=module", "-e", code, json.dumps(args)],
        cwd=TOOL,
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


def test_the_page_and_the_api_agree_on_the_scenes_and_their_lengths():
    found = node("import * as c from './config.js'; console.log(JSON.stringify(c))")
    assert tuple(found["KEYS"]) == giai_dap.SCENES and found["BASE"] == list(giai_dap.BASE_SECONDS)
    assert (found["LEAD"], found["TAIL"]) == (giai_dap.LEAD, giai_dap.TAIL)
    assert found["SYLLABLES_PER_SECOND"] == giai_dap.SYLLABLES_PER_SECOND
    assert tuple(found["MOMENT"]) == giai_dap.TURNS


def test_the_cover_is_the_same_moment_in_the_file_and_in_the_studio():
    text = (TOOL / "render.mjs").read_text(encoding="utf-8")
    scene, second = re.search(r"COVER = \['(\w+)', ([\d.]+)\]", text).groups()
    assert (scene, float(second)) == giai_dap.COVER


def test_every_sound_the_page_plays_is_in_the_tool():
    text = (TOOL / "giai_dap.html").read_text(encoding="utf-8")
    played = set(re.findall(r"cue\([^)]*?,'(\w+)',-\d+", text)) | {"air", "tap1", "tap2", "tap3", "tap4"}
    assert len(played) > 8 and all((TOOL / "sfx" / f"{name}.wav").is_file() for name in played)


# (phrases, seconds, pauses, expected starts): a phrase starts where the voice starts again after a pause near it, else at
# its share of the syllables.
STARTS = [
    (["một hai,", "ba bốn"], 2.0, [[0.9, 1.2]], [0, 1.2]),
    (["một hai ba bốn.", "năm sáu,", "bảy tám"], 4.0, [[1.7, 2.1], [2.9, 3.1]], [0, 2.1, 3.1]),
    (["một hai", "ba bốn"], 2.0, [], [0, 1.0]),
    (["một hai ba"], 2.0, [], [0]),
]


@pytest.mark.parametrize(("phrases", "seconds", "pauses", "expected"), STARTS)
def test_a_phrase_starts_where_the_voice_starts_again(phrases, seconds, pauses, expected):
    code = "import {starts} from './sync.mjs'; console.log(JSON.stringify(starts(...JSON.parse(process.argv[1]))))"
    assert node(code, phrases, seconds, pauses) == pytest.approx(expected, abs=0.05)


def test_the_picture_turns_on_the_phrase_after_the_double_mark():
    code = "import {plan} from './sync.mjs'; console.log(JSON.stringify(plan(...JSON.parse(process.argv[1]))))"
    plan = node(code, "test1", "một hai ba bốn năm, | sáu bảy tám, || chín mười", 6.0, [[2.6, 3.0], [4.6, 5.0]])
    assert plan["phrases"] == pytest.approx([0.2, 3.2, 5.2]) and plan["moment"] == pytest.approx(5.2)
    assert node(code, "test1", "một || hai", 1.0, [])["moment"] == 2.2  # never before the scene can show it


# --- the data's checks ---


def test_the_sample_episode_passes_the_checks():
    report = giai_dap.validate(sample(), [])
    assert report["errors"] == [] and report["warnings"] == []
    assert 60 <= report["seconds"] <= giai_dap.LONG_SECONDS


def test_a_caption_has_the_phrases_of_its_voice_line():
    script = sample()
    script["captions"][1] = "Mỗi khung hình, | CPU làm trước"
    script["captions"][8] = "Anh em chơi Full HD hay 2K, | dùng cặp CPU, card nào? | | có lệch không nhé."
    assert codes(giai_dap.validate(script, [])) == [("captions[1]", "phrases"), ("captions[8]", "phrases")]


def test_a_caption_phrase_must_fit_on_one_line():
    script = sample()
    script["captions"][7] = script["captions"][7].replace("cứ lên 5070,", "cứ mạnh dạn lên thẳng RTX 5070 luôn đi nhé,")
    assert codes(giai_dap.validate(script, [])) == [("captions[7]", "caption_phrase")]


def test_the_marks_are_checked_and_never_read_out():
    script = sample()
    assert not any("|" in line for line in giai_dap.voice_lines(script))
    script["voice"][2] = script["voice"][2].replace("||", "|")
    script["voice"][8] = script["voice"][8].replace("|", "||", 1)
    script["voice"][4] = script["voice"][4].replace("mười gêm", "10 gêm")
    assert codes(giai_dap.validate(script, []), "warnings") == [
        ("voice[2]", "voice_turn"),
        ("voice[4]", "spoken_digits"),
        ("voice[8]", "voice_turn"),
    ]


def test_the_numbers_must_drop_and_the_sources_be_https():
    script = sample()
    script["tests"][0]["value"] = 140
    script["sources"][0]["url"] = "http://www.techspot.com/"
    assert codes(giai_dap.validate(script, [])) == [("tests[0].value", "no_drop"), ("sources[0].url", "source_url")]


def test_a_products_picture_is_a_cut_out_and_a_games_picture_is_credited():
    script = sample()
    script["cpu"]["image"] = "storage:template-videos/1/image-2.jpg"
    script["tests"][1] = {**script["tests"][1], "image": "storage:template-videos/1/image-3.jpg", "credit": ""}
    report = giai_dap.validate(script, [])
    assert codes(report) == [("cpu.image", "not_cut_out")]
    assert codes(report, "warnings") == [("tests[1].credit", "image_credit")]


def test_banned_words_and_a_long_reading():
    assert ("tip.stamp", "banned_word") in codes(giai_dap.validate(sample(), ["giữ chân"]))
    script = sample()
    script["voice"] = [" ".join(["dài"] * 60)] * 9
    assert ("voice", "too_long") in codes(giai_dap.validate(script, []))


def test_data_of_the_wrong_shape_is_reported_not_raised():
    for bad in (None, [], {}, {"tests": 1, "voice": 2, "captions": 3, "sources": [4], "cpu": 5, "verdicts": 6}):
        assert giai_dap.validate(bad, [])["errors"]
        if isinstance(bad, dict):
            assert giai_dap.title_of(bad) and giai_dap.caption_of(bad)


def test_title_and_caption_come_from_the_question_and_the_answer():
    assert giai_dap.title_of(sample()) == "GIẢI ĐÁP #01 | RYZEN 5 5600 CẮM RTX 5070 có phí card không?"
    assert "2K: ĐỠ PHÍ. Lên card trước." in giai_dap.caption_of(sample())


# --- the picker, the prompt, the pictures and the steps ---


def test_the_picker_and_the_schema_route_have_the_template(an):  # noqa: F811
    cards = {c["key"]: c for c in an.get("/api/template-videos/templates").json()["items"]}
    assert cards[KEY]["name"] == giai_dap.TEMPLATE_NAME and cards[KEY]["upload_voice"] is False
    assert an.get(f"/api/template-videos/templates/{KEY}/schema").json() == giai_dap.schema()


def test_the_prompt_has_the_question_and_the_sample(topic):  # noqa: F811
    text = giai_dap.prompt(topic, "i5-12400F với RTX 5060")
    assert "i5-12400F với RTX 5060" in text and "HOGWARTS LEGACY" in text


def test_the_render_machine_gets_the_page_and_the_sounds():
    names = {name for name, file in giai_dap.tool_files() if file.is_file()}
    assert {"giai_dap.html", "config.js", "sync.mjs", "render.mjs", "sfx/bell.wav"} <= names
    assert len(names) == len(giai_dap.tool_files()) and not any("node_modules" in n for n in names)


def photo(db, storage, name: str, mode: str, kind: str) -> MediaItem:
    data = io.BytesIO()
    Image.new(mode, (60, 40), "purple").save(data, kind)
    storage.save_bytes(f"media/{name}", data.getvalue())
    item = MediaItem(kind="photo", name=name, storage_key=f"media/{name}", created_by_id=db.query(User).first().id)
    db.add(item)
    db.commit()
    return item


def test_pictures_are_kept_for_the_video_and_given_to_the_render(an, topic, db, storage, tmp_path, monkeypatch):  # noqa: F811
    """A cut-out stays a PNG, any other photo becomes a JPEG, and the render gets files."""
    tv = made(an, topic, script_json=sample())
    keep = f"/api/template-videos/{tv['id']}/images"
    refs = [
        an.post(keep, json={"media_id": photo(db, storage, *spec).id}).json()["ref"]
        for spec in (("chip.png", "RGBA", "PNG"), ("game.png", "RGB", "PNG"))
    ]
    assert refs[0].endswith(".png") and refs[1].endswith(".jpg")
    script = sample()
    script["cpu"]["image"], script["tests"][0]["image"] = refs
    assert an.put(f"/api/template-videos/{tv['id']}/script", json={"script_json": script}).status_code == 200
    calls = []

    def fake(args, timeout, progress=None, folder=None):
        calls.append((timeout, folder))
        given = json.loads(Path(args[0]).read_text(encoding="utf-8"))
        assert Path(given["cpu"]["image"]).is_file() and Path(given["tests"][0]["image"]).is_file()
        assert "image" not in given["card"]
        scenes = [{"key": k, "start": n, "dur": 1, "base": 1} for n, k in enumerate(giai_dap.SCENES)]
        output = "TIMELINE " + json.dumps({"total": 9, "scenes": scenes}) + "\nLAYOUT []\n"
        if "--stills" in args:
            out = Path(args[args.index("--out-dir") + 1])
            out.mkdir(parents=True, exist_ok=True)
            (out / "still_00.jpg").write_bytes(b"jpg")
            output += f"STILL 1.5 {out / 'still_00.jpg'}\n"
        else:
            Path(args[args.index("--out") + 1]).write_bytes(make_mp4(tmp_path, seconds=3))
        return output, 0

    monkeypatch.setattr(mat_cat, "run_render", fake)
    for route, step in (("stills", "stills"), ("render", "draft")):
        assert an.post(f"/api/template-videos/{tv['id']}/{route}").status_code == 202
        job = run_queued(db, step)
        assert job.status == "done", (job.error, job.error_detail)
    assert calls == [(giai_dap.TIMEOUTS["stills"], TOOL), (giai_dap.TIMEOUTS["draft"], TOOL)]
    assert db.query(Video).count() == 0  # nothing goes to Chờ duyệt by itself


def test_the_cover_is_taken_from_the_question():
    timeline = {"scenes": [{"key": "hook", "start": 0, "dur": 7.0}]}
    assert template_kinds.cover_second(giai_dap, timeline) == 3.0
