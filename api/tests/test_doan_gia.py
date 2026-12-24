""" "Video mẫu" › "Đoán giá": the choices and the answer, a price given away early, the lines the app writes, the steps
through a faked render.mjs (docs/decisions/2026-12-24-doan-gia-template.md)."""

import io
import json
import subprocess
from datetime import date
from pathlib import Path

import pytest
from PIL import Image
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import doan_gia, huyen_thoai_3d, mat_cat, template_kinds
from reels_api.models import MediaItem, TemplateVideoJob, User

KEY = doan_gia.TEMPLATE_KEY
TOOL = doan_gia.tool_dir()
TODAY = date(2026, 12, 24)


@pytest.fixture(autouse=True)
def fixed_day(monkeypatch):
    monkeypatch.setattr(doan_gia, "today", lambda: TODAY)


def sample(name: str = doan_gia.EXAMPLE) -> dict:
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
        ".map(({ item, ...scene }) => scene))))"
    )
    given = {**script, "voice_seconds": seconds or {}}
    done = subprocess.run(["node", "-e", code, json.dumps(given)], cwd=TOOL, capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


# --- the page and the api hold the same numbers ---


@pytest.mark.parametrize("name", [doan_gia.EXAMPLE, "dai-nhat.json"])
def test_the_page_and_the_api_agree_on_the_lines_the_answers_and_the_lengths(name):
    script = sample(name)
    seconds = {key: doan_gia._read_seconds(line) for key, line in doan_gia.voice_pairs(script)}
    scenes = scenes_of(script, seconds)
    assert [key for s in scenes for key in s["voice"]] == list(seconds)
    assert [s["d"] for s in scenes] == pytest.approx(doan_gia.scene_seconds(script), abs=0.01)
    assert [s["answer"] for s in scenes[1:-1]] == [doan_gia.answer_of(item) for item in script["items"]]


def test_the_countdown_is_silent_and_the_price_line_starts_as_the_price_rolls():
    scene = scenes_of(sample(), {"g1": 3.0, "g1_choices": 5.0, "g1_price": 3.0, "g1_after": 1.5})[1]
    assert scene["voice"] == pytest.approx({"g1": 0.3, "g1_choices": 3.5, "g1_price": 11.4, "g1_after": 14.6})
    assert scene["reveal"] == scene["voice"]["g1_price"]
    assert scene["count"] >= 3.5 + 5.0 and scene["reveal"] - scene["count"] == pytest.approx(doan_gia.COUNT)
    assert doan_gia.COUNT >= 2.5


# --- the lines the app writes ---


def test_the_choices_the_answer_and_the_price_are_read_from_the_shown_numbers():
    lines = dict(doan_gia.voice_pairs(sample()))
    assert lines["g1_choices"] == "A, mười hai triệu. Bê, mười bảy triệu. Hay xê, hai mươi hai triệu?"
    assert lines["g1_price"] == "Đáp án bê, mười bảy triệu ba trăm chín mươi nghìn."
    assert lines["g3_price"].startswith("Đáp án xê, ba triệu")


# --- the data's checks ---


def test_the_sample_and_the_longest_data_pass():
    for name in (doan_gia.EXAMPLE, "dai-nhat.json"):
        report = doan_gia.validate(sample(name), [])
        assert report["errors"] == [] and 35 <= report["seconds"] <= doan_gia.LONG_SECONDS


@pytest.mark.parametrize(
    ("choices", "code"),
    [
        ([12_000_000, 17_000_000, 22_000_000], None),
        ([12_000_000, 18_000_000, 22_000_000], "no_answer"),
        ([15_000_000, 17_000_000, 22_000_000], "choices_close"),
        ([17_000_000, 17_000_000, 22_000_000], "choices_close"),
    ],
)
def test_one_choice_is_the_rounded_price_and_the_others_are_well_apart(choices, code):
    script = sample()
    script["items"][0]["choices"] = choices
    assert codes(doan_gia.validate(script, [])) == ([("items[0].choices", code)] if code else [])


def test_the_right_letter_has_to_move():
    script = sample()
    script["items"][2]["choices"] = [2_600_000, 3_400_000, 4_200_000]
    assert codes(doan_gia.validate(script, [])) == [("items[0].choices", "same_answer")]


@pytest.mark.parametrize(
    ("text", "price", "leaks"),
    [
        ("Card 17.390.000đ đây", 17_390_000, True),
        ("Card 17390000 đồng", 17_390_000, True),
        ("Có 17,39 triệu thôi", 17_390_000, True),
        ("Con này 17tr39", 17_390_000, True),
        ("Hơn mười bảy triệu ba trăm chín mươi nghìn", 17_390_000, True),
        ("Chỉ 490k", 490_000, True),
        ("Đúng 3 triệu", 3_000_000, True),
        ("Ổ Khoảng một triệu bốn trăm bảy mươi nghìn", 1_469_580, True),
        ("RTX 5060 Ti 16GB, bus 128 bit", 17_390_000, False),
        ("Nguồn 650W, 80 Plus Bronze", 1_179_000, False),
        ("Có 3 quạt, dài 300 mm", 3_000_000, False),
        ("Mã 117.390.000", 17_390_000, False),
    ],
)
def test_what_gives_a_price_away(text, price, leaks):
    assert doan_gia._gives_away(text, price) is leaks


def test_a_price_is_not_given_away_before_its_scene():
    script = sample()
    script["title"] = "Đoán giá #01: card 17,39 triệu?"
    script["items"][0]["reveal"]["voice"] = "Món sau chỉ một triệu một trăm bảy mươi chín nghìn."
    script["items"][1]["reveal"]["caption"] = "Đúng 1.179.000đ nhé"  # its own price, already shown
    assert codes(doan_gia.validate(script, [])) == [("title", "price_leak"), ("items[0].reveal.voice", "price_leak")]


def test_the_caption_shows_no_price():
    caption = doan_gia.caption_of(sample())
    assert "1. ASUS DUAL RX 9060 XT" in caption and caption.endswith("(có link tiếp thị)")
    assert not any(doan_gia._gives_away(caption, item["price"]) for item in sample()["items"])


@pytest.mark.parametrize(
    ("day", "code"), [("2026-12-23", None), ("2026-12-22", "price_old"), ("24/12/2026", "checked_date")]
)
def test_a_price_must_have_been_looked_up_today_or_yesterday(day, code):
    script = sample()
    script["items"][1]["checked"] = day
    assert codes(doan_gia.validate(script, [])) == ([("items[1].checked", code)] if code else [])


def test_digits_in_a_voice_line_and_banned_words_stop():
    script = sample()
    script["items"][0]["voice"] = "Card 16 gờ"
    report = doan_gia.validate(script, ["khoe"])
    assert {("items[0].voice", "spoken_digits"), ("hook.voice", "banned_word")} <= set(codes(report))


def test_data_of_the_wrong_shape_is_reported_not_raised():
    bad = {"items": [3, {"price": "x", "choices": 4}, {"price": 5, "choices": [1, "a", None], "reveal": []}]}
    for script in (None, [], {}, {"items": 1, "hook": 2, "end": []}, bad):
        assert doan_gia.validate(script, [])["errors"]


def test_the_prompt_asks_for_no_photo_and_carries_the_idea(topic):  # noqa: F811
    text = doan_gia.prompt(topic, "RX 9060 XT giá 17390000")
    assert "RX 9060 XT giá 17390000" in text and ".webp" not in text and '"fans": [{' not in text


# --- the template in the app ---


def test_the_template_is_only_built_by_code_and_has_no_music_of_its_own(an, topic):  # noqa: F811
    card = next(c for c in an.get("/api/template-videos/templates").json()["items"] if c["key"] == KEY)
    assert card["build_modes"] == ["code"] and card["has_qc"] is False
    assert made(an, topic, script_json=sample())["own_music"] is False
    assert template_kinds.get(KEY) is doan_gia


def test_the_render_machine_gets_every_file_of_the_tool():
    missing = [name for name, file in doan_gia.tool_files() if not file.is_file()]
    names = {name for name, _ in doan_gia.tool_files()}
    assert missing == [] and {"scene.js", "config.js", "sfx/roll.wav"} <= names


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


def test_a_photo_is_kept_and_given_to_the_render(an, topic, db, storage, tmp_path):  # noqa: F811
    picture = Image.new("RGBA", (900, 700))
    picture.paste("red", (10, 20, 410, 220))
    item = library_photo(db, storage, picture)
    tv = made(an, topic, script_json=sample())
    ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
    script = sample()
    script["items"][1]["image"] = ref
    row = db.get(TemplateVideoJob, tv["id"])
    given = doan_gia._with_image_files(storage, row, script, tmp_path, relative=True)
    assert all((tmp_path / one["image"]).is_file() for one in given["items"])
    storage.delete(ref.removeprefix("storage:"))
    with pytest.raises(mat_cat.MatCatError, match="Món 2 › Ảnh"):
        doan_gia._with_image_files(storage, row, script, tmp_path)


def test_the_steps_run_with_this_tool_and_four_lines_for_each_product(an, topic, db, monkeypatch):  # noqa: F811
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
    assert set(calls) == {TOOL} and len(read) == 14 and read[3][0] == "g1_price"
