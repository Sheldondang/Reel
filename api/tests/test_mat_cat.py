""" "Video mẫu" › "Mặt cắt 2D": the script's checks, the job steps, the idempotent send to Chờ duyệt, and a real stills
render through the tool's own render.mjs (docs/decisions/2026-12-17-template-video-mat-cat-2d.md)."""

import copy
import json
from contextlib import contextmanager
from pathlib import Path

import pytest
from conftest import first_topic, login, make_user
from sqlalchemy import select
from test_upload_mp4 import make_mp4

from reels_api import jobs, mat_cat
from reels_api.models import Job, TemplateVideoJob, TemplateVideoRender, Video
from reels_api.storage import get_storage

SAMPLES = sorted((mat_cat.tool_dir() / "kich-ban-mau").glob("*.json"))


def sample(name="vuon-ao-chuong") -> dict:
    return json.loads((mat_cat.tool_dir() / "kich-ban-mau" / f"{name}.json").read_text(encoding="utf-8"))


@pytest.fixture
def me(db):
    return make_user(db)


@pytest.fixture
def an(client, me):
    login(client)
    return client


@pytest.fixture
def topic(db):
    return first_topic(db)


def codes(report: dict, kind: str = "errors") -> list[str]:
    return [item["code"] for item in report[kind]]


# --- the checks (spec section 5) ---


@pytest.mark.parametrize("path", SAMPLES, ids=lambda p: p.stem)
def test_the_three_sample_scripts_pass_the_checks(path):
    report = mat_cat.validate(json.loads(path.read_text(encoding="utf-8")), [])
    assert report["errors"] == []
    assert 50 <= report["seconds"] <= 70


def test_a_keyword_missing_from_its_sentence_is_named(an):
    script = sample()
    script["sentences"][2]["add"] = [{"id": "zz", "type": "label", "text": "x", "x": 0, "y": 0, "at": "@không có đâu"}]
    report = mat_cat.validate(script, [])
    [one] = [e for e in report["errors"] if e["code"] == "missing_keyword"]
    assert (one["sentence"], one["keyword"]) == (3, "không có đâu")
    assert "Câu 3" in one["message"] and "không có đâu" in one["message"]


def test_a_keyword_is_matched_without_case_or_punctuation():
    script = sample()
    words = script["sentences"][0]["text"].replace("*", "").replace("^", "").replace("~", "").split()
    script["sentences"][0]["tween"] = [{"id": "teo", "at": f"@{words[1].upper().strip('.,!?')}+0.2", "set": {"x": 1}}]
    assert "missing_keyword" not in codes(mat_cat.validate(script, []))


def test_ids_types_poses_and_tools_are_checked():
    script = sample()
    script["sentences"][0]["add"] = [{"id": "teo", "type": "khong-co"}]  # id of the character in the world, bad type
    script["sentences"][1]["tween"] = [{"id": "ma", "set": {"pose": "bay", "tool": "kiem"}}]
    script["sentences"][1]["remove"] = ["ma-nua"]
    script["sentences"][2]["fx"] = [{"type": "no-ro"}]
    found = set(codes(mat_cat.validate(script, [])))
    assert {"duplicate_id", "bad_type", "unknown_id", "bad_fx"} <= found
    script["sentences"][1]["tween"] = [{"id": "teo", "set": {"pose": "bay", "tool": "kiem"}}]
    assert {"bad_pose", "bad_tool"} <= set(codes(mat_cat.validate(script, [])))


def test_a_script_over_ninety_seconds_is_refused_and_one_outside_fifty_to_seventy_only_warned():
    script = sample()
    script["meta"]["syllablesPerSec"] = 2.0
    assert "too_long" in codes(mat_cat.validate(script, []))
    script["meta"]["syllablesPerSec"] = 3.4  # about 80 seconds: warned, not refused
    report = mat_cat.validate(script, [])
    assert "too_long" not in codes(report) and "duration" in codes(report, "warnings")


def test_a_sentence_where_teo_does_nothing_is_only_warned():
    script = sample()
    script["sentences"][4].pop("tween", None)
    report = mat_cat.validate(script, [])
    assert report["errors"] == [] and any(w["sentence"] == 5 for w in report["warnings"])


def test_the_groups_banned_words_block():
    script = sample()
    script["sentences"][1]["text"] = "Nhưng bài này *chữa khỏi* mọi thứ,"
    [one] = [e for e in mat_cat.validate(script, ["chữa khỏi"])["errors"] if e["code"] == "banned_word"]
    assert one["sentence"] == 2 and one["keyword"] == "chữa khỏi"


