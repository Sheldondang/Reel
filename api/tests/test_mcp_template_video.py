"""The MCP tools of "Video mẫu" › "Mặt cắt 2D" (`template_video_*` in mcp_server.py): each one reaches the same
checks and queue as the page (mat_cat_ops.py), and none runs a render, a TTS call or a download itself
(docs/decisions/2026-12-17-template-video-mat-cat-2d.md)."""

import copy
import io

import pytest
from conftest import first_topic, make_user
from PIL import Image
from sqlalchemy import select
from test_mat_cat import sample
from test_mcp import call, grant, mcp_client, payload, rpc  # noqa: F401  (mcp_client is a fixture)
from test_upload_mp4 import make_mp4

from reels_api import mat_cat, remote_media, template_kinds, template_qc
from reels_api.models import Job, McpConnection, TemplateVideoJob, Video
from reels_api.storage import get_storage

TOOLS = {
    "template_video_get",
    "template_video_create",
    "template_video_update_script",
    "template_video_stills",
    "template_video_render",
    "template_video_generate_voice",
    "template_video_attach_voice",
    "template_video_render_final",
    "template_video_publish",
    "template_video_frames",
    "template_video_confirm_qc",
}


@pytest.fixture
def token(mcp_client, db):  # noqa: F811
    _, _, tokens, _ = grant(mcp_client, db)
    return tokens["access_token"]


def refused(result: dict) -> str:
    assert result.get("isError"), result
    return result["content"][0]["text"]


def made(client, db, token, **arguments) -> dict:
    result = call(client, token, "template_video_create", topic_id=first_topic(db).id, **arguments)
    assert not result.get("isError"), result
    return payload(result)


def queued(db, tv_id: int) -> list[Job]:
    db.expire_all()
    return [
        job
        for job in db.scalars(select(Job).where(Job.kind == mat_cat.JOB_KIND).order_by(Job.id))
        if job.params["tv"] == tv_id
    ]


def test_the_tools_are_listed_and_only_reading_is_read_only(mcp_client, token):  # noqa: F811
    catalog = rpc(mcp_client, token, "tools/list").json()["result"]["tools"]
    tools = {item["name"]: item for item in catalog if item["name"].startswith("template_video_")}
    assert set(tools) == TOOLS
    read_only = {name for name, item in tools.items() if item["annotations"]["readOnlyHint"]}
    assert read_only == {"template_video_get", "template_video_frames"}
    # Only the two that reach outside the Studio (a voice service, a member's link) say so.
    outside = {name for name, item in tools.items() if item["annotations"]["openWorldHint"]}
    assert outside == {"template_video_generate_voice", "template_video_attach_voice"}


def test_a_video_made_with_a_script_is_checked_and_read_back(mcp_client, db, token):  # noqa: F811
    tv = made(mcp_client, db, token, script_json=sample())
    assert tv["has_script"] and tv["script_version"] == 1 and tv["sentence_count"] == 15
    assert tv["checks"]["errors"] == [] and tv["status"] == "draft"
    assert tv["template_name"] == mat_cat.TEMPLATE_NAME
    short = payload(call(mcp_client, token, "template_video_get", template_video_id=tv["id"]))
    assert "script_json" not in short and short["checks"]["errors"] == []
    full = payload(call(mcp_client, token, "template_video_get", template_video_id=tv["id"], include_script=True))
    assert full["script_json"] == sample()
    assert "Không tìm thấy video mẫu" in refused(call(mcp_client, token, "template_video_get", template_video_id=99999))


def test_a_bad_script_or_no_idea_is_refused_on_create(mcp_client, db, token):  # noqa: F811
    bad = copy.deepcopy(sample())
    bad["sentences"][5]["fx"] = [{"type": "shake", "at": "@từ không có"}]
    topic_id = first_topic(db).id
    message = refused(call(mcp_client, token, "template_video_create", topic_id=topic_id, script_json=bad))
    assert "Câu 6" in message and "từ không có" in message
    assert "Hãy nhập ý tưởng" in refused(call(mcp_client, token, "template_video_create", topic_id=topic_id))


