""" "Video mẫu" › "Cấu hình bẩn": the prices and the wallet, the sound tags, the white backdrop, the template's own voice
and music, the steps through a faked render.mjs (docs/decisions/2026-12-25-cau-hinh-ban-template.md)."""

import io
import json
import re
import subprocess
from pathlib import Path

import pytest
from PIL import Image, ImageDraw
from test_mat_cat import an, me, run_queued, topic  # noqa: F401  (fixtures)

from reels_api import cau_hinh_ban, huyen_thoai_3d, mat_cat, template_kinds
from reels_api.models import MediaItem, TemplateVideoJob, User

KEY = cau_hinh_ban.TEMPLATE_KEY
TOOL = cau_hinh_ban.tool_dir()


def sample(name: str = cau_hinh_ban.EXAMPLE) -> dict:
    return json.loads((TOOL / "data" / name).read_text(encoding="utf-8"))


def codes(script: object, level: str = "errors", banned: list[str] | None = None) -> list[tuple[str | None, str]]:
    return [(i["keyword"], i["code"]) for i in cau_hinh_ban.validate(script, banned or [])[level]]


def made(an, topic, **body) -> dict:  # noqa: F811
    response = an.post(
        "/api/template-videos", json={"template_key": KEY, "topic_id": topic.id, "build_mode": "code", **body}
    )
    assert response.status_code == 201, response.text
    return response.json()


