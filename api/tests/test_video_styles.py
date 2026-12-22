"""The style library of the HTML templates (tools/video-styles): numbers on screen. A year is written as a year ("2028"),
never with the Vietnamese thousands separator ("2.028"), while it counts up and when it stops; other numbers keep it."""

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

STYLES_DIR = Path(__file__).resolve().parents[2] / "tools" / "video-styles"
STYLES = sorted(path.name for path in (STYLES_DIR / "styles").iterdir() if (path / "style.js").is_file())

# Runs a style's scene in Node with the little of a page it needs (text measuring), and prints the HTML of each call.
SCRIPT = r"""
import { pathToFileURL } from 'node:url';
const [coreFile, styleFile, callsJson] = process.argv.slice(2);
globalThis.document = {
  createElement: () => ({ getContext: () => ({ font: '', measureText: (s) => ({ width: String(s).length * 10 }) }) }),
  fonts: { check: () => false },
};
const core = await import(pathToFileURL(coreFile).href);
const style = (await import(pathToFileURL(styleFile).href)).default;
const meta = { series: 'Huyền thoại', episode: 10, year: 2016, product: 'GTX 1050 Ti', kind: 'GPU', brand: 'NVIDIA' };
const ctx = { core, data: {}, theme: {}, W: 1080, H: 1920, meta, marks: { ok: '', no: '' }, logo: () => '' };
const out = [];
for (const [kind, data, t] of JSON.parse(callsJson)) {
  const s = { kind, key: kind, i: 0, t, T: 20 + t, dur: 6, total: 40 };
  out.push(style.scene[kind](s, data, ctx));
}
process.stdout.write(JSON.stringify(out));
"""


def node() -> str:
    found = shutil.which("node")
    assert found, "Node is needed to run the style library's code"
    return found