def test_what_the_engine_can_draw_is_read_from_the_engine():
    lists = mat_cat.engine_lists()
    assert {"character", "pig", "tank"} <= set(lists["type"])
    assert {"dig", "stir", "yoke"} <= set(lists["pose"]) and {"shovel", "ladle"} <= set(lists["tool"])


def test_the_detailed_fire_shapes_are_offered_to_scripts():
    lists = mat_cat.engine_lists()
    assert {"log", "bowdrill", "tinder", "teepee", "magnifier", "light"} <= set(lists["type"])
    assert {"saw", "kneel"} <= set(lists["pose"]) and "magnifier" in lists["tool"]


def test_the_fire_sample_script_passes_the_checks():
    script = json.loads((mat_cat.tool_dir() / "kich-ban-mau" / "tao-lua.json").read_text(encoding="utf-8"))
    assert mat_cat.validate(script, [])["errors"] == []


def test_the_voice_text_is_one_sentence_a_line_without_colour_marks():
    lines = mat_cat.voice_lines(sample())
    assert len(lines) == 15 and not any(c in line for line in lines for c in "*^~")


# --- the API ---


def test_a_bad_script_is_refused_on_save_with_the_sentence_and_keyword(an, topic):
    made = an.post("/api/template-videos", json={"topic_id": topic.id, "idea": "Vườn ao chuồng"})
    assert made.status_code == 201, made.text
    tv_id = made.json()["id"]
    bad = copy.deepcopy(sample())
    bad["sentences"][5]["fx"] = [{"type": "shake", "at": "@từ không có"}]
    refused = an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": bad})
    assert refused.status_code == 422
    assert "Câu 6" in refused.json()["message"] and "từ không có" in refused.json()["message"]
    saved = an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": sample()})
    assert saved.status_code == 200 and saved.json()["script_version"] == 1
    assert an.get(f"/api/template-videos/{tv_id}").json()["checks"]["errors"] == []


def test_a_step_waits_for_a_script_and_two_steps_never_run_at_once(an, db, topic):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "idea": "x"}).json()["id"]
    assert an.post(f"/api/template-videos/{tv_id}/render").status_code == 409
    an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": sample()})
    first = an.post(f"/api/template-videos/{tv_id}/stills")
    assert first.status_code == 202 and first.json()["job_run_id"]
    assert an.get(f"/api/template-videos/{tv_id}").json()["status"] == "stills_running"
    assert an.post(f"/api/template-videos/{tv_id}/render").status_code == 409
    assert an.post(f"/api/template-videos/{tv_id}/render-final").status_code == 409  # also has no voice
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": sample()}).status_code == 409


def test_the_voice_script_is_one_line_a_sentence(an, topic):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    text = an.get(f"/api/template-videos/{tv_id}/voice-script.txt")
    assert text.status_code == 200 and len(text.text.strip().split("\n")) == 15


def test_a_voice_needs_wav_or_mp3(an, topic):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    refused = an.post(f"/api/template-videos/{tv_id}/voice", files={"file": ("giong.ogg", b"abc", "audio/ogg")})
    assert refused.status_code == 415
    sent = an.post(f"/api/template-videos/{tv_id}/voice", files={"file": ("giong.wav", b"RIFF....", "audio/wav")})
    assert sent.status_code == 202
    assert an.get(f"/api/template-videos/{tv_id}").json()["has_voice"]


def test_hand_edited_timing_is_kept_in_order(an, topic):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    good = [[i * 4.0, i * 4.0 + 3.5] for i in range(15)]
    assert an.put(f"/api/template-videos/{tv_id}/timing", json={"timing": good}).json()["timing"] == good
    assert an.put(f"/api/template-videos/{tv_id}/timing", json={"timing": good[:3]}).status_code == 422
    overlapping = [*good[:4], [10.0, 20.0], *good[5:]]
    assert an.put(f"/api/template-videos/{tv_id}/timing", json={"timing": overlapping}).status_code == 422


def ready_to_send(db, an, topic, storage, tmp_path) -> int:
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    tv = db.get(TemplateVideoJob, tv_id)
    tv.final_key = f"template-videos/{tv_id}/final-v{tv.script_version}.mp4"
    storage.save_bytes(tv.final_key, make_mp4(tmp_path, seconds=16))
    tv.status = "final_ready"
    db.commit()
    return tv_id


