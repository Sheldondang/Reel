""" "Video mẫu" › "Mặt cắt 3D – Sa bàn": the subjects with a scene, the script's checks, the worker's steps around build.mjs
(faked: CI has no Chrome), the longer limit of its MP4 (docs/decisions/2026-12-27-mat-cat-3d-template.md)."""

import json
import os
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import pytest
from conftest import first_topic, login, make_user
from sqlalchemy import select
from test_mat_cat import run_queued
from test_upload_mp4 import make_mp4

from reels_api import mat_cat, mat_cat_3d, template_kinds, template_qc, upload_mp4
from reels_api.errors import ApiError
from reels_api.models import Job, TemplateVideoJob, Video
from reels_api.storage import get_storage

KEY = mat_cat_3d.TEMPLATE_KEY


def script() -> dict:
    return mat_cat_3d.episode_script("moi")


def codes(report: dict, kind: str = "errors") -> list[str]:
    return [item["code"] for item in report[kind]]


@pytest.fixture
def an(client, db):
    make_user(db)
    login(client)
    return client


@pytest.fixture
def topic(db):
    return first_topic(db)


def make(an, topic, **more) -> int:
    made = an.post(
        "/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "build_mode": "code", **more}
    )
    assert made.status_code == 201, made.text
    return made.json()["id"]


# --- the subjects and the checks ---


def test_only_subjects_with_a_scene_are_offered_and_the_blank_frame_is_not(an):
    [card] = [i for i in an.get("/api/template-videos/templates").json()["items"] if i["key"] == KEY]
    assert card["episodes"] == [{"key": "moi", "title": "Khi mối làm tổ dưới nền nhà bạn"}]
    assert card["default_voice"] == {"voice_id": "vieneu:hai-dang", "voice_speed": 1.15}
    assert an.get(f"/api/template-videos/templates/{KEY}/episodes/moi").json() == script()
    for name in ("_trang", "khong-co", ".."):
        assert an.get(f"/api/template-videos/templates/{KEY}/episodes/{name}").status_code in (404, 422)
    others = [i for i in an.get("/api/template-videos/templates").json()["items"] if i["key"] != KEY]
    assert all(i["episodes"] is None for i in others)


@pytest.mark.parametrize("tap", ["_trang", "../moi", "moi/..", "moi;ls", "", None, 3])
def test_a_subject_without_a_scene_or_with_a_strange_name_is_refused(tap):
    report = mat_cat_3d.validate(script() | {"tap": tap}, [])
    assert codes(report) == ["no_scene"] and "chưa có cảnh 3D" in report["errors"][0]["message"]


def test_the_subjects_own_script_passes_and_is_as_long_as_the_video():
    report = mat_cat_3d.validate(script())
    assert report == {"errors": [], "warnings": [], "seconds": 78.5}


def test_the_scenes_words_are_read_from_its_code_and_a_missing_one_names_its_sentence():
    waited = mat_cat_3d.waited_words("moi")
    assert (1, "quét") in waited and (14, "rồi") in waited and len(waited) > 40
    bad = script()
    bad["sentences"][3]["text"] = "Vậy là bạn lấy bình diệt côn trùng."
    found = [e for e in mat_cat_3d.validate(bad, [])["errors"] if e["code"] == "missing_keyword"]
    assert {(e["sentence"], e["keyword"]) for e in found} == {(4, "xịt"), (4, "rụng"), (4, "xong")}
    reworded = script()
    reworded["sentences"][0]["text"] = "Bạn thấy đường đất bò trên tường, QUÉT một phát, tưởng thế là sạch!"
    assert mat_cat_3d.validate(reworded, [])["errors"] == []


def test_the_number_of_sentences_is_the_scenes():
    short = script()
    short["sentences"].pop()
    assert "sentence_count" in codes(mat_cat_3d.validate(short, []))


def test_up_to_180_seconds_pass_with_a_word_about_facebook_and_more_is_refused():
    long = script()
    long["sentences"][0]["text"] += " thêm chữ" * 100
    report = mat_cat_3d.validate(long, [])
    assert 90 < report["seconds"] < 180 and report["errors"] == [] and codes(report, "warnings") == ["long"]
    long["sentences"][1]["text"] += " thêm chữ" * 300
    assert codes(mat_cat_3d.validate(long, [])) == ["too_long"]


