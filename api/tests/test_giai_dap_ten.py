""" "Video mẫu" › "Giải đáp: đọc tên": the data's checks (phrases, pictures, numbers), the captions' timing, the pictures kept for a
video, the steps through a faked render.mjs (docs/decisions/2026-12-26-giai-dap-ten-template.md)."""

import io
import json
import re
import subprocess
from pathlib import Path

from PIL import Image
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)
from test_upload_mp4 import make_mp4

from reels_api import giai_dap_ten, mat_cat
from reels_api.models import MediaItem, User, Video

KEY = giai_dap_ten.TEMPLATE_KEY
TOOL = giai_dap_ten.tool_dir()


def sample() -> dict:
    return json.loads((TOOL / "data" / giai_dap_ten.EXAMPLE).read_text(encoding="utf-8"))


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
    assert tuple(found["KEYS"]) == giai_dap_ten.SCENES and found["BASE"] == list(giai_dap_ten.BASE_SECONDS)
    assert (found["LEAD"], found["TAIL"]) == (giai_dap_ten.LEAD, giai_dap_ten.TAIL)
    assert found["SYLLABLES_PER_SECOND"] == giai_dap_ten.SYLLABLES_PER_SECOND
    assert tuple(found["MOMENT"]) == giai_dap_ten.TURNS


def test_the_cover_is_the_same_moment_in_the_file_and_in_the_studio():
    text = (TOOL / "render.mjs").read_text(encoding="utf-8")
    scene, second = re.search(r"COVER = \['(\w+)', ([\d.]+)\]", text).groups()
    assert (scene, float(second)) == giai_dap_ten.COVER


def test_every_sound_the_page_plays_is_in_the_tool():
    text = (TOOL / "giai_dap_ten.html").read_text(encoding="utf-8")
    played = set(re.findall(r"cue\([^)]*?,'(\w+)',-\d+", text)) | {"air", "tap1", "tap2", "tap3", "tap4"}
    assert len(played) > 8 and all((TOOL / "sfx" / f"{name}.wav").is_file() for name in played)


# --- the data's checks ---


def test_the_sample_episode_passes_the_checks():
    report = giai_dap_ten.validate(sample(), [])
    assert report["errors"] == [] and report["warnings"] == []
    assert 55 <= report["seconds"] <= giai_dap_ten.LONG_SECONDS


def test_a_caption_has_the_phrases_of_its_voice_line():
    script = sample()
    script["captions"][1] = "Lấy i5-14400F ra mổ thử|Cụm đầu là hạng"
    assert codes(giai_dap_ten.validate(script, [])) == [("captions[1]", "phrases")]


def test_every_line_turns_once_and_has_four_phrases_where_the_picture_follows_them():
    script = sample()
    assert not any("|" in line for line in giai_dap_ten.voice_lines(script))
    assert all(len(giai_dap_ten.MARKS.split(line)) == 4 for line in script["voice"][:8])
    script["voice"][2] = script["voice"][2].replace("||", "|")
    assert codes(giai_dap_ten.validate(script, []), "warnings") == [("voice[2]", "voice_turn")]


def test_the_scenes_cannot_point_nowhere_or_say_the_older_chip_wins():
    script = sample()
    script["gen"]["list"], script["gen"]["pick"] = ["12", "13", "14"], 4
    script["trap"]["new"]["value"] = script["trap"]["old"]["value"]
    script["a"]["image"] = "storage:template-videos/1/image-2.jpg"
    script["sources"][0]["url"] = "http://www.intel.com/"
    assert codes(giai_dap_ten.validate(script, [])) == [
        ("a.image", "not_cut_out"),
        ("gen.pick", "no_cell"),
        ("trap.new.value", "no_gain"),
        ("sources[0].url", "source_url"),
    ]


def test_data_of_the_wrong_shape_is_reported_not_raised():
    for bad in (None, [], {}, {"a": 1, "voice": 2, "captions": 3, "sources": [4], "trap": 5, "gen": {"list": 6}}):
        assert giai_dap_ten.validate(bad, [])["errors"]
        if isinstance(bad, dict):
            assert giai_dap_ten.title_of(bad) and giai_dap_ten.caption_of(bad)


def test_the_caption_reads_the_name_part_by_part():
    assert giai_dap_ten.title_of(sample()).startswith("GIẢI ĐÁP #02 | ")
    assert "👉 14: đời, " in giai_dap_ten.caption_of(sample())


# --- the picker, the prompt, the pictures and the steps ---


def test_the_picker_and_the_schema_route_have_the_template(an):  # noqa: F811
    cards = {c["key"]: c for c in an.get("/api/template-videos/templates").json()["items"]}
    assert cards[KEY]["name"] == giai_dap_ten.TEMPLATE_NAME and cards[KEY]["upload_voice"] is False
    assert an.get(f"/api/template-videos/templates/{KEY}/schema").json() == giai_dap_ten.schema()


def test_the_render_machine_gets_the_page_and_the_sounds():
    names = {name for name, file in giai_dap_ten.tool_files() if file.is_file()}
    assert {"giai_dap_ten.html", "config.js", "sync.mjs", "render.mjs", "sfx/bell.wav"} <= names
    assert len(names) == len(giai_dap_ten.tool_files()) and not any("node_modules" in n for n in names)


def photo(db, storage, name: str, mode: str, kind: str) -> MediaItem:
    data = io.BytesIO()
    Image.new(mode, (60, 40), "purple").save(data, kind)
    storage.save_bytes(f"media/{name}", data.getvalue())
    item = MediaItem(kind="photo", name=name, storage_key=f"media/{name}", created_by_id=db.query(User).first().id)
    db.add(item)
    db.commit()
    return item


def test_pictures_are_kept_for_the_video_and_given_to_the_render(an, topic, db, storage, tmp_path, monkeypatch):  # noqa: F811
    tv = made(an, topic, script_json=sample())
    keep = f"/api/template-videos/{tv['id']}/images"
    refs = [
        an.post(keep, json={"media_id": photo(db, storage, *spec).id}).json()["ref"]
        for spec in (("intel.png", "RGBA", "PNG"), ("amd.png", "RGBA", "PNG"))
    ]
    script = sample()
    script["a"]["image"], script["b"]["image"] = refs
    assert an.put(f"/api/template-videos/{tv['id']}/script", json={"script_json": script}).status_code == 200
    calls = []

    def fake(args, timeout, progress=None, folder=None):
        calls.append((timeout, folder))
        given = json.loads(Path(args[0]).read_text(encoding="utf-8"))
        assert Path(given["a"]["image"]).is_file() and Path(given["b"]["image"]).is_file()
        scenes = [{"key": k, "start": n, "dur": 1, "base": 1} for n, k in enumerate(giai_dap_ten.SCENES)]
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
    assert calls == [(giai_dap_ten.TIMEOUTS["stills"], TOOL), (giai_dap_ten.TIMEOUTS["draft"], TOOL)]
    assert db.query(Video).count() == 0  # nothing goes to Chờ duyệt by itself