def test_sending_for_review_makes_one_video_and_sending_again_makes_no_second(an, db, topic, storage, tmp_path):
    tv_id = ready_to_send(db, an, topic, storage, tmp_path)
    body = {
        "title": "Vườn ao chuồng",
        "caption": "Chúc mừng!",
        "hashtags": ["#teotuche"],
        "pinned_comment_text": "Bạn nghĩ sao?",
    }
    first = an.post(f"/api/template-videos/{tv_id}/publish", json=body)
    assert first.status_code == 200, first.text
    assert first.json()["already_sent"] is False
    again = an.post(f"/api/template-videos/{tv_id}/publish", json=body)
    assert again.json() == first.json() | {"already_sent": True, "template_video": again.json()["template_video"]}
    assert again.json()["video_id"] == first.json()["video_id"]
    videos = db.scalars(select(Video).where(Video.mode == "upload")).all()
    assert (
        len(videos) == 1
        and videos[0].review_status == "pending_review"
        and videos[0].upload_key == f"matcat-{tv_id}-v1"
    )
    assert an.get(f"/api/template-videos/{tv_id}").json()["status"] == "published"
    # Its words and music are in the file: the video's page only posts it.
    assert an.get(f"/api/videos/{videos[0].id}").json()["upload"]["complete"] is True


def test_a_changed_script_may_be_sent_again_as_a_new_video(an, db, topic, storage, tmp_path):
    tv_id = ready_to_send(db, an, topic, storage, tmp_path)
    an.post(f"/api/template-videos/{tv_id}/publish", json={})
    an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": sample("loc-nuoc-song")})
    assert an.post(f"/api/template-videos/{tv_id}/publish", json={}).status_code == 409  # no final render of v2 yet


def test_nothing_is_sent_before_a_final_render(an, topic):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    assert an.post(f"/api/template-videos/{tv_id}/publish", json={}).status_code == 409


# --- the worker's steps ---


def run_queued(db, kind_step: str, call=None) -> Job:
    job = db.scalar(select(Job).where(Job.kind == mat_cat.JOB_KIND, Job.status == "queued").order_by(Job.id.desc()))
    assert job is not None and job.params["step"] == kind_step
    job.status = "running"
    db.commit()

    @contextmanager
    def same():
        yield db

    jobs.run_job(job.id, same, get_storage(), call)
    db.refresh(job)
    return job


def test_a_failed_render_marks_only_its_video_failed_with_a_log(an, db, topic, monkeypatch):
    first = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    other = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample("bep-hoang-cam")}).json()[
        "id"
    ]
    an.post(f"/api/template-videos/{first}/stills")
    monkeypatch.setattr(mat_cat, "run_render", lambda *a, **k: ("Lỗi giả: Chrome không mở được", 1))
    job = run_queued(db, "stills")
    assert job.status == "failed"
    db.expire_all()
    failed = an.get(f"/api/template-videos/{first}").json()
    assert failed["status"] == "failed" and "ảnh tĩnh" in failed["error"]
    assert "Chrome không mở được" in failed["renders"][0]["log"]
    assert an.get(f"/api/template-videos/{other}").json()["status"] == "draft"
    assert an.post(f"/api/template-videos/{first}/stills").status_code == 202  # may be tried again


def test_the_voice_timing_comes_from_the_renderers_own_matching(an, db, topic, monkeypatch):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    an.post(f"/api/template-videos/{tv_id}/voice", files={"file": ("giong.wav", b"RIFF....", "audio/wav")})
    lines = "\n".join(f"  {i + 1:>2}  {i * 4 + 0.5:.2f}–{i * 4 + 3.9:.2f}s" for i in range(15))
    seen = {}

    def fake(args, timeout, on_progress=None):
        seen["args"] = args
        return f"Tách câu theo 14 khoảng nghỉ dài.\nThời gian từng câu theo giọng:\n{lines}\n", 0

    monkeypatch.setattr(mat_cat, "run_render", fake)
    assert run_queued(db, "timing").status == "done"
    assert "--voice" in seen["args"] and "--stills" in seen["args"]
    timing = an.get(f"/api/template-videos/{tv_id}").json()["timing"]
    assert len(timing) == 15 and timing[0] == [0.5, 3.9] and timing[14] == [56.5, 59.9]