def test_banned_words_and_strange_reads_are_refused():
    bad = script()
    bad["sentences"][1]["text"] += " chữa khỏi"
    bad["sentences"][2]["read"] = 5
    assert codes(mat_cat_3d.validate(bad, ["chữa khỏi"])) == ["banned_word", "bad_read"]


def test_the_layout_is_the_one_build_mjs_makes():
    source = (mat_cat_3d.tool_dir() / "build.mjs").read_text(encoding="utf-8")
    assert re.search(r"GAP=\+\(A\.gap\|\|([\d.]+)\)", source)[1] == f"{mat_cat_3d.GAP}".lstrip("0")
    assert re.search(r"LEAD=([\d.]+)", source)[1] == f"{mat_cat_3d.LEAD}".lstrip("0")
    assert "END=+(cur-GAP+.4)" in source and mat_cat_3d.TAIL == 0.4


# --- the steps ---


class Tool:
    """build.mjs and Mặt cắt 2D's matching, faked: keeps what each was asked."""

    def __init__(self, sentences=14):
        self.calls, self.times, self.sentences, self.fails = [], None, sentences, None

    def __call__(self, args, timeout, on_progress=None, folder=None):
        self.calls.append((folder.name if folder else mat_cat.tool_dir().name, args, timeout))
        if folder is None:
            rows = [f"  {n + 1:>2}  {n * 7.0:.2f}–{n * 7.0 + 6:.2f}s" for n in range(self.sentences)]
            return "\n".join(rows) + "\n", 0
        value = lambda name: args[args.index(name) + 1]  # noqa: E731
        with open(value("--times"), encoding="utf-8") as file:
            self.times = json.load(file)["lines"]
        if self.fails:
            return f"LỖI: {self.fails}\n", 1
        if "--stills" in args:
            out = Path(value("--stills"))
            out.mkdir()
            names = [f"t{float(t):.2f}.jpg" for t in value("--at").split(",")] if "--at" in args else None
            for name in names or [f"cau-{n:02d}.jpg" for n in range(1, len(self.times) + 1)]:
                (out / name).write_bytes(b"\xff\xd8" + name.encode())
        else:
            on_progress(0.5)
            Path(value("--out")).write_bytes(b"mp4")
        return "khung 100/100\n", 0


@pytest.fixture
def tool(monkeypatch):
    fake = Tool()
    fake.measured = [{"name": "Khung hình", "value": "đúng", "ok": True}]
    fake.lengths = []

    def measure(file, step, length):
        fake.lengths.append((step, length))
        return list(fake.measured)

    monkeypatch.setattr(mat_cat, "run_render", fake)
    monkeypatch.setattr(template_qc, "measure", measure)
    return fake


def confirm(an, tv_id, number):
    return an.post(f"/api/template-videos/{tv_id}/qc", json={"round": number})


def test_from_an_uploaded_voice_to_the_final(an, db, topic, tool):
    tv_id = make(an, topic, script_json=script())
    page = f"/api/template-videos/{tv_id}"
    assert (an.get(page).json()["voice_id"], an.get(page).json()["voice_speed"]) == ("vieneu:hai-dang", 1.15)

    assert an.post(f"{page}/stills", json={}).status_code == 202
    assert run_queued(db, "stills").status == "done"
    stills = an.get(page).json()["stills"]
    assert len(stills) == 14 and stills[0]["t"] == pytest.approx(0.2 + 3.37 * 0.75, abs=0.01)
    assert confirm(an, tv_id, 1).status_code == 200

    assert an.post(f"{page}/render").status_code == 202
    assert run_queued(db, "draft").status == "done"
    assert "--voice" not in tool.calls[-1][1] and tool.calls[-1][2] >= 1800

    sent = an.post(f"{page}/voice", files={"file": ("giong.wav", b"RIFF....", "audio/wav")})
    assert sent.status_code == 202
    assert run_queued(db, "timing").status == "done"
    assert tool.calls[-1][0] == "video-mat-cat-2d"
    assert an.get(page).json()["timing"][1] == [7.0, 13.0]

    assert an.post(f"{page}/render-final").status_code == 202
    assert run_queued(db, "final").status == "done"
    folder, args, _ = tool.calls[-1]
    assert folder == "video-mat-cat-3d" and "--voice" in args and args[args.index("--tap") + 1] == "moi"
    assert (tool.times[1]["start"], tool.times[1]["end"]) == (7.0, 13.0)
    done = an.get(page).json()
    assert done["status"] == "final_ready" and done["timeline"]["duration"] == pytest.approx(
        14 * 6 + 13 * 0.38 + 0.6, abs=0.06
    )
    assert an.get(done["final_url"]).content == b"mp4"