def test_generate_script_queues_one_script_job_and_writes_nothing_itself(mcp_client, db, token):  # noqa: F811
    tv = made(mcp_client, db, token, idea="Bếp Hoàng Cầm", generate_script=True)
    assert tv["has_script"] is False and tv["step"] == "script" and tv["job_run_id"]
    assert [job.params["step"] for job in queued(db, tv["id"])] == ["script"]
    # Without generate_script nothing is queued: the assistant writes the script itself.
    other = made(mcp_client, db, token, idea="Lọc nước sông")
    assert queued(db, other["id"]) == [] and other["job_run_id"] is None


def test_auto_starts_the_whole_run_with_the_voice_chosen(mcp_client, db, token):  # noqa: F811
    tv = made(mcp_client, db, token, idea="Bếp Hoàng Cầm", auto=True, voice_id="vieneu:Hải Đăng", voice_speed=1.1)
    assert tv["auto"] is True and (tv["voice_id"], tv["voice_speed"]) == ("vieneu:Hải Đăng", 1.1)
    assert [(job.params["step"], job.params.get("auto")) for job in queued(db, tv["id"])] == [("script", True)]
    # With a script already written the run starts from the stills.
    written = made(mcp_client, db, token, idea="Vườn ao chuồng", script_json=sample(), auto=True)
    assert [job.params["step"] for job in queued(db, written["id"])] == ["stills"]


def test_a_saved_script_replaces_the_old_and_a_bad_one_changes_nothing(mcp_client, db, token):  # noqa: F811
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]
    bad = copy.deepcopy(sample())
    bad["sentences"][2]["add"] = [{"id": "zz", "type": "label", "text": "x", "x": 0, "y": 0, "at": "@không có đâu"}]
    message = refused(call(mcp_client, token, "template_video_update_script", template_video_id=tv_id, script_json=bad))
    assert "Câu 3" in message and "không có đâu" in message
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).script_version == 1
    saved = call(
        mcp_client, token, "template_video_update_script", template_video_id=tv_id, script_json=sample("loc-nuoc-song")
    )
    answer = payload(saved)
    assert answer["script_version"] == 2 and answer["checks"]["errors"] == []
    assert answer["script_json"] == sample("loc-nuoc-song")


def test_stills_are_queued_then_shown_as_pictures(mcp_client, db, token, storage):  # noqa: F811
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]
    assert "Chưa có ảnh tĩnh" in refused(call(mcp_client, token, "template_video_stills", template_video_id=tv_id))
    asked = call(mcp_client, token, "template_video_stills", template_video_id=tv_id, make=True, times=[3, 20.5])
    assert not asked.get("isError"), asked
    assert "Đã xếp job dựng ảnh tĩnh" in asked["content"][0]["text"]
    [job] = queued(db, tv_id)
    assert job.params["step"] == "stills" and job.params["times"] == [3, 20.5]
    # What the worker's step leaves (test_mat_cat runs the step itself with render.mjs faked).
    tv = db.get(TemplateVideoJob, tv_id)
    stills = []
    for n, (t, colour) in enumerate([(3, "red"), (20.5, "blue")], start=1):
        frame = io.BytesIO()
        Image.new("RGB", (1080, 1920), colour).save(frame, "JPEG")
        key = f"template-videos/{tv_id}/still-v1-{n:02d}.jpg"
        storage.save_bytes(key, frame.getvalue())
        stills.append({"t": t, "key": key})
    tv.stills, tv.status, job.status = stills, "stills_ready", "done"
    db.commit()
    shown = call(mcp_client, token, "template_video_stills", template_video_id=tv_id, sentences=[2])
    assert not shown.get("isError"), shown
    kinds = [block["type"] for block in shown["content"]]
    assert kinds == ["text", "text", "image"]  # the summary, then only sentence 2's caption and picture
    assert "2 ảnh tĩnh" in shown["content"][0]["text"] and "Ảnh 2 (giây 20.5)" in shown["content"][1]["text"]
    assert shown["content"][2]["mimeType"] == "image/jpeg"