def test_stills_are_asked_of_render_mjs_per_sentence_and_kept(an, db, topic, monkeypatch, tmp_path):
    """The step's own work with render.mjs faked (CI has no Chrome or `npm install` of the tool; the image build draws a
    real still): the seconds it asks for, the files it reports being stored, the sentences' times being kept."""
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    assert an.post(f"/api/template-videos/{tv_id}/stills", json={"times": [3, 20.5]}).status_code == 202
    seen = {}

    def fake(args, timeout, on_progress=None):
        seen["args"] = args
        lines = []
        for t in args[args.index("--stills") + 1].split(","):
            file = tmp_path / f"still_{t}s.jpg"
            file.write_bytes(b"\xff\xd8fake")
            lines.append(f"→ {file}")
        return "\n".join(lines) + "\n", 0

    monkeypatch.setattr(mat_cat, "run_render", fake)
    job = run_queued(db, "stills")
    assert job.status == "done", (job.error, job.error_detail)
    assert seen["args"][seen["args"].index("--stills") + 1] == "3,20.5"
    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert done["status"] == "stills_ready" and [s["t"] for s in done["stills"]] == [3, 20.5]
    image = an.get(done["stills"][0]["url"])
    assert image.status_code == 200 and image.content[:2] == b"\xff\xd8"
    assert db.scalar(select(TemplateVideoRender).where(TemplateVideoRender.job_id == tv_id)).ok is True


def test_without_times_there_is_a_still_per_sentence_at_three_quarters(an, db, topic, monkeypatch, tmp_path):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    an.post(f"/api/template-videos/{tv_id}/stills")
    seen = {}

    def fake(args, timeout, on_progress=None):
        seen["times"] = args[args.index("--stills") + 1].split(",")
        files = []
        for n in range(len(seen["times"])):
            file = tmp_path / f"s{n}.jpg"
            file.write_bytes(b"\xff\xd8x")
            files.append(f"→ {file}")
        return "\n".join(files), 0

    monkeypatch.setattr(mat_cat, "run_render", fake)
    assert run_queued(db, "stills").status == "done"
    times = mat_cat.sentence_times(sample())
    assert len(seen["times"]) == 15
    assert [float(t) for t in seen["times"]] == [round(a + (b - a) * 0.75, 2) for a, b in times]


def test_the_tool_folder_is_found():
    assert Path(mat_cat.tool_dir(), "render.mjs").is_file()


def test_a_voice_is_read_sentence_by_sentence_by_the_studios_voice_service(an, db, topic, monkeypatch, tmp_path):
    import subprocess

    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    heard: list[str] = []
    mp3 = tmp_path / "x.mp3"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=300:duration=0.5", str(mp3)], check=True
    )

    def fake_speech(text, key, voice_id=None, speed=1.0, words=None):
        heard.append(text)
        return mp3.read_bytes()

    monkeypatch.setattr(mat_cat.tts, "synthesize", fake_speech)
    monkeypatch.setattr(
        mat_cat,
        "run_render",
        lambda *a, **k: ("\n".join(f"{i + 1} {i * 1.2:.2f}–{i * 1.2 + 0.5:.2f}s" for i in range(15)), 0),
    )
    assert an.post(f"/api/template-videos/{tv_id}/generate-voice").status_code == 202
    assert an.post(f"/api/template-videos/{tv_id}/generate-voice").status_code == 409
    job = run_queued(db, "voice")
    assert job.status == "done", (job.error, job.error_detail)
    assert heard == mat_cat.voice_lines(sample())  # one call per sentence, in order, no colour marks
    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert done["has_voice"] and len(done["timing"]) == 15 and done["status"] == "draft"
    wav = get_storage().path(db.get(TemplateVideoJob, tv_id).voice_key)
    seconds = float(
        subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(wav)],
            capture_output=True,
            text=True,
        ).stdout
    )
    assert 17.5 < seconds < 18.5  # 15 × (0.5 s + 0.7 s of silence)