def test_the_two_review_rounds_stop_the_steps_until_a_member_confirms(an, db, topic, tool):
    tv_id = make(an, topic, script_json=script())
    page = f"/api/template-videos/{tv_id}"
    refused = an.post(f"{page}/render")
    assert (refused.status_code, refused.json()["code"]) == (409, "qc_not_passed")
    assert confirm(an, tv_id, 1).status_code == 409  # nothing to look at yet
    an.post(f"{page}/stills", json={})
    assert run_queued(db, "stills").status == "done"
    an.post(f"{page}/voice", files={"file": ("giong.wav", b"RIFF....", "audio/wav")})
    assert run_queued(db, "timing").status == "done"
    assert an.post(f"{page}/render-final").status_code == 409
    assert confirm(an, tv_id, 1).status_code == 200

    tool.measured = [{"name": "Độ to", "value": "-20 LUFS", "ok": False}]
    an.post(f"{page}/render-final")
    assert run_queued(db, "final").status == "done"
    assert tool.lengths == [("final", (30, 180))]
    second = an.get(page).json()["qc"][1]
    assert {"name": "Giọng đọc đủ mọi câu", "value": "14/14", "ok": True} in second["measured"]
    assert confirm(an, tv_id, 2).status_code == 409  # what was measured is wrong
    tool.measured = [{"name": "Độ to", "value": "-14 LUFS", "ok": True}]
    an.post(f"{page}/render-final")
    assert run_queued(db, "final").status == "done"
    refused = an.post(f"{page}/publish", json={})
    assert (refused.status_code, refused.json()["code"]) == (409, "qc_not_passed")
    assert confirm(an, tv_id, 2).status_code == 200
    assert template_qc.publish_problem(mat_cat_3d, db.get(TemplateVideoJob, tv_id, populate_existing=True)) is None


def test_stills_at_chosen_seconds(an, db, topic, tool):
    tv_id = make(an, topic, script_json=script())
    an.post(f"/api/template-videos/{tv_id}/stills", json={"times": [3, 20.5]})
    assert run_queued(db, "stills").status == "done"
    assert [s["t"] for s in an.get(f"/api/template-videos/{tv_id}").json()["stills"]] == [3, 20.5]


def test_what_stopped_the_build_is_told_to_the_member(an, db, topic, tool):
    tool.fails = "cảnh báo từ cảnh: thiếu từ 4 xịt"
    tv_id = make(an, topic, script_json=script())
    an.post(f"/api/template-videos/{tv_id}/stills", json={})
    assert run_queued(db, "stills").status == "failed"
    assert "thiếu từ 4 xịt" in an.get(f"/api/template-videos/{tv_id}").json()["error"]


def test_a_voice_that_makes_the_video_too_long_is_refused_before_the_render(an, db, topic, tool):
    tv_id = make(an, topic, script_json=script())
    tv = db.get(TemplateVideoJob, tv_id)
    tv.voice_key, tv.timing_json = f"template-videos/{tv_id}/v.wav", [[n * 15.0, n * 15.0 + 14] for n in range(14)]
    tv.qc_json = {"version": tv.script_version, "confirmed": {"1": {"name": "An"}}}
    get_storage().save_bytes(tv.voice_key, b"RIFF")
    db.commit()
    an.post(f"/api/template-videos/{tv_id}/render-final")
    assert run_queued(db, "final").status == "failed" and tool.calls == []


def test_an_automatic_run_of_a_subject_without_a_scene_stops_and_calls_no_ai(an, db, topic, tool):
    tv_id = make(an, topic, idea="Vì sao trời mưa", auto=True)

    def ai(prompt, label):
        raise AssertionError("no AI call for this template")

    assert run_queued(db, "script", ai).status == "failed"
    shown = an.get(f"/api/template-videos/{tv_id}").json()
    assert shown["status"] == "failed" and "chưa có cảnh 3D" in shown["error"]
    assert db.scalar(select(Job).where(Job.kind == mat_cat.JOB_KIND, Job.status == "queued")) is None


