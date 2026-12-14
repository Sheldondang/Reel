"""The 3D parts library as the api knows it (docs/decisions/2026-12-15-visual-layer-phase-b.md): the ids, names, anchors and
motions of `models3d/models3d.js`, which draws them with three.js inside the motion job (motion.py). The two lists are kept in
step by a test that reads the script. A GLB replacement needs only nodes named after the anchors (spec 5.2)."""

import json
import re
from pathlib import Path

LIB = Path(__file__).parent / "models3d" / "models3d.js"
MOTIONS = ("turntable", "hero_orbit", "flip_reveal", "scan_reveal", "hologram_in", "light_sweep")
MAX_PER_VIDEO = 3  # spec 12: the software renderer takes about 0.4 s a frame at half size

MODELS: dict[str, dict] = {
    "gpu_3fan": {"name": "Card đồ họa 3 quạt", "anchors": ["fan_l", "fan_m", "fan_r", "power", "pcie", "io", "rgb"]},
    "cpu_lga": {"name": "CPU", "anchors": ["ihs", "pads", "substrate"]},
    "ram_ddr5_x2": {"name": "2 thanh RAM DDR5", "anchors": ["led", "heatspreader", "pins", "label"]},
    "ssd_m2": {"name": "SSD M.2 2280", "anchors": ["label", "connector", "chips"]},
    "mb_matx": {"name": "Mainboard mATX", "anchors": ["socket", "vrm", "dimm", "pcie", "m2", "chipset", "atx24"]},
    "psu_atx": {"name": "Nguồn ATX 750W", "anchors": ["fan", "label", "modular"]},
    "case_mid": {"name": "Case mid tower", "anchors": ["front_fans", "glass", "rear_fan", "psu_shroud"]},
    "cooler_tower": {"name": "Tản khí tháp 4 ống đồng", "anchors": ["fan", "fins", "heatpipes", "base"]},
    "aio_360": {"name": "Tản nước AIO 360", "anchors": ["radiator", "fans", "pump", "tubes"]},
    "fan_pack3": {"name": "Bộ 3 quạt case LED", "anchors": ["fan_1", "fan_2", "fan_3", "led"]},
    "drives_sata": {"name": 'HDD 3.5" và SSD 2.5"', "anchors": ["hdd_label", "ssd", "sata"]},
    "monitor_27c": {"name": "Màn hình cong 27 inch", "anchors": ["screen", "stand", "rgb"]},
    "kb_75": {"name": "Bàn phím cơ 75%", "anchors": ["knob", "keys", "accent_keys", "underglow"]},
    "paste_tube": {"name": "Keo tản nhiệt và CPU", "anchors": ["syringe", "paste_x", "ihs"]},
}


def is_model(model_id: object) -> bool:
    return isinstance(model_id, str) and model_id in MODELS


def listing() -> list[dict]:
    return [
        {"model_id": key, "name": item["name"], "anchors": item["anchors"], "motions": list(MOTIONS)}
        for key, item in MODELS.items()
    ]


def script_ids() -> list[str]:
    """The model ids the script defines, in order (for the test that keeps this list and the script in step)."""
    return re.findall(r"model\('([a-z0-9_]+)'", LIB.read_text(encoding="utf-8"))


def script_anchors(model_id: str) -> list[str]:
    text = LIB.read_text(encoding="utf-8")
    start = text.index(f"model('{model_id}'")
    found = re.match(r"model\('[a-z0-9_]+', '[^']*', \[([^\]]*)\]", text[start:])
    return re.findall(r"'([a-z0-9_]+)'", found.group(1)) if found else []