def test_a_voice_made_again_reads_only_the_sentences_that_changed(an, db, topic, monkeypatch, tmp_path):
    """Spec section 8.2: each sentence is kept by (voice, text), so changing one sentence pays for that one only, and
    another voice reads them all again."""
    import subprocess

    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    heard: list[tuple[str, str | None]] = []
    mp3 = tmp_path / "x.mp3"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=300:duration=0.5", str(mp3)], check=True
    )

    def fake_speech(text, key, voice_id=None, speed=1.0, words=None):
        heard.append((text, voice_id))
        return mp3.read_bytes()

    monkeypatch.setattr(mat_cat.tts, "synthesize", fake_speech)
    monkeypatch.setattr(
        mat_cat,
        "run_render",
        lambda *a, **k: ("\n".join(f"{i + 1} {i * 1.2:.2f}–{i * 1.2 + 0.5:.2f}s" for i in range(15)), 0),
    )

    def made_voice() -> list[str]:
        heard.clear()
        assert an.post(f"/api/template-videos/{tv_id}/generate-voice").status_code == 202
        job = run_queued(db, "voice")
        assert job.status == "done", (job.error, job.error_detail)
        return [text for text, _ in heard]

    assert made_voice() == mat_cat.voice_lines(sample())
    assert made_voice() == []  # nothing changed: nothing is read again
    changed = sample()
    changed["sentences"][3]["text"] += " thật"
    assert an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": changed}).status_code == 200
    assert made_voice() == [mat_cat.voice_lines(changed)[3]]
    db.expire_all()
    assert an.get(f"/api/template-videos/{tv_id}").json()["has_voice"]
    group = db.get(type(topic), topic.id)
    group.voice_id = "vieneu:Hải Đăng"
    db.commit()
    assert made_voice() == mat_cat.voice_lines(changed)  # another voice: every sentence again
    assert {voice for _, voice in heard} == {"vieneu:Hải Đăng"}


@pytest.mark.parametrize("path", SAMPLES, ids=lambda p: p.stem)
def test_every_sample_script_saves_through_the_api(an, topic, path):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "idea": path.stem}).json()["id"]
    saved = an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": sample(path.stem)})
    assert saved.status_code == 200, saved.text
    assert saved.json()["has_script"] is True


def test_a_server_without_the_engine_folder_says_so_instead_of_a_500(an, topic, monkeypatch, tmp_path):
    """The api image once shipped without tools/video-mat-cat-2d: every save died with FileNotFoundError."""
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "idea": "x"}).json()["id"]
    script = sample()
    monkeypatch.setenv("MATCAT_DIR", str(tmp_path))
    saved = an.put(f"/api/template-videos/{tv_id}/script", json={"script_json": script})
    assert saved.status_code == 503
    assert saved.json()["code"] == "engine_missing" and "MATCAT_DIR" in saved.json()["message"]


def test_the_voice_is_the_one_chosen_else_the_groups_role_voice_else_the_groups(an, db, topic, monkeypatch, tmp_path):
    """Spec sections 2 (step 5) and 8.1: a voice and speed may be chosen for the video and are kept on it; without one
    the group's "Giọng đọc theo vai" role `all` reads it, then the group's voice. Another speed reads every line again."""
    import subprocess

    group = db.get(type(topic), topic.id)
    group.voice_id = "vieneu:Trí Phương"
    group.voice_format = {
        "mode": "single",
        "roles": [{"role": "all", "source": "provider", "voice": "vieneu:Hải Đăng"}],
    }
    db.commit()
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    assert an.get(f"/api/template-videos/{tv_id}").json()["voice_used"] == "vieneu:Hải Đăng"
    heard: list[tuple[str | None, float]] = []
    mp3 = tmp_path / "x.mp3"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=300:duration=0.5", str(mp3)], check=True
    )

    def fake_speech(text, key, voice_id=None, speed=1.0, words=None):
        heard.append((voice_id, speed))
        return mp3.read_bytes()

    monkeypatch.setattr(mat_cat.tts, "synthesize", fake_speech)
    monkeypatch.setattr(
        mat_cat,
        "run_render",
        lambda *a, **k: ("\n".join(f"{i + 1} {i * 1.2:.2f}–{i * 1.2 + 0.5:.2f}s" for i in range(15)), 0),
    )

    def made_voice(**body) -> set[tuple[str | None, float]]:
        heard.clear()
        assert an.post(f"/api/template-videos/{tv_id}/generate-voice", json=body).status_code == 202
        job = run_queued(db, "voice")
        assert job.status == "done", (job.error, job.error_detail)
        return set(heard)

    assert made_voice() == {("vieneu:Hải Đăng", 1.0)} and len(heard) == 15
    assert made_voice(voice_id="vieneu:Ngọc Huyền", voice_speed=1.2) == {("vieneu:Ngọc Huyền", 1.2)}
    assert len(heard) == 15
    db.expire_all()
    kept = an.get(f"/api/template-videos/{tv_id}").json()
    assert (kept["voice_id"], kept["voice_speed"], kept["voice_used"]) == (
        "vieneu:Ngọc Huyền",
        1.2,
        "vieneu:Ngọc Huyền",
    )
    assert made_voice() == set()  # the same voice and speed again: every line kept
    assert made_voice(voice_speed=1.0) == {("vieneu:Ngọc Huyền", 1.0)}  # another speed: read again, voice kept
    assert made_voice(voice_id="") == {("vieneu:Hải Đăng", 1.0)}  # empty: back to the group's role voice
    group.voice_format = {}
    db.commit()
    assert made_voice() == {("vieneu:Trí Phương", 1.0)}  # no role: the group's voice