def test_an_idea_that_names_a_subject_gives_its_script(an, db, topic, tool):
    tv_id = make(an, topic, idea="Khi mối làm tổ dưới nền nhà bạn")
    an.post(f"/api/template-videos/{tv_id}/generate-script")
    assert run_queued(db, "script", lambda prompt, label: "").status == "done"
    assert an.get(f"/api/template-videos/{tv_id}").json()["script_json"] == script()


def automatic_final(an, db, topic, monkeypatch) -> int:
    """An automatic run up to its queued final: nobody was asked for QC round 1."""

    def voice(db, storage, tv, script, folder):
        (folder / "voice.wav").write_bytes(b"RIFF....")
        return folder / "voice.wav"

    monkeypatch.setattr(mat_cat, "make_voice", voice)
    tv_id = make(an, topic, script_json=script(), idea="mối", auto=True)
    for step in ("stills", "voice"):
        job = run_queued(db, step)
        assert job.status == "done", (job.error, job.error_detail)
    return tv_id


def test_the_final_of_an_automatic_run_that_failed_can_be_rendered_again_without_round_1(
    an, db, topic, tool, monkeypatch
):
    tv_id = automatic_final(an, db, topic, monkeypatch)
    page = f"/api/template-videos/{tv_id}"
    tool.fails = "python.exe: Traceback"
    assert run_queued(db, "final").status == "failed"
    tool.fails = None

    again = an.post(f"{page}/render-final")
    assert again.status_code == 202, again.text
    assert run_queued(db, "final").status == "done"
    assert an.get(page).json()["status"] == "final_ready"
    refused = an.post(f"{page}/publish", json={})  # round 2 is still asked
    assert (refused.status_code, refused.json()["code"]) == (409, "qc_not_passed")
    # The draft and a new voice were never part of that run, and a changed script is a new one.
    assert an.post(f"{page}/render").status_code == 409
    tv = db.get(TemplateVideoJob, tv_id, populate_existing=True)
    tv.script_version += 1
    db.commit()
    assert an.post(f"{page}/render-final").json()["code"] == "qc_not_passed"


def test_what_was_measured_wrong_still_stops_the_final_of_an_automatic_run(an, db, topic, tool, monkeypatch):
    tv_id = automatic_final(an, db, topic, monkeypatch)
    tool.fails = "x"
    run_queued(db, "final")
    tv = db.get(TemplateVideoJob, tv_id, populate_existing=True)
    tv.timeline_json = {"layout": [{"level": "blocking", "issue": "chữ tràn khung", "text": "ABC"}]}
    db.commit()
    refused = an.post(f"/api/template-videos/{tv_id}/render-final")
    assert refused.status_code == 409 and "chữ tràn khung" in refused.text