def model3d_markup(model: str, theme: str, motion: str, params: dict, seconds: float, callouts: list[dict]) -> str:
    """The markup of a 3D scene: a 1080x1920 canvas drawn by `M3D.render(t)` from a tween on the paused timeline, and
    (when `callouts` are given) HUD lines that follow the model's anchors frame by frame. The parts library and three.js are
    added to the page by motion.composition because of the `data-models3d` mark. Callout text goes through
    `textContent`, never HTML."""
    data = json.dumps(
        {"model": model, "theme": theme, "motion": motion, "params": params, "seconds": seconds, "callouts": callouts},
        ensure_ascii=True,
    ).replace("</", "<\\/")
    return f"""<div data-models3d="1" style="position:absolute;left:0;top:0;width:1080px;height:1920px;background:#0B0818">
  <img src="assets/photo.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px" />
  <canvas id="c" width="1080" height="1920" style="position:absolute;left:0;top:0;width:1080px;height:1920px"></canvas>
  <svg id="hudlines" style="position:absolute;left:0;top:0" width="1080" height="1920" viewBox="0 0 1080 1920"></svg>
  <div id="hudboxes"></div>
</div>
<script>
const D = {data};
const NS = ["ht", "tp://www.w3.org/2000/svg"].join("");
M3D.start({{canvas: document.getElementById("c"), width: 1080, height: 1920, model: D.model, theme: D.theme, motion: D.motion, params: D.params, seconds: D.seconds}});
const lines = [], boxes = [];
M3D.render(0);
const A0 = M3D.anchors();
D.callouts.forEach((c, i) => {{
  const left = i % 2 === 0, bx = left ? 50 : 1080 - 50 - 400;
  const by = Math.max(300, Math.min(1380, (A0[c.anchor] ? A0[c.anchor].y : 900) + (i < 2 ? -170 : 170) - 60));
  const ln = document.createElementNS(NS, "line"); ln.setAttribute("stroke", "#22E3FF"); ln.setAttribute("stroke-width", "4"); ln.setAttribute("opacity", "0");
  document.getElementById("hudlines").appendChild(ln);
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;left:" + bx + "px;top:" + by + "px;width:400px;height:120px;opacity:0;background:#0E1020;border:3px solid #22E3FF;border-radius:12px;padding:12px 18px;box-shadow:0 0 24px #22E3FF66";
  const lab = document.createElement("div"); lab.style.cssText = "font:700 28px 'Be Vietnam Pro';color:#9FB3C8"; lab.textContent = c.label;
  const row = document.createElement("div"); row.style.marginTop = "4px";
  const val = document.createElement("span"); val.style.cssText = "font:400 56px Bungee;color:#FFD60A";
  const unit = document.createElement("span"); unit.style.cssText = "font:700 30px 'Be Vietnam Pro';color:#fff"; unit.textContent = c.unit ? " " + c.unit : "";
  row.appendChild(val); row.appendChild(unit); box.appendChild(lab); box.appendChild(row); document.getElementById("hudboxes").appendChild(box);
  lines.push({{ln, c, ex: left ? bx + 400 : bx, ey: by + 60}}); boxes.push({{box, val, c}});
}});
function hud(t) {{
  const A = M3D.anchors();
  lines.forEach((l, i) => {{
    const p = A[l.c.anchor]; if (!p) return;
    const k = Math.max(0, Math.min(1, (t - l.c.at) / 0.4)), e = 1 - Math.pow(1 - k, 2);
    l.ln.setAttribute("x1", p.x); l.ln.setAttribute("y1", p.y);
    l.ln.setAttribute("x2", p.x + (l.ex - p.x) * e); l.ln.setAttribute("y2", p.y + (l.ey - p.y) * e);
    l.ln.setAttribute("opacity", k > 0 ? "1" : "0");
    const b = boxes[i], q = Math.max(0, Math.min(1, (t - l.c.at - 0.4) / 0.6));
    b.box.style.opacity = t >= l.c.at + 0.4 ? "1" : "0";
    b.val.textContent = typeof l.c.value === "number" ? String(Math.round(l.c.value * (1 - Math.pow(1 - q, 2)))) : String(l.c.value);
  }});
}}
hud(0);
const px = {{t: 0}};
tl.to(px, {{t: D.seconds, duration: D.seconds, ease: "none", onUpdate: () => {{ M3D.render(px.t); hud(px.t); }}}}, 0);
</script>"""


def hud_times(seconds: float, count: int) -> list[float]:
    """When each callout's line starts: 1.1 s in (after the scan) and 0.6 s apart, squeezed to fit a short scene."""
    f = min(1.0, seconds / (1.1 + 0.6 * count + 0.8))
    return [round((1.1 + 0.6 * i) * f, 3) for i in range(count)]