def test_render_steps_wait_for_a_script_a_voice_and_each_other(mcp_client, db, token):  # noqa: F811
    tv_id = made(mcp_client, db, token, idea="Vườn ao chuồng")["id"]
    for name in ("template_video_render", "template_video_generate_voice", "template_video_render_final"):
        assert "kịch bản" in refused(call(mcp_client, token, name, template_video_id=tv_id))
    call(mcp_client, token, "template_video_update_script", template_video_id=tv_id, script_json=sample())
    assert "giọng đọc" in refused(call(mcp_client, token, "template_video_render_final", template_video_id=tv_id))
    draft = payload(call(mcp_client, token, "template_video_render", template_video_id=tv_id))
    assert draft["status"] == "queued" and draft["job_run_id"]
    assert "đang được dựng" in refused(call(mcp_client, token, "template_video_render", template_video_id=tv_id))
    assert "đang được dựng" in refused(
        call(mcp_client, token, "template_video_update_script", template_video_id=tv_id, script_json=sample())
    )
    assert [job.params["step"] for job in queued(db, tv_id)] == ["draft"]


def test_generate_voice_queues_the_voice_step_without_calling_a_voice_service(mcp_client, db, token, monkeypatch):  # noqa: F811
    def no_call(*args, **kwargs):
        raise AssertionError("the tool must leave the voice service to the worker")

    monkeypatch.setattr(mat_cat.tts, "synthesize", no_call)
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]
    answer = payload(call(mcp_client, token, "template_video_generate_voice", template_video_id=tv_id))
    assert answer["status"] == "queued"
    [job] = queued(db, tv_id)
    assert job.id == answer["job_run_id"] and job.params["step"] == "voice"
    assert "đang được dựng" in refused(
        call(mcp_client, token, "template_video_generate_voice", template_video_id=tv_id)
    )


def fetched(body: bytes, seen: list):
    def fake(url, target, max_bytes, too_big, *args, **kwargs):
        seen.append((url, max_bytes))
        target.write_bytes(body)

    return fake


def test_a_voice_link_is_fetched_kept_and_its_timing_queued(mcp_client, db, token, storage, monkeypatch):  # noqa: F811
    seen: list = []
    monkeypatch.setattr(remote_media, "_fetch", fetched(b"RIFF\x00\x00\x00\x00WAVEfmt ", seen))
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]
    url = "https://example.com/giong-doc.wav?dl=1"
    answer = payload(call(mcp_client, token, "template_video_attach_voice", template_video_id=tv_id, voice_url=url))
    assert answer["status"] == "queued"
    assert seen == [(url, mat_cat.MAX_VOICE_BYTES)]
    db.expire_all()
    tv = db.get(TemplateVideoJob, tv_id)
    assert tv.voice_key.endswith(".wav") and storage.path(tv.voice_key).read_bytes().startswith(b"RIFF")
    assert tv.timing_json is None and tv.final_key is None
    [job] = queued(db, tv_id)
    assert job.id == answer["job_run_id"] and job.params["step"] == "timing"
    got = payload(call(mcp_client, token, "template_video_get", template_video_id=tv_id))
    assert got["has_voice"] and got["step"] == "timing"


def test_a_voice_link_without_an_extension_is_told_by_its_bytes(mcp_client, db, token, monkeypatch):  # noqa: F811
    monkeypatch.setattr(remote_media, "_fetch", fetched(b"ID3\x04\x00\x00fake mp3", []))
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]
    url = "https://drive.example.com/uc?export=download&id=abc"
    assert not call(mcp_client, token, "template_video_attach_voice", template_video_id=tv_id, voice_url=url).get(
        "isError"
    )
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).voice_key.endswith(".mp3")


def test_a_bad_or_unreachable_voice_link_is_refused_and_nothing_kept(mcp_client, db, token, monkeypatch):  # noqa: F811
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]

    def attach(url):
        return call(mcp_client, token, "template_video_attach_voice", template_video_id=tv_id, voice_url=url)

    assert "http" in refused(attach("ftp://example.com/giong.wav"))

    def unreachable(*args, **kwargs):
        raise remote_media.RemoteMediaError("Link này không mở được")

    monkeypatch.setattr(remote_media, "_fetch", unreachable)
    assert "Link này không mở được" in refused(attach("https://example.com/giong.wav"))
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).voice_key is None and queued(db, tv_id) == []