def test_a_bad_voice_or_speed_is_refused_and_nothing_queued(an, db, topic):
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    refused = an.post(f"/api/template-videos/{tv_id}/generate-voice", json={"voice_speed": 3})
    assert refused.status_code == 422 and "Tốc độ đọc" in refused.json()["message"]
    assert an.post(f"/api/template-videos/{tv_id}/generate-voice", json={"voice_id": "a b c"}).status_code == 422
    assert db.scalar(select(Job).where(Job.kind == mat_cat.JOB_KIND)) is None
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).voice_speed is None


def test_the_cost_is_told_before_the_ai_writes_or_the_studio_reads(an, db, topic):
    """Spec section 9: "AI viết kịch bản" and "Tạo giọng" say what they cost first: which AI is called once, and how many
    sentences (and characters) the chosen voice still has to read; VieNeu is free, ElevenLabs is paid by character."""
    group = db.get(type(topic), topic.id)
    group.voice_id, group.voice_format = "pNInz6obpgDQGcFmaJgB", {}
    db.commit()
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()}).json()["id"]
    lines = mat_cat.voice_lines(sample())

    cost = an.get(f"/api/template-videos/{tv_id}/cost").json()
    assert cost["script"]["ai"].startswith("Claude") and cost["script"]["free"] is cost["script"]["local"] is False
    assert cost["voice"] == {
        "voice": "pNInz6obpgDQGcFmaJgB",
        "service": "ElevenLabs",
        "free": False,
        "sentences": 15,
        "to_read": 15,
        "characters": sum(len(line) for line in lines),
    }

    get_storage().save_bytes(mat_cat.line_key(tv_id, "pNInz6obpgDQGcFmaJgB", lines[0]), b"mp3")
    kept = an.get(f"/api/template-videos/{tv_id}/cost").json()["voice"]
    assert (kept["to_read"], kept["characters"]) == (14, sum(len(line) for line in lines[1:]))
    faster = an.get(f"/api/template-videos/{tv_id}/cost", params={"voice_speed": 1.2}).json()["voice"]
    assert faster["to_read"] == 15  # another speed is read again

    vieneu = an.get(f"/api/template-videos/{tv_id}/cost", params={"voice_id": "vieneu:Hải Đăng"}).json()["voice"]
    assert (vieneu["voice"], vieneu["service"], vieneu["free"]) == ("vieneu:Hải Đăng", "VieNeu", True)
    assert an.get(f"/api/template-videos/{tv_id}/cost", params={"voice_speed": 3}).status_code == 422
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).voice_speed is None  # asking the cost changes nothing


def fake_pipeline(monkeypatch, tmp_path) -> list[str]:
    """render.mjs and the voice service faked for a whole run: the stills, the voice timing and an MP4 for --out. Returns
    the list each render's kind is appended to."""
    import subprocess

    mp3 = tmp_path / "x.mp3"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=300:duration=0.5", str(mp3)], check=True
    )
    monkeypatch.setattr(mat_cat.tts, "synthesize", lambda *a, **k: mp3.read_bytes())
    mp4 = make_mp4(tmp_path, seconds=16)
    rendered: list[str] = []

    def fake(args, timeout, on_progress=None):
        if "--out" in args:
            rendered.append("video")
            Path(args[args.index("--out") + 1]).write_bytes(mp4)
            return "ok", 0
        if "--voice" in args:
            rendered.append("timing")
            return "\n".join(f"{i + 1} {i * 4 + 0.5:.2f}–{i * 4 + 3.9:.2f}s" for i in range(15)), 0
        rendered.append("stills")
        files = []
        for n, _ in enumerate(args[args.index("--stills") + 1].split(",")):
            file = tmp_path / f"auto{n}.jpg"
            file.write_bytes(b"\xff\xd8x")
            files.append(f"→ {file}")
        return "\n".join(files), 0

    monkeypatch.setattr(mat_cat, "run_render", fake)
    return rendered


