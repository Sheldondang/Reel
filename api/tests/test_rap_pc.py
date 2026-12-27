""" "Video mẫu" › "Ráp PC": the data's checks (the parts exist and fit together, the captions, the sources), the picker,
the steps through a faked render.mjs; the image build checks the real page's layout
(docs/decisions/2026-12-23-rap-pc-template.md)."""

import io
import json
import re
import subprocess
from pathlib import Path

import pytest
from PIL import Image
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)
from test_upload_mp4 import make_mp4

from reels_api import mat_cat, rap_pc, template_kinds
from reels_api.models import MediaItem, TemplateVideoJob, User, Video
from reels_api.videos import motion_cover_second

KEY = rap_pc.TEMPLATE_KEY
TOOL = rap_pc.tool_dir()


def sample() -> dict:
    return json.loads((TOOL / "data" / rap_pc.EXAMPLE).read_text(encoding="utf-8"))


def codes(report: dict, level: str = "errors") -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in report[level]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post("/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, **body})
    assert response.status_code == 201, response.text
    return response.json()


# --- the parts library ---


def test_every_kind_has_a_part_and_every_part_its_photos_and_sources():
    assert {p["kind"] for p in rap_pc.parts().values()} == set(rap_pc.KINDS)
    for id, part in rap_pc.parts().items():
        assert part["name"] and part["sub"] and part["sources"], id
        for image in part["images"]:
            assert (TOOL / "parts" / id / f"{image}.webp").is_file(), f"{id}/{image}"


def test_the_page_and_the_api_agree_on_the_scenes_and_their_lengths():
    text = (TOOL / "config.js").read_text(encoding="utf-8")
    kinds = re.search(r"KINDS=\[([^\]]+)\]", text).group(1).replace("'", "").split(",")
    base = [float(x) for x in re.search(r"BASE=\[([^\]]+)\]", text).group(1).split(",")]
    lead, tail = re.search(r"LEAD=([\d.]+),TAIL=([\d.]+)", text).groups()
    palettes = re.findall(r"^ (\w+):\{halo", text, re.M)
    assert tuple(kinds) == rap_pc.KINDS and base == [float(b) for b in rap_pc.BASE_SECONDS]
    assert (float(lead), float(tail)) == (rap_pc.LEAD, rap_pc.TAIL)
    assert sorted(palettes) == sorted(rap_pc.schema()["properties"]["palette"]["enum"])
    keys = re.search(r"const KEYS = \[([^\]]+)\]", (TOOL / "render.mjs").read_text(encoding="utf-8")).group(1)
    assert tuple(keys.replace("'", "").split(", ")) == rap_pc.SCENES


def test_the_marks_a_voice_line_needs_are_the_clicks_of_its_scene():
    text = (TOOL / "config.js").read_text(encoding="utf-8")
    hits = dict(re.findall(r"(\w+):\[([\d.,]+)\]", re.search(r"HITS=\{(.+?)\};", text).group(1)))
    assert {key: len(v.split(",")) for key, v in hits.items()} == rap_pc.HITS


def test_a_draft_frame_is_drawn_on_the_small_canvas_the_page_made():
    """A draft (540×960) copies each frame to a second canvas; a misspelt name there broke every draft."""
    text = (TOOL / "scene.js").read_text(encoding="utf-8")
    made = re.search(r"small=document\.createElement\('canvas'\),(\w+)=small\.getContext", text).group(1)
    assert re.search(r"(\w+)\.drawImage\(out,0,0,small\.width", text).group(1) == made


# (line, seconds, pauses, expected moments): with pauses the moment is where the voice starts again, without them the
# share of syllables before the mark.
SYNC_CASES = [
    ("một hai, | ba bốn", 2.0, [[0.9, 1.2]], [1.2]),
    ("một hai ba bốn. | năm sáu, | bảy tám", 4.0, [[1.7, 2.1], [2.9, 3.1]], [2.1, 3.1]),
    ("một hai | ba bốn", 2.0, [], [1.0]),
    ("một hai ba", 2.0, [], []),
]


@pytest.mark.parametrize(("line", "seconds", "pauses", "expected"), SYNC_CASES)
def test_a_mark_is_found_where_the_voice_starts_again(line, seconds, pauses, expected):
    code = "import('./sync.mjs').then(s => console.log(JSON.stringify(s.marks(...JSON.parse(process.argv[1])))))"
    done = subprocess.run(
        ["node", "-e", code, json.dumps([line, seconds, pauses])], cwd=TOOL, capture_output=True, text=True, timeout=30
    )
    assert json.loads(done.stdout) == pytest.approx(expected, abs=0.05), done.stderr


def test_the_marks_are_checked_and_never_read_out():
    script = sample()
    assert not any("|" in line for line in rap_pc.voice_lines(script))
    assert dict(rap_pc.voice_pairs(script))["ram"].endswith("Cắm khe hai, rồi khe bốn, cho chạy kênh đôi.")
    script["voice"][4] = "Ram mười sáu ghi ga bai, cắm khe hai, | rồi khe bốn"
    script["voice"][6] = "Chấm tí keo | rồi úp tản lên"
    script["voice"][0] = "Gêm mới, | ra rồi"
    found = codes(rap_pc.validate(script, []), "warnings")
    assert found == [("voice[0]", "voice_sync"), ("voice[4]", "voice_sync"), ("voice[6]", "voice_sync_pause")]


def test_the_form_offers_only_parts_the_template_has():
    offered = rap_pc.schema()["properties"]["parts"]["properties"]
    for kind in rap_pc.KINDS:
        assert offered[kind]["enum"] and all(rap_pc.parts()[id]["kind"] == kind for id in offered[kind]["enum"])


# --- the data's checks ---


def test_the_sample_episode_passes_the_checks():
    report = rap_pc.validate(sample(), [])
    assert report["errors"] == [] and report["warnings"] == []
    assert 49 <= report["seconds"] <= 65


def test_a_part_the_template_does_not_have_is_refused():
    script = sample()
    script["parts"]["gpu"] = "rtx-9999"
    assert [path for path, _ in codes(rap_pc.validate(script, []))] == ["parts.gpu"]


@pytest.mark.parametrize(
    ("part", "specs", "field"),
    [
        ("intel-i5-14400f", {"socket": "AM5"}, "parts.cpu"),
        ("corsair-lpx-16gb-ddr4", {"ram_type": "DDR5"}, "parts.ram"),
        ("idcooling-se-214-xt-argb", {"sockets": ["AM5"], "height_mm": 150}, "parts.cooler"),
        ("idcooling-se-214-xt-argb", {"sockets": ["LGA1700"], "height_mm": 190}, "parts.cooler"),
        ("asus-tuf-b760m-plus-d4", {"socket": "LGA1700", "ram_type": "DDR4", "board_size": "ATX"}, "parts.case"),
        ("asus-dual-rx9060xt-16g", {"length_mm": 420}, "parts.gpu"),
    ],
)
def test_parts_that_do_not_go_together_are_refused(monkeypatch, part, specs, field):
    changed = {**rap_pc.parts(), part: {**rap_pc.parts()[part], "specs": specs}}
    monkeypatch.setattr(rap_pc, "parts", lambda: changed)
    assert codes(rap_pc.validate(sample(), [])) == [(field, "does_not_fit")]


def test_a_caption_phrase_must_fit_on_one_line():
    script = sample()
    script["captions"][2] = "RAM 16GB cắm khe 2 và khe 4 cho chạy kênh đôi"
    script["captions"][3] = "Game nặng | | lắp 1TB"
    assert codes(rap_pc.validate(script, [])) == [
        ("captions[2]", "caption_phrase"),
        ("captions[3]", "caption_phrase"),
    ]


def test_the_requirements_need_an_official_https_source():
    script = sample()
    script["sources"] = [{"title": "Blog", "url": "https://example.com/a"}]
    assert codes(rap_pc.validate(script, []), "warnings") == [("sources", "source_official")]
    script["sources"] = [{"title": "Steam", "url": "http://store.steampowered.com/app/1"}]
    assert codes(rap_pc.validate(script, [])) == [("sources[0].url", "source_url")]


def test_spoken_digits_warn_banned_words_stop_and_a_long_reading_warns():
    script = sample()
    script["voice"][4] = "Ram 16 ghi ga bai. | Cắm khe hai, | rồi khe bốn."
    assert codes(rap_pc.validate(script, []), "warnings") == [("voice[4]", "spoken_digits")]
    script = sample()
    assert ("voice[6]", "banned_word") in codes(rap_pc.validate(script, ["keo tản nhiệt"]))
    script["voice"] = ["một hai ba bốn năm sáu bảy tám chín mười " * 3] * 12
    assert ("voice", "too_long") in codes(rap_pc.validate(script, []), "warnings")
    script["voice"] = ["a b c d e f g h i k l m n o p q r s t u " * 2] * 12
    assert ("voice", "too_long") in codes(rap_pc.validate(script, []))


def test_data_of_the_wrong_shape_is_reported_not_raised():
    for bad in (None, [], {}, {"parts": 1, "voice": 2, "captions": 3, "sources": [4], "game": 5}):
        assert rap_pc.validate(bad, [])["errors"]


def test_title_and_caption_name_the_game_and_the_eight_parts():
    assert rap_pc.title_of(sample()) == "GAME MỚI #01 | PHANTOM BLADE ZERO: PC cần gì?"
    caption = rap_pc.caption_of(sample())
    assert "CPU: i5-14400F" in caption and caption.count("\n") == 9


# --- the picker, the prompt and the steps ---


def test_the_picker_and_the_schema_route_have_the_template(an):  # noqa: F811
    cards = {c["key"]: c for c in an.get("/api/template-videos/templates").json()["items"]}
    assert cards[KEY]["name"] == rap_pc.TEMPLATE_NAME and cards[KEY]["upload_voice"] is False
    served = an.get(f"/api/template-videos/templates/{KEY}/schema").json()
    assert "intel-i5-14400f" in served["properties"]["parts"]["properties"]["cpu"]["enum"]


def test_the_prompt_lists_the_parts_on_the_shelf(topic):  # noqa: F811
    text = rap_pc.prompt(topic, "Phantom Blade Zero")
    assert all(f'"{id}"' in text for id in rap_pc.parts())


def test_the_render_machine_gets_the_page_and_the_parts():
    names = {name for name, file in rap_pc.tool_files() if file.is_file()}
    assert {"scene.js", "config.js", "rap_pc.html"} <= names
    assert "parts/intel-i5-14400f/cpu.webp" in names and not any("node_modules" in n for n in names)


def test_the_steps_run_the_templates_own_tool(an, topic, db, tmp_path, monkeypatch):  # noqa: F811
    calls = []

    def fake(args, timeout, progress=None, folder=None):
        calls.append((args, timeout, folder))
        given = json.loads(Path(args[0]).read_text(encoding="utf-8"))
        assert given["parts"] == sample()["parts"]
        scenes = [{"key": k, "start": n, "dur": 1, "base": 1} for n, k in enumerate(rap_pc.SCENES)]
        output = "TIMELINE " + json.dumps({"total": 12, "scenes": scenes}) + "\nLAYOUT []\n"
        if "--stills" in args:
            out = Path(args[args.index("--out-dir") + 1])
            out.mkdir(parents=True, exist_ok=True)
            (out / "still_00.jpg").write_bytes(b"jpg")
            output += f"STILL 1.5 {out / 'still_00.jpg'}\n"
        elif "--out" in args:
            Path(args[args.index("--out") + 1]).write_bytes(make_mp4(tmp_path, seconds=3))
        return output, 0

    monkeypatch.setattr(mat_cat, "run_render", fake)
    tv = made(an, topic, script_json=sample())
    for route, step in (("stills", "stills"), ("render", "draft")):
        assert an.post(f"/api/template-videos/{tv['id']}/{route}").status_code == 202
        job = run_queued(db, step)
        assert job.status == "done", (job.error, job.error_detail)
    db.expire_all()
    assert all(folder == TOOL for _, _, folder in calls)
    assert [timeout for _, timeout, _ in calls] == [rap_pc.TIMEOUTS["stills"], rap_pc.TIMEOUTS["draft"]]
    assert an.get(f"/api/template-videos/{tv['id']}").json()["status"] == "rendered"
    assert db.query(Video).count() == 0  # nothing goes to Chờ duyệt by itself


def test_the_games_pictures_are_kept_for_the_video_and_given_to_the_render(an, topic, db, storage, tmp_path):  # noqa: F811
    """Any photo of Kho tư liệu will do (a JPEG has no alpha); the data names it by its ref, the render gets a file."""
    picture = io.BytesIO()
    Image.new("RGB", (4000, 2250), "purple").save(picture, "JPEG")
    storage.save_bytes("media/game.jpg", picture.getvalue())
    item = MediaItem(
        kind="photo", storage_key="media/game.jpg", name="game.jpg", created_by_id=db.query(User).first().id
    )
    db.add(item)
    db.commit()
    tv = made(an, topic, script_json=sample())
    ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
    shown = an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": ref})
    assert shown.headers["content-type"] == "image/jpeg"
    assert Image.open(io.BytesIO(shown.content)).size == (3413, 1920)
    script = sample()
    script["game"]["images"] = {"hook": ref, "credit": "Ảnh game: Hãng"}
    assert rap_pc.validate(script, [])["errors"] == []
    given = rap_pc._with_image_files(storage, db.get(TemplateVideoJob, tv["id"]), script, tmp_path, relative=True)
    assert (tmp_path / given["game"]["images"]["hook"]).is_file()
    assert given["game"]["images"]["credit"] == "Ảnh game: Hãng" and script["game"]["images"]["hook"] == ref
    storage.delete(ref.removeprefix("storage:"))
    with pytest.raises(mat_cat.MatCatError, match="Mở đầu"):
        rap_pc._with_image_files(storage, db.get(TemplateVideoJob, tv["id"]), script, tmp_path)


def test_a_game_without_a_pc_version_names_its_own_panels_and_a_picture_needs_a_credit():
    script = sample()
    script["game"] |= {"heading": "CHƯA CÓ BẢN PC", "min_label": "PS5", "rec_label": "PS5 PRO"}
    assert rap_pc.validate(script, [])["errors"] == []
    script["game"]["images"] = {"hook": "storage:template-videos/1/image-1.jpg"}
    assert codes(rap_pc.validate(script, []), "warnings") == [("game.images.credit", "image_credit")]


def test_the_cover_is_a_settled_frame_and_not_the_black_first_one(an, topic, db, storage, tmp_path):  # noqa: F811
    """Every template fades in from black, and the platforms were given the first frame as the cover."""
    tv = db.get(TemplateVideoJob, made(an, topic, script_json=sample())["id"])
    tv.final_key, tv.status = f"template-videos/{tv.id}/final-v1.mp4", "final_ready"
    tv.timeline_json = {"scenes": [{"key": "hook", "start": 0, "dur": 5.08}, {"key": "req", "start": 5.08, "dur": 6}]}
    storage.save_bytes(tv.final_key, make_mp4(tmp_path, seconds=16))
    db.commit()
    video_id = an.post(f"/api/template-videos/{tv.id}/publish", json={}).json()["video_id"]
    db.expire_all()
    video = db.get(Video, video_id)
    assert video.thumbnail_key and motion_cover_second(db, video) == 3.0


def test_each_template_takes_its_cover_from_its_own_scene():
    scenes = [{"key": "hook", "start": 0, "dur": 3}, {"key": "board", "start": 50, "dur": 8.7}]
    seconds = {key: template_kinds.cover_second(kind, {"scenes": scenes}) for key, kind in template_kinds.KINDS.items()}
    assert seconds == {
        "mat-cat-2d": None,
        "huyen-thoai-3d": 2.1,
        "tier-list": 56.0,
        "rap-pc": 2.1,
        "giai-dap": 2.1,
        "dai-chien-vs": 2.1,
        "review-3d": 1.6,
        "deal-tuan": 2.1,
        "hang-re": 2.1,
        "meo-30s": 2.1,
        "cau-hinh-ban": 1.4,
        "giai-dap-ten": 1.1,
        "tin-game": 2.1,
        "mat-cat-3d": None,
    }
    assert template_kinds.cover_second(rap_pc, None) is None


def test_the_video_opens_on_the_same_frame_the_api_names_as_the_cover():
    """render.mjs puts the cover in the MP4 itself (its first frames), for any place that takes the first frame."""
    for kind in template_kinds.KINDS.values():
        if not hasattr(kind, "COVER"):
            continue
        text = (kind.tool_dir() / "render.mjs").read_text(encoding="utf-8")
        scene, latest, share = re.search(r"COVER = \['(\w+)', ([\d.]+)\], COVER_SHARE = ([\d.]+)", text).groups()
        assert ((scene, float(latest)), float(share)) == (kind.COVER, template_kinds.COVER_SHARE), kind.TEMPLATE_KEY
        assert "second(i)" in text


def test_the_template_is_registered_once():
    assert template_kinds.get(KEY) is rap_pc


def test_every_template_has_a_demo_picture_and_a_sample_video_for_its_card():
    """A template without them is an empty dark card on "Video mẫu"."""
    missing = [
        f"{key}/{name}"
        for key, kind in template_kinds.KINDS.items()
        for name in (template_kinds.SAMPLE_VIDEO, template_kinds.SAMPLE_POSTER)
        if kind.sample_file(name) is None
    ]
    assert missing == []