def spoken(path: Path, *parts: tuple[float, bool]) -> None:
    """A WAV as make_voice writes one sentence: (seconds, whether something is said)."""
    with wave.open(str(path), "wb") as file:
        file.setparams((1, 2, 44100, 0, "NONE", ""))
        for seconds, said in parts:
            count = int(seconds * 44100)
            file.writeframes((b"\x00\x20\x00\xe0" if said else b"\x05\x00\xfb\xff") * (count // 2))


def test_a_voice_the_studio_read_is_not_split_by_guessing(an, db, topic, tool, monkeypatch):
    """Project 56: a pause inside sentence 8 was taken for the end of sentence 7, 2.4 s of picture behind the voice."""

    def voice(db, storage, tv, script, folder):
        for n in range(1, 15):
            inside = [(1.0, True), (1.5, False), (0.5, True)] if n == 8 else [(3.0, True)]
            spoken(folder / f"s{n:02d}.wav", (0.1, False), *inside, (0.3 + mat_cat.SENTENCE_GAP, False))
        (folder / "voice.wav").write_bytes(b"RIFF....")
        return folder / "voice.wav"

    monkeypatch.setattr(mat_cat, "make_voice", voice)
    tv_id = make(an, topic, script_json=script(), idea="mối", auto=True)
    assert run_queued(db, "stills").status == "done"
    before = len(tool.calls)
    job = run_queued(db, "voice")
    assert job.status == "done", (job.error, job.error_detail)
    assert len(tool.calls) == before  # Mặt cắt 2D's matching by pauses is not asked
    timing = an.get(f"/api/template-videos/{tv_id}").json()["timing"]
    at = [n * 4.1 for n in range(14)]
    assert len(timing) == 14
    for (start, end), begins in zip(timing, at, strict=True):
        assert start == pytest.approx(begins + 0.05, abs=0.03) and end == pytest.approx(begins + 3.1, abs=0.03)


def test_a_sentence_without_a_sound_is_told():
    folder = Path(tempfile.mkdtemp())
    spoken(folder / "s01.wav", (1.0, False))
    with pytest.raises(mat_cat.MatCatError, match="Câu 1"):
        mat_cat_3d._voice_times(folder, 1)
    assert mat_cat_3d._voice_times(folder, 2) is None  # not all sentences are there: matched by the pauses


# --- Python on Windows ---


@pytest.mark.parametrize("name", ["mix.py", "words.py"])
def test_the_tools_python_prints_vietnamese_whatever_the_consoles_encoding(name, tmp_path):
    """On a Windows machine a piped Python writes cp1252, which has no "ờ": the print itself stopped the build."""
    source = (mat_cat_3d.tool_dir() / "lib" / name).read_text(encoding="utf-8")
    start = source[: source.index("import numpy")]  # CI has no numpy
    (tmp_path / "start.py").write_text(f"{start}\nprint('lời hơn nền')\nprint('câu', file=sys.stderr)", "utf-8")
    env = {k: v for k, v in os.environ.items() if k != "PYTHONUTF8"} | {"PYTHONIOENCODING": "cp1252"}
    done = subprocess.run([sys.executable, "start.py", "w", "moi"], cwd=tmp_path, env=env, capture_output=True)
    assert done.returncode == 0, done.stderr
    assert done.stdout.decode("utf-8").strip() == "lời hơn nền" and done.stderr.decode("utf-8").strip() == "câu"


def test_python_is_started_in_utf_8_by_the_tool_and_by_the_machine(monkeypatch):
    monkeypatch.delenv("PYTHONUTF8", raising=False)
    monkeypatch.delenv("PYTHONIOENCODING", raising=False)
    source = (mat_cat_3d.tool_dir() / "build.mjs").read_text(encoding="utf-8")
    first_python = source.index("run(PY")
    for name, value in (("PYTHONUTF8", "1"), ("PYTHONIOENCODING", "utf-8")):
        assert mat_cat._env()[name] == value
        assert 0 < source.index(f"{name}:'{value}'") < first_python


# --- the MP4 over 90 seconds ---


def final_of(db, an, topic, storage, tmp_path, key, data, seconds) -> int:
    made = an.post(
        "/api/template-videos", json={"template_key": key, "topic_id": topic.id, "build_mode": "code", **data}
    )
    tv = db.get(TemplateVideoJob, made.json()["id"])
    tv.final_key, tv.status = f"template-videos/{tv.id}/final-v1.mp4", "final_ready"
    tv.qc_json = {"version": tv.script_version, "final": [{"name": "x", "value": "", "ok": True}]}
    tv.qc_json |= {"confirmed": {"1": {"name": "An"}, "2": {"name": "An"}}}
    storage.save_bytes(tv.final_key, make_mp4(tmp_path, seconds=seconds))
    db.commit()
    return tv.id


def test_only_this_template_sends_an_mp4_over_90_seconds(an, db, topic, storage, tmp_path):
    long = final_of(db, an, topic, storage, tmp_path, KEY, {"script_json": script()}, 95)
    sent = an.post(f"/api/template-videos/{long}/publish", json={})
    assert sent.status_code == 200, sent.text
    video = db.get(Video, sent.json()["video_id"])
    assert video.review_status == "pending_review" and video.source_mp4["max_seconds"] == 180
    sample = json.loads((mat_cat.tool_dir() / "kich-ban-mau" / "vuon-ao-chuong.json").read_text(encoding="utf-8"))
    flat = final_of(db, an, topic, storage, tmp_path, mat_cat.TEMPLATE_KEY, {"script_json": sample}, 95)
    refused = an.post(f"/api/template-videos/{flat}/publish", json={})
    assert refused.status_code == 400 and "đến 90 giây" in refused.json()["message"]


def test_the_longer_limit_is_a_limit_too(tmp_path):
    file = tmp_path / "long.mp4"
    file.write_bytes(make_mp4(tmp_path, seconds=8))
    with pytest.raises(ApiError, match="đến 5 giây"):
        upload_mp4.inspect(file, 5)
    assert template_kinds.get(KEY).PUBLISH_SECONDS == 180