def run(style: str, calls: list, tmp_path: Path) -> list[str]:
    script = tmp_path / "scene.mjs"
    script.write_text(SCRIPT, encoding="utf-8")
    done = subprocess.run(
        [
            node(),
            str(script),
            str(STYLES_DIR / "core" / "core.js"),
            str(STYLES_DIR / "styles" / style / "style.js"),
            json.dumps(calls),
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(done.stdout)


def core(expression: str, tmp_path: Path):
    script = tmp_path / "core.mjs"
    script.write_text(
        "import { pathToFileURL } from 'node:url';\n"
        "const K = await import(pathToFileURL(process.argv[2]).href);\n"
        f"process.stdout.write(JSON.stringify({expression}));\n",
        encoding="utf-8",
    )
    done = subprocess.run(
        [node(), str(script), str(STYLES_DIR / "core" / "core.js")],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(done.stdout)


def stat(value, unit="", decimals=0) -> dict:
    return {
        "kicker": "GIỜ CÒN AI DÙNG?",
        "stat": {"value": value, "decimals": decimals, "unit": unit, "note": "ghi chú"},
        "rows": [{"label": "Esport", "ok": True}, {"label": "AAA", "ok": False}],
        "verdict": "Vẫn chiến",
    }


def specs(value, unit="") -> dict:
    return {
        "kicker": "THÔNG SỐ",
        "items": [{"label": "Ra mắt", "value": value, "unit": unit, "at": None}],
        "footer": "",
    }


SEPARATED = re.compile(r"\d\.\d{3}(?!\d)")  # "2.028", "1.941": a thousands separator


def test_the_cores_number_format_leaves_a_year_without_a_separator(tmp_path):
    # A year: an integer of 1900–2100 with no unit, so "2048 MB" or "1950 MHz" keep their separator.
    shown = core(
        "[K.isYear(2028), K.isYear(1941, ''), K.isYear(1900), K.isYear(2100), K.isYear(2101), K.isYear(1899),"
        " K.isYear(2048, 'MB'), K.isYear(1950, 'MHz'), K.isYear(1280), K.isYear(2028.5),"
        " K.fmt(2028, 0, true), K.fmt(1280), K.fmt(1.5, 1)]",
        tmp_path,
    )
    assert shown == [True, True, True, True, False, False, False, False, False, False, "2028", "1.280", "1,5"]


def test_the_classic_look_writes_a_year_the_same_way(tmp_path):
    """Huyền thoại 3D's own look (no style pack) has its own number helpers: a year on a spec label or a compare bar."""
    page = (STYLES_DIR.parent / "video-huyen-thoai-3d" / "huyen_thoai.html").read_text(encoding="utf-8")
    helpers = [line for line in page.splitlines() if line.startswith(("const isYear=", "const fmt="))]
    assert len(helpers) == 2
    script = tmp_path / "classic.mjs"
    script.write_text(
        "\n".join(helpers) + "\nprocess.stdout.write(JSON.stringify("
        "[fmt(1941, isYear(2028, '')), fmt(2028, isYear(2028)), fmt(4096, isYear(4096, 'MB')), fmt(2048, isYear(2048, 'MB'))]));",
        encoding="utf-8",
    )
    done = subprocess.run([node(), str(script)], capture_output=True, text=True, encoding="utf-8", check=True)
    assert json.loads(done.stdout) == ["1941", "2028", "4.096", "2.048"]


@pytest.mark.parametrize("style", STYLES)
def test_a_year_in_the_today_scene_has_no_separator_while_it_counts_and_when_it_stops(style, tmp_path):
    # GTX 1050 Ti, Video mẫu #10: today.stat_value 2028 showed "1.941" while counting and stopped at "2.028".
    frames = run(style, [["list", stat(2028), t] for t in (0.6, 0.8, 1.0, 5.0)], tmp_path)
    assert all(not SEPARATED.search(html) for html in frames), [SEPARATED.findall(html) for html in frames]
    assert "2028" in frames[-1]


@pytest.mark.parametrize("style", STYLES)
def test_a_number_that_is_not_a_year_keeps_its_thousands_separator(style, tmp_path):
    end = run(style, [["list", stat(1280, "MB"), 5.0], ["list", stat(1.43, "%", 2), 5.0]], tmp_path)
    assert "1.280" in end[0] and "1,43" in end[1]


@pytest.mark.parametrize("style", STYLES)
def test_a_year_among_the_specs_has_no_separator(style, tmp_path):
    frames = run(style, [["specs", specs(2016), t] for t in (1.0, 1.2, 8.0)], tmp_path)
    assert all(not SEPARATED.search(html) for html in frames), [SEPARATED.findall(html) for html in frames]
    assert "2016" in frames[-1]


@pytest.mark.parametrize("style", STYLES)
def test_a_style_shows_the_channels_logo_through_the_page_and_not_a_stand_in(style):
    # The corner logo is the series' brand badge (`ctx.logo`, nothing when it has none): every style asks the page for
    # it, and none draws its own disc. A style that forgot it would show no logo on the Page's videos.
    source = (STYLES_DIR / "styles" / style / "style.js").read_text(encoding="utf-8")
    assert "ctx.logo(" in source, f"{style} never draws ctx.logo()"
    assert "SĂN DEAL<br>" not in source


def compare(a, b, unit) -> dict:
    return {
        "kicker": "SO VỚI",
        "a": {"name": "GTX 1050 Ti", "value": a},
        "b": {"name": "RX 560", "value": b},
        "unit": unit,
        "verdict": "Ngang ngửa",
        "note": "ghi chú",
    }


@pytest.mark.parametrize("style", STYLES)
def test_a_compare_bar_with_a_unit_keeps_its_thousands_separator(style, tmp_path):
    # A compare side has no unit of its own: the scene's unit decides, so "2000 MHz" is not taken for a year.
    end = run(style, [["compare", compare(2000, 1900, "MHz"), 8.0]], tmp_path)[0]
    assert "2.000" in end and "1.900" in end


# Huyền thoại 3D puts a scene's own photo (scene_images) where the style places the 3D card: `card(s, ctx)` of that
# scene. A style that returns no box there shows no photo, so the in-app guide names each such case.
CARD_SCRIPT = r"""
import { pathToFileURL } from 'node:url';
const [coreFile, styleFile] = process.argv.slice(2);
globalThis.document = {
  createElement: () => ({ getContext: () => ({ font: '', measureText: (s) => ({ width: String(s).length * 10 }) }) }),
  fonts: { check: () => false },
};
const core = await import(pathToFileURL(coreFile).href);
const style = (await import(pathToFileURL(styleFile).href)).default;
const meta = { series: 'Huyền thoại', episode: 10, year: 2016, product: 'GTX 1050 Ti', kind: 'GPU', brand: 'NVIDIA' };
const ctx = { core, data: {}, theme: {}, W: 540, H: 960, meta, marks: { ok: '', no: '' }, logo: () => '' };
const KIND = { launch: 'price', compare: 'compare', big_stat: 'stat', today: 'list' };
const out = {};
for (const [key, kind] of Object.entries(KIND)) {
  out[key] = [0.5, 2, 5].map((t) => {
    const box = style.card ? style.card({ kind, key, i: 2, t, T: 20 + t, dur: 6, total: 40 }, ctx) : null;
    return box && box.w > 0 && Number.isFinite(box.x) && Number.isFinite(box.y);
  });
}
process.stdout.write(JSON.stringify(out));
"""

# The approved styles of Huyền thoại 3D that leave a scene without the card, and so without its photo.
NO_CARD = {"bios": ["big_stat"]}


def test_the_8bit_stat_scene_does_not_call_every_number_a_record(tmp_path):
    """The heading is fixed for every episode, and the number can be a rank ("2nd most used"), not a record."""
    data = {
        "kicker": "Hạng trên Steam",
        "value": 2,
        "label": "Phổ biến thứ hai",
        "from": "2016",
        "to": "2021",
        "note": "x",
    }
    html = run("game_8bit", [["stat", data, 3]], tmp_path)[0]
    assert "KỶ LỤC" not in html
    assert "THÀNH TÍCH" in html


def test_every_huyen_thoai_style_places_each_scenes_photo_except_where_the_guide_says(tmp_path):
    approved = json.loads((STYLES_DIR / "templates.json").read_text(encoding="utf-8"))["templates"]["huyen-thoai-3d"]
    script = tmp_path / "card.mjs"
    script.write_text(CARD_SCRIPT, encoding="utf-8")
    hidden = {}
    for style in approved:
        done = subprocess.run(
            [
                node(),
                str(script),
                str(STYLES_DIR / "core" / "core.js"),
                str(STYLES_DIR / "styles" / style / "style.js"),
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        shown = json.loads(done.stdout)
        missing = [key for key, frames in shown.items() if not all(frames)]
        if missing:
            hidden[style] = missing
    assert hidden == NO_CARD