def test_auto_mode_runs_each_step_once_from_the_idea_to_cho_duyet(an, db, topic, monkeypatch, tmp_path):
    """Spec section 2, "Tự động": the idea, then script → checks → stills → voice → final → Chờ duyệt one after another,
    without the draft; the voice and speed chosen on the form are the ones read."""
    rendered = fake_pipeline(monkeypatch, tmp_path)
    made = an.post(
        "/api/template-videos",
        json={"topic_id": topic.id, "idea": "Vườn ao chuồng", "auto": True, "voice_id": "vieneu:Hải Đăng"},
    )
    assert made.status_code == 201, made.text
    assert (made.json()["auto"], made.json()["voice_id"], made.json()["status"]) == (
        True,
        "vieneu:Hải Đăng",
        "script_running",
    )
    tv_id = made.json()["id"]
    writes = []

    def ai(prompt, label):
        writes.append(label)
        return json.dumps(sample())

    for step in ("script", "stills", "voice", "final"):
        job = run_queued(db, step, ai)
        assert job.status == "done", (step, job.error, job.error_detail)
    assert len(writes) == 1 and rendered == ["stills", "timing", "video"]
    assert db.scalar(select(Job).where(Job.kind == mat_cat.JOB_KIND, Job.status == "queued")) is None
    db.expire_all()
    done = an.get(f"/api/template-videos/{tv_id}").json()
    assert (done["status"], done["auto"], done["draft_url"]) == ("published", False, None)
    video = db.get(Video, done["video_id"])
    assert video.review_status == "pending_review" and video.name == "Mô hình vườn ao chuồng"
    assert [j.params["step"] for j in db.scalars(select(Job).where(Job.kind == mat_cat.JOB_KIND).order_by(Job.id))] == [
        "script",
        "stills",
        "voice",
        "final",
    ]


def test_auto_mode_stops_where_the_ais_script_fails_the_checks_and_says_why(an, db, topic):
    """A script that fails the checks is kept for a member to fix, and nothing further is paid for."""
    bad = sample()
    bad["sentences"][0]["add"] = ["@khong-co"]
    tv_id = an.post("/api/template-videos", json={"topic_id": topic.id, "idea": "Thử", "auto": True}).json()["id"]
    assert run_queued(db, "script", lambda prompt, label: json.dumps(bad)).status == "done"
    assert db.scalar(select(Job).where(Job.kind == mat_cat.JOB_KIND, Job.status == "queued")) is None
    db.expire_all()
    stopped = an.get(f"/api/template-videos/{tv_id}").json()
    assert stopped["status"] == "failed" and stopped["auto"] is False
    assert stopped["error"].startswith("Chế độ Tự động dừng ở bước kịch bản")


def test_auto_mode_needs_an_idea_and_step_mode_queues_nothing(an, db, topic):
    refused = an.post("/api/template-videos", json={"topic_id": topic.id, "idea": "", "auto": True})
    assert refused.status_code == 422
    stepwise = an.post("/api/template-videos", json={"topic_id": topic.id, "idea": "Thử", "voice_speed": 1.2}).json()
    assert (stepwise["auto"], stepwise["status"], stepwise["voice_speed"]) == (False, "draft", 1.2)
    assert db.scalar(select(Job).where(Job.kind == mat_cat.JOB_KIND)) is None


def test_the_page_waits_on_every_state_the_api_calls_busy():
    """The page's BUSY list (web/src/components/templateVideo/types.ts) once missed "voice_running", so while the Studio
    read the voice the page neither polled fast nor locked its buttons."""
    import re

    types = Path(__file__).resolve().parents[2] / "web" / "src" / "components" / "templateVideo" / "types.ts"
    block = re.search(r"export const BUSY: TemplateStatus\[\] = \[(.*?)\];", types.read_text(encoding="utf-8"), re.S)
    assert block, "BUSY not found in types.ts"
    assert set(re.findall(r'"(\w+)"', block.group(1))) == set(mat_cat.BUSY)


# --- the spoken line of a sentence (spec section 8.2) ---