def test_publish_sends_the_final_render_once_for_review(mcp_client, db, token, storage, tmp_path):  # noqa: F811
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]

    def publish():
        return call(
            mcp_client,
            token,
            "template_video_publish",
            template_video_id=tv_id,
            title="Vườn ao chuồng",
            caption="Xem Tèo làm vườn!",
            hashtags=["#teotuche"],
            pinned_comment_text="Bạn thích phần nào nhất?",
        )

    assert "Hãy dựng bản cuối" in refused(publish())
    tv = db.get(TemplateVideoJob, tv_id)
    tv.final_key = f"template-videos/{tv_id}/final-v1.mp4"
    storage.save_bytes(tv.final_key, make_mp4(tmp_path, seconds=16))
    tv.status = "final_ready"
    db.commit()
    first = payload(publish())
    assert first["already_sent"] is False and first["status"] == "pending_review"
    assert first["edit_url"].endswith(f"/videos/{first['video_id']}")
    again = payload(publish())
    assert again["already_sent"] is True and again["video_id"] == first["video_id"]
    db.expire_all()
    [video] = db.scalars(select(Video).where(Video.mode == "upload")).all()
    assert video.id == first["video_id"] and video.upload_key == f"matcat-{tv_id}-v1"
    assert db.get(TemplateVideoJob, tv_id).status == "published"


def test_a_read_only_connection_reads_but_starts_nothing(mcp_client, db, token):  # noqa: F811
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]
    row = db.scalar(select(McpConnection))
    row.scopes = "reels:read"
    db.commit()
    assert not call(mcp_client, token, "template_video_get", template_video_id=tv_id).get("isError")
    for name in ("template_video_render", "template_video_generate_voice", "template_video_render_final"):
        assert "chỉ có quyền đọc" in refused(call(mcp_client, token, name, template_video_id=tv_id))
    assert "chỉ có quyền đọc" in refused(
        call(mcp_client, token, "template_video_create", topic_id=first_topic(db).id, idea="x")
    )
    assert queued(db, tv_id) == []


def test_generate_voice_keeps_the_voice_and_speed_it_is_asked_for(mcp_client, db, token):  # noqa: F811
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]
    answer = call(
        mcp_client,
        token,
        "template_video_generate_voice",
        template_video_id=tv_id,
        voice_id="vieneu:Ngọc Huyền",
        voice_speed=1.1,
    )
    assert not answer.get("isError"), answer
    got = payload(call(mcp_client, token, "template_video_get", template_video_id=tv_id))
    assert (got["voice_id"], got["voice_speed"], got["voice_used"]) == ("vieneu:Ngọc Huyền", 1.1, "vieneu:Ngọc Huyền")
    assert call(mcp_client, token, "template_video_generate_voice", template_video_id=tv_id, voice_speed=3)["isError"]


def test_only_the_maker_changes_or_sends_a_template_video_but_anyone_reads_it(mcp_client, db, token):  # noqa: F811
    tv_id = made(mcp_client, db, token, script_json=sample())["id"]
    other = make_user(db, email="binh@doi.vn", name="Trần Văn Bình")
    tv = db.get(TemplateVideoJob, tv_id)
    tv.created_by_id = other.id
    db.commit()
    assert not call(mcp_client, token, "template_video_get", template_video_id=tv_id).get("isError")
    calls = {
        "template_video_update_script": {"script_json": sample()},
        "template_video_stills": {"make": True},
        "template_video_render": {},
        "template_video_generate_voice": {},
        "template_video_attach_voice": {"voice_url": "https://example.com/voice.mp3"},
        "template_video_render_final": {},
        "template_video_publish": {},
    }
    for name, arguments in calls.items():
        assert "Chỉ người tạo video mẫu này" in refused(
            call(mcp_client, token, name, template_video_id=tv_id, **arguments)
        )
    assert queued(db, tv_id) == []
    db.expire_all()
    assert db.get(TemplateVideoJob, tv_id).script_version == 1


