""" "Video mẫu" › "Mẹo 30 giây": the data's checks, the RAM's moves, the template's own voice and music, the photos, the
steps through a faked render.mjs (docs/decisions/2026-12-25-meo-30s-template.md)."""

import io
import json
import re
import subprocess
from pathlib import Path

import pytest
from PIL import Image, ImageDraw
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import huyen_thoai_3d, mat_cat, meo_30s, template_kinds
from reels_api.models import MediaItem, MusicTrack, TemplateVideoJob, User

KEY = meo_30s.TEMPLATE_KEY
TOOL = meo_30s.tool_dir()


def sample(name: str = meo_30s.EXAMPLE) -> dict:
    return json.loads((TOOL / "data" / name).read_text(encoding="utf-8"))


def codes(report: dict, level: str = "errors") -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in report[level]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post(
        "/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "build_mode": "code", **body}
    )
    assert response.status_code == 201, response.text
    return response.json()


def page(call: str, script: dict, seconds: dict | None = None) -> list[dict]:
    """What config.js, the page's own module, works out for the data: `call` gets (c, data, scenes)."""
    code = (
        "import('./config.js').then(c => { const data = JSON.parse(process.argv[1]); const scenes = c.scenesOf(data);"
        f" console.log(JSON.stringify(({call})(c, data, scenes))) }})"
    )
    given = json.dumps({**script, "voice_seconds": seconds or {}})
    done = subprocess.run(["node", "-e", code, given], cwd=TOOL, capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


SCENES = "(c, data, scenes) => scenes.map(({ id, d, voice }) => ({ id, d, voice }))"
MOVES = "(c, data, scenes) => c.moves(data, scenes)"


# --- the page and the api hold the same numbers ---


def test_the_page_and_the_api_agree_on_the_scenes_and_their_lengths():
    text = (TOOL / "config.js").read_text(encoding="utf-8")
    base = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", re.search(r"BASE = \{(.+?)\}", text).group(1))}
    assert base == meo_30s.BASE_SECONDS
    given = {name: float(re.search(rf"const {name} = ([\d.]+)", text).group(1)) for name in ("LEAD", "TAIL")}
    assert given == {"LEAD": meo_30s.LEAD, "TAIL": meo_30s.TAIL}
    scenes = page(SCENES, sample())
    assert [key for s in scenes for key in s["voice"]] == [key for key, _ in meo_30s.voice_pairs(sample())]
    assert len(scenes) == len(meo_30s.scene_seconds(sample()))


def test_a_long_line_stretches_its_scene_and_a_short_one_keeps_the_movement():
    scenes = {s["id"]: s["d"] for s in page(SCENES, sample(), {"f1": 7.0, "c1": 1.0})}
    assert scenes["f1"] == pytest.approx(0.3 + 7.0 + 0.35) and scenes["c1"] == 4


def test_the_ram_goes_to_the_named_slots_and_the_far_stick_moves_first():
    first, second = page(MOVES, sample())
    assert (first["scene"], first["from"], first["to"]) == ("c1", None, [1, 2])
    assert (second["scene"], second["from"], second["to"]) == ("f1", [1, 2], [2, 4])
    assert second["land"][1] < second["land"][0]  # the stick bound for slot 4 is out of the way before slot 2 is filled


def test_a_stick_already_in_its_slot_stays_and_makes_no_sound():
    script = sample()
    script["causes"][0]["slots"] = [2, 3]
    assert page(MOVES, script)[1]["land"][0] is None  # 2 → 2; only 3 → 4 moves
    sounds = page("(c, data, scenes) => c.cues(data, scenes)", script)
    assert sum(s["name"] == "snap" and s["gain"] == -4 for s in sounds) == 3
    assert all(s["t"] >= 0 for s in sounds)


def test_every_sound_has_its_file():
    names = {
        s["name"]
        for name in (meo_30s.EXAMPLE, "dai-nhat.json")
        for s in page("(c, d, s) => c.cues(d, s)", sample(name))
    }
    assert names and all((TOOL / "sfx" / f"{name}.wav").is_file() for name in names)


# --- the data's checks ---


@pytest.mark.parametrize("name", [meo_30s.EXAMPLE, "dai-nhat.json"])
def test_the_sample_and_the_longest_data_pass(name):
    report = meo_30s.validate(sample(name), [])
    assert report["errors"] == [] and 30 <= report["seconds"] <= 45


def test_the_mainboard_scene_needs_the_slots():
    script = sample()
    del script["causes"][0]["slots"], script["fixes"][0]["slots"]
    assert codes(meo_30s.validate(script, [])) == [("causes[0].slots", "no_slots"), ("fixes.slots", "no_slots")]


def test_two_sticks_cannot_share_a_slot():
    script = sample()
    script["fixes"][0]["slots"] = [2, 2]
    assert codes(meo_30s.validate(script, [])) == [("fixes[0].slots", "same_slot")]
    script["fixes"][0]["slots"] = [2, 5]
    assert codes(meo_30s.validate(script, [])) == [("fixes[0].slots[1]", "range")]


def test_the_photo_scene_needs_a_main_photo_and_no_slots():
    script = sample("dai-nhat.json")
    assert meo_30s.validate(script, [])["errors"] == []
    del script["image"]
    assert codes(meo_30s.validate(script, [])) == [("image", "no_image")]


def test_a_step_shows_one_card_and_a_key_comes_with_its_switch():
    script = sample()
    script["causes"][1]["stat"] = {"label": "2133 MT/s", "value": 17.1, "unit": "GB/s"}
    script["fixes"][0]["key"] = "DEL"
    assert codes(meo_30s.validate(script, [])) == [("causes[1].stat", "one_card"), ("fixes[0].toggle", "key_alone")]


def test_the_sources_are_links():
    script = sample()
    script["sources"] = ["trang của Corsair"]
    assert codes(meo_30s.validate(script, [])) == [("sources[0]", "source_link")]
    script["sources"] = []
    assert codes(meo_30s.validate(script, [])) == [("sources", "too_few")]


def test_digits_open_marks_and_banned_words_stop_and_letters_only_remind():
    script = sample()
    script["causes"][0]["voice"] = "Cắm 2 thanh sát nhau"
    script["causes"][1]["voice"] = "Chưa bật XMP nên ram chạy chậm hơn mức ghi trên hộp"
    script["fixes"][0]["caption"] = "*khe 2 và khe 4"
    report = meo_30s.validate(script, ["ích em pi"])
    assert {("causes[0].voice", "spoken_digits"), ("fixes[0].caption", "caption_marks")} <= set(codes(report))
    assert ("fixes[1].voice", "banned_word") in codes(report)
    assert ("causes[1].voice", "spoken_letters") in codes(report, "warnings")


def test_a_video_under_thirty_seconds_is_pointed_out():
    script = sample()
    del script["causes"][1]
    assert ("fixes", "too_short_video") in codes(meo_30s.validate(script, []), "warnings")


def test_data_of_the_wrong_shape_is_reported_not_raised():
    bad = {"stage": [], "causes": [3, {"slots": 1, "stat": 2}], "fixes": {"a": 1}, "result": [], "sources": 4}
    for script in (None, [], {}, {"problem": 1, "causes": 2, "survey": []}, bad):
        assert meo_30s.validate(script, [])["errors"]


def test_the_caption_follows_the_series_and_lists_the_steps():
    caption = meo_30s.caption_of(sample())
    assert caption.startswith("🔥 MẸO PC #1 | Cắm RAM khe 2 và 4, bật XMP\n1. Cắm khe 2 và 4\n2. Bật xmp")
    assert "Anh em nào bị giống vậy không?" in caption


def test_the_prompt_carries_the_idea_and_the_groups_banned_words(topic):  # noqa: F811
    text = meo_30s.prompt(topic, "RAM 3200 chạy 2133")
    assert "RAM 3200 chạy 2133" in text and '"stage"' in text


# --- the template in the app ---


def track(db, storage, name: str, **fields) -> MusicTrack:
    key = f"music/track-{len(fields)}.mp3"
    storage.save_bytes(key, name.encode())
    row = MusicTrack(name=name, mood="vui", storage_key=key, created_by_id=db.query(User).first().id, **fields)
    db.add(row)
    db.commit()
    return row


def test_a_new_episode_starts_with_the_templates_voice_and_music(an, topic, db, storage):  # noqa: F811
    card = next(c for c in an.get("/api/template-videos/templates").json()["items"] if c["key"] == KEY)
    assert card["default_voice"] == {"voice_id": "vieneu:hai-dang", "voice_speed": 1.25}
    assert card["default_music"] == "Nhạc GG Setup" and card["build_modes"] == ["code"]
    without = made(an, topic, script_json=sample())
    assert without["music"] is None  # the library has no such track: no other one is picked
    track(db, storage, "Nhạc GG Setup")
    tv = made(an, topic, script_json=sample())
    assert (tv["voice_id"], tv["voice_speed"], tv["music"]["name"]) == ("vieneu:hai-dang", 1.25, "Nhạc GG Setup")


def test_a_claimed_track_is_not_picked_and_a_chosen_voice_wins(an, topic, db, storage):  # noqa: F811
    track(db, storage, "Nhạc GG Setup", claimed_on_youtube=True)
    tv = made(an, topic, script_json=sample(), voice_id="", voice_speed=1)
    assert tv["music"] is None and tv["voice_id"] is None and tv["voice_speed"] == 1


def test_other_templates_keep_the_groups_voice_and_no_music(an, topic, db, storage):  # noqa: F811
    track(db, storage, "Nhạc GG Setup")
    body = {"template_key": "hang-re", "topic_id": topic.id, "build_mode": "code", "idea": "Tản 490 nghìn"}
    tv = an.post("/api/template-videos", json=body).json()
    assert tv["voice_id"] is None and tv["voice_speed"] == 1 and tv["music"] is None
    assert template_kinds.get(KEY) is meo_30s


def test_the_render_machine_gets_every_file_of_the_tool():
    missing = [name for name, file in meo_30s.tool_files() if not file.is_file()]
    names = {name for name, _ in meo_30s.tool_files()}
    assert missing == [] and {"scene.js", "config.js", "parts/main.webp", "parts/main.json", "sfx/snap.wav"} <= names


def test_photos_are_sized_and_given_to_the_render_only_in_the_photo_scene(an, topic, db, storage, tmp_path):  # noqa: F811
    picture = Image.new("RGBA", (900, 700))
    ImageDraw.Draw(picture).rectangle((10, 20, 409, 219), fill="red")  # 400×200 in a corner
    out = io.BytesIO()
    picture.save(out, "PNG")
    storage.save_bytes("media/monitor.png", out.getvalue())
    item = MediaItem(
        kind="photo", storage_key="media/monitor.png", name="monitor.png", created_by_id=db.query(User).first().id
    )
    db.add(item)
    db.commit()
    script = sample("dai-nhat.json")
    tv = made(an, topic, script_json=script)
    ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
    kept = Image.open(io.BytesIO(an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": ref}).content))
    assert kept.size == meo_30s.CANVAS
    script["fixes"][1]["image"] = ref
    row = db.get(TemplateVideoJob, tv["id"])
    given = meo_30s._with_image_files(storage, row, script, tmp_path, relative=True)
    assert (tmp_path / given["image"]).is_file() and (tmp_path / given["fixes"][1]["image"]).is_file()
    assert "image" not in given["fixes"][0]
    board = meo_30s._with_image_files(storage, row, {**sample(), "image": ref}, tmp_path)
    assert "image" not in board  # left over from the other scene: the page never asks for it
    storage.delete(ref.removeprefix("storage:"))
    with pytest.raises(mat_cat.MatCatError, match="Cách sửa 2 › Ảnh"):
        meo_30s._with_image_files(storage, row, script, tmp_path)


def test_the_steps_run_with_this_tool_and_one_line_for_each_scene(an, topic, db, monkeypatch):  # noqa: F811
    calls, read = [], []

    def render(args, timeout, progress=None, folder=None):
        calls.append(folder)
        output = 'TIMELINE {"total": 32, "scenes": [{"key": "hook", "start": 0, "dur": 4}]}\nLAYOUT []\n'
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
    steps = (("stills", "stills"), ("render", "draft"), ("generate-voice", "voice"), ("render-final", "final"))
    for route, name in steps:
        response = an.post(f"/api/template-videos/{tv_id}/{route}")
        assert response.status_code == 202, response.text
        job = run_queued(db, name)
        assert job.status == "done", (job.error, job.error_detail)
        db.expire_all()
    assert an.get(f"/api/template-videos/{tv_id}").json()["status"] == "final_ready"
    assert set(calls) == {TOOL} and [key for key, _ in read] == ["hook", "c1", "c2", "f1", "f2", "result", "survey"]