def page(call: str, script: dict, seconds: dict | None = None, gaps: dict | None = None) -> list:
    """What config.js, the page's own module, works out for the data: `call` gets (c, data, scenes)."""
    code = (
        "import('./config.js').then(c => { const data = JSON.parse(process.argv[1]); const scenes = c.scenesOf(data);"
        f" console.log(JSON.stringify(({call})(c, data, scenes))) }})"
    )
    given = json.dumps({**script, "voice_seconds": seconds or {}, "voice_gaps": gaps or {}})
    done = subprocess.run(["node", "-e", code, given], cwd=TOOL, capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


# --- the page and the api hold the same numbers ---


@pytest.mark.parametrize("name", [cau_hinh_ban.EXAMPLE, "dai-nhat.json"])
def test_the_page_and_the_api_agree_on_the_scenes_and_the_money(name):
    text = (TOOL / "config.js").read_text(encoding="utf-8")
    base = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", re.search(r"BASE = \{(.+?)\}", text).group(1))}
    assert base == cau_hinh_ban.BASE_SECONDS
    given = tuple(float(re.search(rf"const {n} = ([\d.]+)", text).group(1)) for n in ("LEAD", "TAIL", "END"))
    assert given == (cau_hinh_ban.LEAD, cau_hinh_ban.TAIL, cau_hinh_ban.END)
    script = sample(name)
    keys = page("(c, d, s) => s.flatMap(x => Object.keys(x.voice))", script)
    assert keys == [key for key, _ in cau_hinh_ban.voice_pairs(script)]
    assert sum(page("(c, d, s) => c.payments(s).map(p => p.k)", script)) == cau_hinh_ban.spent(script)


def test_the_subtitle_changes_at_the_voices_pause():
    script = sample()
    chunk = "(c, d, s) => s[0].chunks.map(x => x.t - s[0].t0)"
    guessed = page(chunk, script, {"hook": 2.6})
    snapped = page(chunk, script, {"hook": 2.6}, {"hook": [guessed[1] - cau_hinh_ban.LEAD + 0.3, 2.3]})
    assert guessed[0] == snapped[0] == 0 and snapped[1] == pytest.approx(guessed[1] + 0.3, abs=0.01)


def test_every_sound_has_its_file_and_the_music_its_licence():
    names = {
        s["name"]
        for name in (cau_hinh_ban.EXAMPLE, "dai-nhat.json")
        for s in page("(c, d, s) => c.cues(d, s)", sample(name))
    }
    assert names and all((TOOL / "sfx" / f"{name}.wav").is_file() for name in names)
    assert (TOOL / "music" / "sneaky-snitch.mp3").is_file()
    assert "Attribution 4.0" in (TOOL / "music" / "LICENSE.txt").read_text()


# --- the data's checks ---


def test_the_sample_and_the_longest_data_pass():
    assert codes(sample()) == [] and codes(sample("dai-nhat.json")) == []
    assert 30 <= cau_hinh_ban.validate(sample(), [])["seconds"] <= 45


def test_every_part_is_paid_once():
    script = sample()
    del script["parts"][3]["price"]  # the card: the next part has a price of its own, so nobody pays for the card
    assert codes(script) == [("parts[3].price", "no_price")]
    script = sample()
    script["parts"][2]["price"] = 20
    assert codes(script) == [("parts[2].price", "two_prices")]
    script = sample()
    del script["parts"][-1]["price"]
    assert codes(script) == [("parts[6].price", "no_price")]


def test_the_total_stays_under_the_budget():
    script = sample()
    assert cau_hinh_ban.spent(script) == 1960
    script["budget"] = 1960
    assert codes(script) == [("budget", "over_budget")]


def test_only_the_sounds_the_voice_knows_pass_and_only_in_the_voice():
    script = sample()
    script["hook"]["voice"] = "Được luôn. [khóc]"
    script["total"]["voice"] = "[cười]"
    script["ask"]["caption"] = "Ngon hay phí? [cười]"
    script["games"]["voice"] = "Chơi được 3 game"
    assert set(codes(script)) == {
        ("hook.voice", "unknown_sound"),
        ("total.voice", "only_sound"),
        ("ask.caption", "caption_sound"),
        ("games.voice", "spoken_digits"),
    }
    assert ("parts[0].voice", "banned_word") in codes(sample(), banned=["nợ tiền"])


def test_a_part_without_a_photo_and_no_source_only_remind():
    script = sample()
    script["sources"] = []
    found = codes(script, "warnings")
    assert ("parts[0].image", "no_photo") in found and ("sources", "no_source") in found
    script["sources"] = ["trang của Riot"]
    assert codes(script) == [("sources[0]", "source_link")]


def test_data_of_the_wrong_shape_is_reported_not_raised():
    bad = {"parts": [3, {"price": "a", "combo": 4, "guess": 1}], "games": {"items": 2}, "ask": [], "budget": "x"}
    for script in (None, [], {}, {"hook": 1, "parts": 2, "total": []}, bad):
        assert codes(script)


def test_the_caption_lists_the_prices_and_credits_the_music():
    caption = cau_hinh_ban.caption_of(sample())
    assert "• MAIN H81 + XEON E3-1220 V3 + 8GB DDR3: 850K" in caption and "👉 Tổng 1.960K." in caption
    assert caption.endswith(cau_hinh_ban.CREDIT)


def test_the_prompt_carries_the_idea_and_the_sounds(topic):  # noqa: F811
    text = cau_hinh_ban.prompt(topic, "PC 3 triệu chơi Valorant")
    assert "PC 3 triệu chơi Valorant" in text and "[thở dài]" in text


# --- the photos ---


def shop_photo(backdrop="white") -> Image.Image:
    """A dark product with a white label, on a shop's backdrop."""
    picture = Image.new("RGB", (900, 700), backdrop)
    draw = ImageDraw.Draw(picture)
    draw.rectangle((200, 200, 699, 499), fill=(40, 40, 60))
    draw.rectangle((350, 300, 549, 399), fill="white")
    return picture


def test_the_white_backdrop_goes_and_the_white_label_stays():
    cut = cau_hinh_ban.without_white(shop_photo())
    alpha = cut.getchannel("A")
    assert alpha.getpixel((20, 20)) == 0 and alpha.getpixel((190, 350)) == 0
    assert alpha.getpixel((250, 250)) == 255 and alpha.getpixel((450, 350)) == 255
    already = Image.new("RGBA", (200, 200))
    assert cau_hinh_ban.without_white(already).getchannel("A").getextrema() == (0, 0)
    for picture, reason in (
        (Image.new("RGB", (2, 2), "white"), "quá nhỏ"),
        (Image.new("RGB", (300, 300), "white"), "trắng"),
    ):
        with pytest.raises(cau_hinh_ban.ImageError, match=reason):
            cau_hinh_ban.without_white(picture)
    with pytest.raises(cau_hinh_ban.ImageError, match="nền trắng"):
        cau_hinh_ban.without_white(shop_photo("navy"))


def test_a_shop_photo_is_kept_cut_and_given_to_the_render(an, topic, db, storage, tmp_path):  # noqa: F811
    out = io.BytesIO()
    shop_photo().save(out, "JPEG", quality=90)
    storage.save_bytes("media/case.jpg", out.getvalue())
    item = MediaItem(
        kind="photo", storage_key="media/case.jpg", name="case.jpg", created_by_id=db.query(User).first().id
    )
    db.add(item)
    db.commit()
    script = sample()
    tv = made(an, topic, script_json=script)
    ref = an.post(f"/api/template-videos/{tv['id']}/images", json={"media_id": item.id}).json()["ref"]
    kept = Image.open(io.BytesIO(an.get(f"/api/template-videos/{tv['id']}/image", params={"ref": ref}).content))
    assert kept.size == cau_hinh_ban.CANVAS and kept.convert("RGBA").getpixel((5, 5))[3] == 0
    script["parts"][6]["image"] = ref
    row = db.get(TemplateVideoJob, tv["id"])
    given = cau_hinh_ban._with_image_files(storage, row, script, tmp_path, relative=True)
    assert given["parts"][6]["image"] == "images/p7.webp" and (tmp_path / "images/p7.webp").is_file()
    assert "image" not in given["parts"][0]
    storage.delete(ref.removeprefix("storage:"))
    with pytest.raises(mat_cat.MatCatError, match="Món 7 › Ảnh"):
        cau_hinh_ban._with_image_files(storage, row, script, tmp_path)


# --- the template in the app ---


def test_a_new_episode_starts_with_the_laughing_voice_and_its_own_music(an, topic):  # noqa: F811
    card = next(c for c in an.get("/api/template-videos/templates").json()["items"] if c["key"] == KEY)
    assert card["default_voice"] == {"voice_id": "vieneu:adam-2", "voice_speed": 1.35}
    assert card["sample_url"] and card["poster_url"]
    tv = made(an, topic, script_json=sample())
    assert (tv["voice_id"], tv["voice_speed"], tv["music"], tv["own_music"]) == ("vieneu:adam-2", 1.35, None, True)
    assert template_kinds.get(KEY) is cau_hinh_ban


def test_the_render_machine_gets_every_file_of_the_tool():
    files = dict(cau_hinh_ban.tool_files())
    assert [name for name, file in files.items() if not file.is_file()] == []
    assert {"scene.js", "config.js", "music/sneaky-snitch.mp3", "sfx/snap.wav"} <= set(files)


def test_the_steps_run_with_this_tool_and_one_line_for_each_scene(an, topic, db, monkeypatch):  # noqa: F811
    calls, read = [], []

    def render(args, timeout, progress=None, folder=None):
        calls.append(folder)
        output = 'TIMELINE {"total": 40, "scenes": [{"key": "hook", "start": 0, "dur": 3}]}\nLAYOUT []\n'
        if "--stills" in args:
            out = Path(args[args.index("--out-dir") + 1])
            out.mkdir(parents=True, exist_ok=True)
            (out / "still_00.jpg").write_bytes(b"jpg")
            output += f"STILL 2.1 {out / 'still_00.jpg'}\n"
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
    keys = ["hook", "p1", "p2", "p3", "k3", "g4", "p4", "p5", "p6", "p7", "total", "games", "ask"]
    assert set(calls) == {TOOL} and [key for key, _ in read] == keys and "[cười]" in dict(read)["hook"]