@pytest.mark.parametrize("key", ["dai-chien-vs", "review-3d", "tier-list"])
def test_a_template_only_built_by_code_is_made_without_naming_the_mode(mcp_client, db, token, key):  # noqa: F811
    """The tool has no build mode to pick: a template without AI pictures was refused ("chưa có cách dựng đã chọn")."""
    tv = made(mcp_client, db, token, template_key=key, idea="RX 9060 XT đấu RTX 5060 Ti")
    assert tv["build_mode"] == template_kinds.build_modes(template_kinds.get(key))[0]


# --- AI QC (docs/decisions/2026-12-24-ai-qc.md) ---


def with_final(db, tv_id: int) -> TemplateVideoJob:
    """The episode as after its stills and a final that passed the machine's checks."""
    storage, tv = get_storage(), db.get(TemplateVideoJob, tv_id)
    tv.stills = [{"t": 1, "key": "x.jpg"}]
    tv.final_key, tv.status = f"template-videos/{tv_id}/final.mp4", "final_ready"
    path = storage.path(tv.final_key)
    path.parent.mkdir(parents=True, exist_ok=True)
    make_mp4(path.parent, path.name, seconds=2)
    tv.qc_json = {"version": tv.script_version, "final": [{"name": "Khung hình", "value": "đúng", "ok": True}]}
    db.commit()
    return tv


def answers(count: int, **last) -> list[dict]:
    rows = [{"result": "ok", "note": "Đã xem từng khung, đúng"} for _ in range(count)]
    return [*rows[:-1], {**rows[-1], **last}]


def test_an_ai_reviewer_is_named_as_one_and_what_it_could_not_check_stays_visible(mcp_client, db, token):  # noqa: F811
    tv = made(mcp_client, db, token, template_key="review-3d", idea="Chuột X")
    with_final(db, tv["id"])

    def qc(number, report):
        given = {"template_video_id": tv["id"], "round": number, "report": report}
        return call(mcp_client, token, "template_video_confirm_qc", **given)

    assert "đủ 4 mục" in refused(qc(1, answers(3)))
    assert "đã kiểm thế nào" in refused(qc(1, answers(4, note="ok")))
    assert "chưa đạt" in refused(qc(1, answers(4, result="failed", note="Ảnh sai phiên bản")))
    assert "result" not in str(db.get(TemplateVideoJob, tv["id"]).qc_json)
    assert not qc(1, answers(4)).get("isError")
    assert not qc(2, answers(4, result="unchecked", note="AI không nghe được tiếng")).get("isError")
    first, second = payload(call(mcp_client, token, "template_video_get", template_video_id=tv["id"]))["qc"]
    assert first["confirmed"]["by"] == second["confirmed"]["by"] == "ai"
    assert [r["result"] for r in second["confirmed"]["report"]] == ["ok", "ok", "ok", "unchecked"]
    db.expire_all()
    row = db.get(TemplateVideoJob, tv["id"])
    assert template_qc.unchecked(row) == [second["ask"][3]]
    assert template_qc.publish_problem(template_kinds.get("review-3d"), row) is None


def test_an_ai_reviewer_cannot_pass_what_the_machine_measured_as_wrong(mcp_client, db, token):  # noqa: F811
    tv = made(mcp_client, db, token, template_key="review-3d", idea="Chuột X")
    row = with_final(db, tv["id"])
    row.qc_json = {**row.qc_json, "final": [{"name": "Mất tiếng", "value": "ở giây 8", "ok": False}]}
    db.commit()
    given = {"template_video_id": tv["id"], "round": 2, "report": answers(4)}
    assert "hết lỗi máy đo" in refused(call(mcp_client, token, "template_video_confirm_qc", **given))


def test_the_final_is_looked_at_frame_by_frame(mcp_client, db, token):  # noqa: F811
    tv = made(mcp_client, db, token, template_key="review-3d", idea="Chuột X")
    looked = {"template_video_id": tv["id"], "seconds": [0.1, 0.5]}
    assert "chưa có bản nháp" in refused(call(mcp_client, token, "template_video_frames", **looked))
    with_final(db, tv["id"])
    content = call(mcp_client, token, "template_video_frames", **looked)["content"]
    assert [c["type"] for c in content] == ["text", "text", "image", "text", "image"]