def test_a_sentence_is_read_from_its_read_line_and_shown_from_its_text():
    script = sample()
    script["sentences"][0]["text"] = "Đào ao *2,5 m*, rộng ^30 m²^."
    script["sentences"][0]["read"] = "Đào ao hai mét rưỡi, rộng ba mươi mét vuông."
    lines = mat_cat.voice_lines(script)
    assert lines[0] == "Đào ao hai mét rưỡi, rộng ba mươi mét vuông."
    assert lines[1] == " ".join(mat_cat._words(script["sentences"][1]["text"]))  # no read line: the text, unmarked
    script["sentences"][0]["read"] = "  "
    assert mat_cat.voice_lines(script)[0] == " ".join(mat_cat._words(script["sentences"][0]["text"]))  # empty: the text


def test_a_number_left_as_digits_is_warned_and_a_read_line_silences_it():
    script = sample()
    script["sentences"][2]["text"] = "Nhưng ao sâu *3 m* thì nguy hiểm,"
    script["sentences"][2]["add"] = []
    warned = [w for w in mat_cat.validate(script, [])["warnings"] if w["code"] == "spoken_digits"]
    [three] = [w for w in warned if w["sentence"] == 3]
    assert "read" in three["message"]
    script["sentences"][2]["read"] = "Nhưng ao sâu ba mét thì nguy hiểm,"
    still = [w["sentence"] for w in mat_cat.validate(script, [])["warnings"] if w["code"] == "spoken_digits"]
    assert 3 not in still and len(still) == len(warned) - 1


def test_a_bad_read_line_or_a_banned_word_in_it_is_refused():
    script = sample()
    script["sentences"][1]["read"] = ["không", "phải", "chữ"]
    assert "bad_read" in codes(mat_cat.validate(script, []))
    script["sentences"][1]["read"] = "x" * 301
    assert "bad_read" in codes(mat_cat.validate(script, []))
    script["sentences"][1]["read"] = "Nhưng bài này chữa khỏi mọi thứ,"
    [one] = [e for e in mat_cat.validate(script, ["chữa khỏi"])["errors"] if e["code"] == "banned_word"]
    assert one["sentence"] == 2


# --- deleting (docs/decisions/2026-12-23-delete-template-video.md) ---


def _made(an, topic) -> int:
    made = an.post("/api/template-videos", json={"topic_id": topic.id, "script_json": sample()})
    assert made.status_code == 201
    return made.json()["id"]


def test_the_maker_deletes_a_template_video_with_its_files(an, db, topic):
    tv_id = _made(an, topic)
    key = f"template-videos/{tv_id}/draft.mp4"
    file = get_storage().path(key)
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes(b"x")
    assert an.delete(f"/api/template-videos/{tv_id}").status_code == 204
    assert an.get(f"/api/template-videos/{tv_id}").status_code == 404
    assert not get_storage().exists(key)


def test_a_teammate_does_not_delete_it(an, db, topic):
    tv_id = _made(an, topic)
    db.get(TemplateVideoJob, tv_id).created_by_id = make_user(db, email="khac@example.com").id
    db.commit()
    refused = an.delete(f"/api/template-videos/{tv_id}")
    assert (refused.status_code, refused.json()["code"]) == (403, "not_owner")
    assert an.get(f"/api/template-videos/{tv_id}").status_code == 200


def test_it_is_not_deleted_while_a_step_is_waiting_or_running(an, db, topic):
    tv_id = _made(an, topic)
    assert an.post(f"/api/template-videos/{tv_id}/stills").status_code == 202
    assert an.delete(f"/api/template-videos/{tv_id}").status_code == 409
    # A job still in the queue holds the video whatever its status says.
    db.get(TemplateVideoJob, tv_id).status = "failed"
    db.commit()
    assert an.delete(f"/api/template-videos/{tv_id}").status_code == 409


def test_deleting_a_sent_one_keeps_the_video_in_cho_duyet(an, db, topic, me):
    tv_id = _made(an, topic)
    video = Video(topic="Đã gửi", knowledge_topic_id=topic.id, created_by_id=me.id)
    db.add(video)
    db.flush()
    tv = db.get(TemplateVideoJob, tv_id)
    tv.status, tv.video_id = "published", video.id
    db.commit()
    video_id = video.id
    assert an.delete(f"/api/template-videos/{tv_id}").status_code == 204
    db.expire_all()
    assert db.get(Video, video_id) is not None
