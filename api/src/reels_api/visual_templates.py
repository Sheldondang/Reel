"""The effect templates of the picture layer (docs/decisions/2026-12-15-visual-layer-phase-a.md, spec section 7).

A template is made as a "Cảnh động" (motion.py): HTML and GSAP that HyperFrames renders into the scene's clip, over the
scene's studio picture. Every number is computed here from the data and every motion is a tween on the paused timeline
`tl`, so a render is the same every time. Every template here is a function of its data and the scene's length."""

import html as _html

TEMPLATES = (
    "price_slam",
    "hud_specs",
    "checklist_stamp",
    "hologram_in",
    "tier_board",
    "vs_arena",
    "parts_table",
    "qa_reveal",
    "steps_flow",
    "legend",
    "spec_versus",
    "price_guess",
    "series_title",
    "product_intro",
    "survey_poll",
    "scene_card",
    "verdict_board",
)
ACCENT = "#FFD60A"
RED = "#FF2D55"
# The spec's beats, in seconds on a scene of FULL_LENGTH or more; a shorter scene plays them all, scaled down.
FULL_LENGTH = 3.8
BEATS = {"old": 1.0, "strike": 1.5, "slam": 2.3, "count": 2.3, "badge": 3.1, "shimmer": 3.4}
SHAKE = (18, -14, 10, -6, 3, 0)
BADGE_TEXT = {"sale": "SALE", "hot": "HOT"}


def money(value: int) -> str:
    return f"{value:,}".replace(",", ".") + "đ"


def scale_of(seconds: float) -> float:
    return min(1.0, seconds / FULL_LENGTH)


def sound_times(seconds: float, with_badge: bool) -> list[tuple[str, float]]:
    """The sounds that go with the beats: the coin on the slam, a pop as the percentage turns in."""
    f = scale_of(seconds)
    found = [("coin", round(BEATS["slam"] * f, 2))]
    if with_badge:
        found.append(("pop", round(BEATS["badge"] * f, 2)))
    return found


def price_slam_html(deal: int, reference: int | None, percent: int | None, badge: str | None, seconds: float) -> str:
    """The price block of "Đập giá": the old price, struck through; the new one slams down with a shake while a counter
    runs from the old price to it; a "-X%" disc turns in; a glint crosses the price every 1.6 s. Without a reference price
    there is no old price, strike, count or percentage: the new price just slams."""
    f = scale_of(seconds)
    t = {key: round(value * f, 3) for key, value in BEATS.items()}
    start = money(reference) if reference else money(deal)
    shake = "".join(
        f'tl.to("#stage", {{x: {a}, y: {-a // 2}, duration: {0.075 * f:.3f}, ease: "none"}}, {t["slam"] + 0.25 * f + i * 0.075 * f:.3f});\n'
        for i, a in enumerate(SHAKE)
    )
    glints, at = "", t["shimmer"]
    while at < seconds - 0.4:
        glints += (
            f'tl.fromTo("#glint", {{x: -260}}, {{x: 900, duration: {0.7 * f:.3f}, ease: "power1.inOut"}}, {at:.3f});\n'
        )
        at += 1.6
    old = (
        f"""<div id="old" style="position:absolute;left:0;width:1080px;top:1090px;text-align:center;opacity:0;
          font:900 54px 'Be Vietnam Pro';color:#C9C9D6;text-shadow:0 3px 0 #000">{money(reference)}
          <div id="strike" style="position:absolute;left:380px;top:34px;width:320px;height:8px;background:{RED};
          transform-origin:left;transform:scaleX(0)"></div></div>"""
        if reference
        else ""
    )
    disc = (
        f"""<div id="disc" style="position:absolute;left:760px;top:1040px;width:190px;height:190px;border-radius:50%;
          background:{RED};color:#fff;text-align:center;line-height:190px;font:400 64px Bungee;opacity:0;
          box-shadow:0 0 30px {RED},0 6px 0 #000">-{percent}%</div>"""
        if percent
        else ""
    )
    tag = (
        f"""<div id="tag" style="position:absolute;left:130px;top:1060px;padding:6px 26px;background:{ACCENT};
          color:#111;font:400 54px Bungee;border-radius:10px;transform:rotate(-8deg);opacity:0;box-shadow:0 5px 0 #000">{BADGE_TEXT[badge]}</div>"""
        if badge in BADGE_TEXT
        else ""
    )
    script = ['const fmt = (v) => String(Math.round(v)).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ".") + "đ";']
    if reference:
        script += [
            f'tl.to("#old", {{opacity: 1, duration: {0.25 * f:.3f}}}, {t["old"]:.3f});',
            f'tl.to("#strike", {{scaleX: 1, duration: {0.4 * f:.3f}, ease: "power2.out"}}, {t["strike"]:.3f});',
            f"const c = {{v: {reference}}};",
            f'tl.to(c, {{v: {deal}, duration: {1.1 * f:.3f}, ease: "power2.out", onUpdate: () => {{ '
            f'document.getElementById("num").textContent = fmt(c.v); }}}}, {t["count"]:.3f});',
        ]
    script.append(
        f'tl.fromTo("#price", {{scale: 3, opacity: 0}}, {{scale: 1, opacity: 1, duration: {0.25 * f:.3f}, ease: "power3.in"}}, {t["slam"]:.3f});'
    )
    if percent:
        script.append(
            f'tl.fromTo("#disc", {{scale: 0, rotation: -40, opacity: 1}}, {{scale: 1, rotation: -12, duration: {0.4 * f:.3f}, ease: "back.out(2)"}}, {t["badge"]:.3f});'
        )
    if badge in BADGE_TEXT:
        script.append(
            f'tl.fromTo("#tag", {{scale: 0, opacity: 1}}, {{scale: 1, duration: {0.35 * f:.3f}, ease: "back.out(2)"}}, {t["badge"]:.3f});'
        )
    return f"""<div id="stage" style="position:absolute;left:0;top:0;width:1080px;height:1920px">
  <img src="assets/photo.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px" />
  {old}
  <div id="price" style="position:absolute;left:0;width:1080px;top:1170px;text-align:center;opacity:0">
    <span style="position:relative;display:inline-block;overflow:hidden;padding:0 20px">
      <span id="num" style="font:400 150px Bungee;color:{ACCENT};text-shadow:0 8px 0 #000,0 0 40px {ACCENT}">{start}</span>
      <span id="glint" style="position:absolute;top:0;left:0;width:90px;height:100%;transform:skewX(-20deg) translateX(-260px);
        background:linear-gradient(90deg,transparent,rgba(255,255,255,0.75),transparent)"></span>
    </span>
  </div>
  {disc}
  {tag}
</div>
<script>
{chr(10).join(script)}
{shake}{glints}</script>"""


CYAN = "#22E3FF"
PINK = "#FF4FA3"
MAX_CALLOUTS = 4
BOX_W, BOX_H = 400, 120
CALLOUT_GAP = 0.6  # seconds between two callouts


def _esc(text: object, limit: int) -> str:
    return _html.escape(str(text)[:limit], quote=True)


def hud_scale(seconds: float, count: int) -> float:
    return min(1.0, seconds / (1.1 + CALLOUT_GAP * count + 0.8))


def hud_times(seconds: float, count: int) -> list[float]:
    """When each callout's box line starts: 1.1 s in, then 0.6 s apart, squeezed to fit a short scene."""
    f = hud_scale(seconds, count)
    return [round((1.1 + i * CALLOUT_GAP) * f, 3) for i in range(count)]


def hud_specs_html(callouts: list[dict], rings: bool, seconds: float) -> str:
    """ "HUD thông số": a scan line reveals the picture, two rings turn behind the product, then each callout's line grows
    from its point on the product to its box and the value counts up. `callouts` are {x, y (frame pixels), label, value,
    unit}; a numeric `value` counts from 0, anything else is shown as typed. Boxes sit on the left and right in turn."""
    f = hud_scale(seconds, len(callouts))
    times = hud_times(seconds, len(callouts))
    parts, script = [], ["const fmt = (v) => String(Math.round(v));"]
    for i, item in enumerate(callouts):
        left = i % 2 == 0
        bx = 50 if left else 1080 - 50 - BOX_W
        by = max(300, min(1500 - BOX_H, item["y"] - BOX_H // 2 + (-110 if i < 2 else 110)))
        ex = bx + BOX_W if left else bx
        ey = by + BOX_H // 2
        t, dur = times[i], 0.4 * f
        number = isinstance(item["value"], int | float) and not isinstance(item["value"], bool)
        shown = "0" if number else _esc(item["value"], 20)
        parts.append(
            f'<line id="ln{i}" x1="{item["x"]}" y1="{item["y"]}" x2="{item["x"]}" y2="{item["y"]}" stroke="{CYAN}" stroke-width="4"/>'
            f'<circle id="dot{i}" cx="{item["x"]}" cy="{item["y"]}" r="0" fill="{CYAN}"/>'
        )
        unit = (
            f"<span style=\"font:700 30px 'Be Vietnam Pro';color:#fff\"> {_esc(item['unit'], 12)}</span>"
            if item.get("unit")
            else ""
        )
        parts.append(
            f'<div id="box{i}" style="position:absolute;left:{bx}px;top:{by}px;width:{BOX_W}px;height:{BOX_H}px;opacity:0;'
            f'background:#0E1020;border:3px solid {CYAN};border-radius:12px;padding:12px 18px;box-shadow:0 0 24px {CYAN}66">'
            f"<div style=\"font:700 28px 'Be Vietnam Pro';color:#9FB3C8\">{_esc(item['label'], 40)}</div>"
            f'<div style="margin-top:4px"><span id="val{i}" style="font:400 56px Bungee;color:#FFD60A">{shown}</span>{unit}</div></div>'
        )
        script.append(
            f'tl.to("#dot{i}", {{attr: {{r: 12}}, duration: {0.15 * f:.3f}}}, {t:.3f});'
            f'tl.to("#ln{i}", {{attr: {{x2: {ex}, y2: {ey}}}, duration: {dur:.3f}, ease: "power2.out"}}, {t:.3f});'
            f'tl.to("#box{i}", {{opacity: 1, duration: {0.2 * f:.3f}}}, {t + dur:.3f});'
        )
        if number:
            script.append(
                f'const c{i} = {{v: 0}}; tl.to(c{i}, {{v: {item["value"]}, duration: {0.6 * f:.3f}, ease: "power2.out", '
                f'onUpdate: () => {{ document.getElementById("val{i}").textContent = fmt(c{i}.v); }}}}, {t + dur:.3f});'
            )
    cx, cy = 540, 880
    ring = (
        f"""<svg style="position:absolute;left:0;top:0" width="1080" height="1920" viewBox="0 0 1080 1920">
  <circle id="r1" cx="{cx}" cy="{cy}" r="470" fill="none" stroke="{CYAN}" stroke-width="4" stroke-dasharray="26 18" opacity="0"
    style="transform-origin:{cx}px {cy}px"/>
  <circle id="r2" cx="{cx}" cy="{cy}" r="420" fill="none" stroke="{PINK}" stroke-width="6" stroke-dasharray="240 600" opacity="0"
    style="transform-origin:{cx}px {cy}px"/></svg>"""
        if rings
        else ""
    )
    if rings:
        script.append(
            f'tl.to("#r1", {{opacity: 0.9, duration: {0.3 * f:.3f}}}, {0.6 * f:.3f}); tl.to("#r2", {{opacity: 0.9, duration: {0.3 * f:.3f}}}, {0.6 * f:.3f});'
            f'tl.to("#r1", {{rotation: 120, duration: {seconds:.3f}, ease: "none"}}, 0); tl.to("#r2", {{rotation: -200, duration: {seconds:.3f}, ease: "none"}}, 0);'
        )
    script.append(
        f'tl.fromTo("#photo", {{clipPath: "inset(0 0 100% 0)"}}, {{clipPath: "inset(0 0 0% 0)", duration: {0.9 * f:.3f}, ease: "none"}}, 0);'
        f'tl.fromTo("#scan", {{top: 0, opacity: 1}}, {{top: 1920, duration: {0.9 * f:.3f}, ease: "none"}}, 0); tl.set("#scan", {{opacity: 0}}, {0.9 * f:.3f});'
    )
    return f"""<div style="position:absolute;left:0;top:0;width:1080px;height:1920px;background:#0B0818"></div>
<img id="photo" src="assets/photo.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px" />
<div id="scan" style="position:absolute;left:0;top:0;width:1080px;height:6px;background:{CYAN};box-shadow:0 0 30px 8px {CYAN}"></div>
{ring}
<svg style="position:absolute;left:0;top:0" width="1080" height="1920" viewBox="0 0 1080 1920">{"".join(p for p in parts if p.startswith("<line"))}</svg>
{"".join(p for p in parts if p.startswith("<div"))}
<script>
{chr(10).join(script)}
</script>"""


GREEN = "#22C55E"
STAMP_RED = "#FF2D55"
TIERS = ("S", "A", "B", "C", "D")
TIER_COLORS = {"S": "#E5383B", "A": "#F77F00", "B": "#FFD60A", "C": "#2DC653", "D": "#8D99AE"}
MAX_ITEMS = 4
MAX_TIER_ITEMS = 12
PER_TIER = 4
FONT_UI = "font-family:'Be Vietnam Pro'"


def _glint(selector: str, at: float, seconds: float) -> str:
    return f'tl.fromTo("{selector}", {{x: -200}}, {{x: 700, duration: 0.7, ease: "power1.inOut"}}, {at:.3f});'


def checklist_times(seconds: float, count: int) -> tuple[float, list[float], float]:
    """(row spacing, the second each stamp lands, the second the final line pops), squeezed to fit a short scene."""
    f = min(1.0, seconds / (0.6 + 0.9 * count + 1.2))
    return 0.9 * f, [round((0.6 + 0.9 * i + 0.4) * f, 3) for i in range(count)], round((0.6 + 0.9 * count + 0.4) * f, 3)


def checklist_stamp_html(items: list[dict], final: str | None, seconds: float) -> str:
    """ "Đóng dấu": over the dimmed studio picture each row slides in and a tick (green) or cross (red) is stamped on it
    (scale 2.6 to 1, turned -8 degrees) with a small shake; the final line pops last."""
    f = min(1.0, seconds / (0.6 + 0.9 * len(items) + 1.2))
    _, lands, last = checklist_times(seconds, len(items))
    rows, script = [], []
    for i, item in enumerate(items):
        ok = item["verdict"] == "pass"
        colour = GREEN if ok else STAMP_RED
        mark = (
            '<path d="M22 56 L46 80 L90 30" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>'
            if ok
            else '<path d="M28 28 L84 84 M84 28 L28 84" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/>'
        )
        top = 820 + i * 130
        rows.append(
            f'<div id="row{i}" style="position:absolute;left:90px;top:{top}px;width:900px;height:110px;background:#0E1020;'
            f"border:3px solid #2A2F55;border-radius:14px;opacity:0;{FONT_UI};font-weight:800;font-size:42px;"
            f'line-height:104px;padding-left:30px;color:#fff">{_esc(item["label"], 40)}</div>'
            f'<svg id="st{i}" width="104" height="104" viewBox="0 0 112 112" style="position:absolute;left:{90 + 900 - 134}px;top:{top + 3}px;opacity:0">'
            f'<circle cx="56" cy="56" r="54" fill="{colour}"/>{mark}</svg>'
        )
        row_at = round((0.6 + 0.9 * i) * f, 3)
        script.append(
            f'tl.fromTo("#row{i}", {{x: -1000, opacity: 1}}, {{x: 0, duration: {0.35 * f:.3f}, ease: "power3.out"}}, {row_at:.3f});'
        )
        script.append(
            f'tl.fromTo("#st{i}", {{scale: 2.6, rotation: 12, opacity: 0, transformOrigin: "50% 50%"}}, '
            f'{{scale: 1, rotation: -8, opacity: 1, duration: {0.2 * f:.3f}, ease: "power4.in"}}, {lands[i]:.3f});'
            f'tl.to("#stage", {{x: 6, y: -4, duration: {0.05 * f:.3f}}}, {lands[i] + 0.2 * f:.3f});'
            f'tl.to("#stage", {{x: 0, y: 0, duration: {0.08 * f:.3f}}}, {lands[i] + 0.25 * f:.3f});'
        )
    final_html = ""
    if final:
        final_html = (
            f'<div id="final" style="position:absolute;left:0;width:1080px;top:{820 + len(items) * 130 + 10}px;text-align:center;'
            f'font:400 84px Bungee;color:{ACCENT};text-shadow:0 6px 0 #000;opacity:0">{_esc(final, 24)}</div>'
        )
        script.append(
            f'tl.fromTo("#final", {{scale: 0, opacity: 1}}, {{scale: 1, duration: {0.4 * f:.3f}, ease: "back.out(2)"}}, {last:.3f});'
        )
    return f"""<div id="stage" style="position:absolute;left:0;top:0;width:1080px;height:1920px">
  <img src="assets/photo.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px" />
  <div style="position:absolute;left:0;top:0;width:1080px;height:1920px;background:rgba(11,8,24,0.72)"></div>
  {"".join(rows)}
  {final_html}
</div>
<script>
{chr(10).join(script)}
</script>"""


def stamp_sounds(items: list[dict], seconds: float) -> list[tuple[str, float]]:
    _, lands, _ = checklist_times(seconds, len(items))
    return [("success" if item["verdict"] == "pass" else "wrong", at) for item, at in zip(items, lands, strict=True)]


def hologram_in_html(seconds: float) -> str:
    """ "Hologram hiện": the product first as a cyan hologram with scan lines that flickers (1.6 s), then it turns into the
    real picture (0.5 s). On a scene shorter than 2.1 s the two parts are squeezed."""
    f = min(1.0, seconds / 2.1)
    holo, solid = 1.6 * f, 0.5 * f
    flicker = "".join(
        f'tl.to("#holo", {{opacity: {0.55 + 0.3 * ((i * 7) % 3) / 2:.2f}, duration: 0.06}}, {0.12 * f * i + 0.1:.3f});'
        for i in range(int(holo / (0.12 * f)) - 1)
    )
    return f"""<div style="position:absolute;left:0;top:0;width:1080px;height:1920px;background:#0B0818"></div>
<img id="real" src="assets/photo.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px;opacity:0" />
<img id="holo" src="assets/photo.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px;
  filter:grayscale(1) sepia(1) hue-rotate(150deg) saturate(6) brightness(1.15) contrast(1.2)" />
<div id="lines" style="position:absolute;left:0;top:0;width:1080px;height:1920px;
  background:repeating-linear-gradient(0deg,rgba(34,227,255,0.18) 0,rgba(34,227,255,0.18) 2px,transparent 2px,transparent 8px)"></div>
<div id="sweep" style="position:absolute;left:0;top:0;width:1080px;height:8px;background:{CYAN};box-shadow:0 0 36px 10px {CYAN}"></div>
<script>
tl.fromTo("#sweep", {{top: 300}}, {{top: 1500, duration: {holo:.3f}, ease: "none", repeat: 0}}, 0);
{flicker}
tl.to("#real", {{opacity: 1, duration: {solid:.3f}}}, {holo:.3f});
tl.to(["#holo", "#lines", "#sweep"], {{opacity: 0, duration: {solid:.3f}}}, {holo:.3f});
</script>"""


def stage_html(seconds: float, accent: str = CYAN) -> str:
    """An animated neon backdrop shared by the templates that draw their own background: a deep gradient, a perspective
    grid drifting toward the viewer, two slow glow orbs, rising sparks and a light band that sweeps down now and then.
    Everything loops with the scene's length, so a long scene never freezes."""
    sparks = "".join(
        f'<i class="sp" style="position:absolute;left:{(i * 137) % 1040 + 20}px;top:{1960 + (i * 61) % 300}px;'
        f"width:{4 + i % 3 * 2}px;height:{4 + i % 3 * 2}px;border-radius:50%;background:{accent};opacity:0;"
        f'box-shadow:0 0 12px {accent}"></i>'
        for i in range(18)
    )
    return f"""<div style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;
  background:radial-gradient(ellipse at 50% 18%,#241247 0%,#0B0818 62%,#05030D 100%)">
  <div id="orb1" style="position:absolute;left:-260px;top:120px;width:760px;height:760px;border-radius:50%;
    background:radial-gradient(circle,{accent}55 0%,transparent 68%)"></div>
  <div id="orb2" style="position:absolute;left:600px;top:1180px;width:820px;height:820px;border-radius:50%;
    background:radial-gradient(circle,{PINK}44 0%,transparent 68%)"></div>
  <div id="grid" style="position:absolute;left:-540px;top:1000px;width:2160px;height:1700px;
    background:repeating-linear-gradient({accent}33 0 2px,transparent 2px 90px),
    repeating-linear-gradient(90deg,{accent}33 0 2px,transparent 2px 90px);
    transform:perspective(700px) rotateX(68deg);transform-origin:50% 0;opacity:0.55"></div>
  {sparks}
  <div id="band" style="position:absolute;left:0;top:-300px;width:1080px;height:260px;
    background:linear-gradient(180deg,transparent,{accent}22,transparent)"></div>
  <div style="position:absolute;left:0;top:0;width:1080px;height:1920px;
    background:radial-gradient(ellipse at 50% 50%,transparent 55%,#000000AA 100%)"></div>
</div>
<script>
tl.to("#orb1", {{x: 160, y: 90, duration: {seconds:.3f}, ease: "sine.inOut"}}, 0);
tl.to("#orb2", {{x: -200, y: -110, duration: {seconds:.3f}, ease: "sine.inOut"}}, 0);
tl.fromTo("#grid", {{y: 0}}, {{y: 90, duration: {seconds:.3f}, ease: "none"}}, 0);
tl.fromTo(".sp", {{y: 0, opacity: 0}}, {{y: -2300, opacity: 0.9, duration: {seconds:.3f}, ease: "none", stagger: {seconds / 24:.3f}}}, 0);
tl.fromTo("#band", {{y: 0}}, {{y: 2300, duration: {min(seconds, 2.6):.3f}, ease: "power1.inOut", repeat: {max(0, int(seconds // 3))}, repeatDelay: 0.4}}, 0.2);
</script>"""


def tier_times(seconds: float, count: int) -> list[float]:
    f = min(1.0, seconds / (0.5 + 0.5 * count + 0.6))
    return [round((0.5 + 0.5 * i) * f, 3) for i in range(count)]


def tier_board_html(items: list[dict], title: str | None, seconds: float) -> str:
    """ "Bảng xếp hạng thả rơi": five rows S to D; each item flies in from below to its row with a bounce, in the order
    given; an S item gets a glint. Items are name chips."""
    f = min(1.0, seconds / (0.5 + 0.5 * len(items) + 0.6))
    times = tier_times(seconds, len(items))
    rows, chips, script, filled = [], [], [], dict.fromkeys(TIERS, 0)
    top0, pitch, height = 470, 218, 192
    for r, tier in enumerate(TIERS):
        top = top0 + r * pitch
        color = TIER_COLORS[tier]
        rows.append(
            f'<div id="row{r}" style="position:absolute;left:50px;top:{top}px;width:980px;height:{height}px;opacity:0">'
            f'<div style="position:absolute;left:0;top:0;width:190px;height:{height}px;background:{color};border-radius:20px 0 0 20px;'
            f'text-align:center;line-height:{height}px;font:400 120px Bungee;color:#111;box-shadow:0 0 34px {color}99"></div>'
            f'<div style="position:absolute;left:0;top:0;width:190px;height:{height}px;text-align:center;line-height:{height}px;'
            f'font:400 120px Bungee;color:#111">{tier}</div>'
            f'<div style="position:absolute;left:190px;top:0;width:790px;height:{height}px;background:linear-gradient(90deg,#1B2040,#12162E);'
            f'border:3px solid {color}66;border-left:0;border-radius:0 20px 20px 0"></div></div>'
        )
        script.append(
            f'tl.fromTo("#row{r}", {{x: -180, opacity: 0}}, {{x: 0, opacity: 1, duration: {0.35 * f:.3f}, ease: "power3.out"}}, {0.08 * r * f:.3f});'
        )
    for i, item in enumerate(items):
        tier = item["tier"]
        slot = filled[tier]
        filled[tier] += 1
        left, top = 256 + slot * 188, top0 + TIERS.index(tier) * pitch + 26
        color = TIER_COLORS[tier]
        chips.append(
            f'<div id="chip{i}" style="position:absolute;left:{left}px;top:{top}px;width:176px;height:140px;border-radius:16px;'
            f"background:#fff;color:#111;{FONT_UI};font-weight:800;font-size:28px;line-height:32px;text-align:center;"
            f"display:flex;align-items:center;justify-content:center;padding:6px 10px;overflow:hidden;"
            f'border-bottom:10px solid {color};box-shadow:0 10px 26px #000A,0 0 24px {color}99;opacity:0">'
            f"{_esc(item['name'], 28)}"
            + (
                f'<span id="gl{i}" style="position:absolute;top:0;left:0;width:60px;height:100%;transform:skewX(-20deg) translateX(-200px);'
                f'background:linear-gradient(90deg,transparent,rgba(255,215,10,0.85),transparent)"></span>'
                if tier == "S"
                else ""
            )
            + "</div>"
        )
        script.append(
            f'tl.fromTo("#chip{i}", {{y: {1900 - top}, opacity: 1, rotation: -8, scale: 1.25}}, '
            f'{{y: 0, rotation: 0, scale: 1, duration: {0.55 * f:.3f}, ease: "back.out(1.6)"}}, {times[i]:.3f});'
        )
        script.append(
            f'tl.fromTo("#chip{i}", {{filter: "brightness(2.2)"}}, {{filter: "brightness(1)", duration: {0.35 * f:.3f}}}, {times[i] + 0.45 * f:.3f});'
        )
        if tier == "S":
            script.append(_glint(f"#gl{i}", times[i] + 0.55 * f, seconds))
    size = max(46, min(92, int(1000 / max(len(title or ""), 1) * 1.75)))
    heading = (
        f'<div id="ttl" style="position:absolute;left:40px;width:1000px;top:250px;height:180px;display:flex;align-items:center;'
        f"justify-content:center;text-align:center;font:400 {size}px/1.05 Bungee;color:{ACCENT};"
        f'text-shadow:0 6px 0 #000,0 0 36px {ACCENT}88;opacity:0">{_esc(title, 40)}</div>'
        f'<script>tl.fromTo("#ttl", {{scale: 1.5, opacity: 0}}, {{scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.7)"}}, 0);</script>'
        if title
        else ""
    )
    return f"""{stage_html(seconds, PINK)}
{heading}{"".join(rows)}{"".join(chips)}
<script>
{chr(10).join(script)}
</script>"""


def tier_sounds(items: list[dict], seconds: float) -> list[tuple[str, float]]:
    return [
        ("ding" if item["tier"] == "S" else "pop", at + 0.3)
        for item, at in zip(items, tier_times(seconds, len(items)), strict=True)
    ]


def _number(text: str) -> float | None:
    import re

    found = re.search(r"\d+(?:[.,]\d+)?", text.replace(" ", ""))
    return float(found.group(0).replace(",", ".")) if found else None


def vs_arena_html(round_no: int, label: str, a: dict, b: dict, winner: str, seconds: float) -> str:
    """ "Đấu trường VS" for one round of a "So sánh": two cards (the winner's border turns gold, the loser dims to 45%),
    the VS badge pops, the "ROUND N · LABEL" card drops, and the stat bars run from empty (the winner's in gold).
    `a` and `b` are {name, value (text), unit}. The scoreboard stays the compare overlay's."""
    f = min(1.0, seconds / 3.0)
    na, nb = _number(a["value"]), _number(b["value"])
    if na is not None and nb is not None and max(na, nb) > 0:
        pa, pb = round(100 * na / max(na, nb)), round(100 * nb / max(na, nb))
    else:
        pa, pb = (100, 60) if winner == "a" else (60, 100) if winner == "b" else (100, 100)
    cards, script = [], []
    for side, data, pct, left in (("a", a, pa, 40), ("b", b, pb, 550)):
        won = winner == side or winner == "tie"
        lost = winner not in (side, "tie")
        bar = ACCENT if won else CYAN
        cards.append(
            f'<div id="card{side}" style="position:absolute;left:{left}px;top:1030px;width:490px;height:290px;background:#0E1020;'
            f'border:5px solid {CYAN};border-radius:16px;padding:20px 24px;opacity:0">'
            f'<div style="{FONT_UI};font-weight:800;font-size:30px;color:#9FB3C8">{_esc(data["name"], 22)}</div>'
            f'<div style="margin-top:10px;font:400 62px Bungee;color:#fff">{_esc(data["value"], 18)}'
            f'<span style="{FONT_UI};font-weight:700;font-size:28px"> {_esc(data.get("unit") or "", 10)}</span></div>'
            f'<div style="margin-top:22px;height:26px;background:#232846;border-radius:13px;overflow:hidden">'
            f'<div id="bar{side}" style="width:0;height:100%;background:{bar};border-radius:13px"></div></div></div>'
        )
        script.append(
            f'tl.fromTo("#card{side}", {{x: {-420 if side == "a" else 420}, opacity: 0}}, {{x: 0, opacity: 1, duration: {0.5 * f:.3f}, ease: "back.out(1.3)"}}, {0.5 * f:.3f});'
        )
        script.append(
            f'tl.to("#bar{side}", {{width: "{pct}%", duration: {1.0 * f:.3f}, ease: "power2.out"}}, {0.9 * f:.3f});'
        )
        if won:
            script.append(
                f'tl.to("#card{side}", {{borderColor: "{ACCENT}", boxShadow: "0 0 36px {ACCENT}", duration: {0.3 * f:.3f}}}, {2.0 * f:.3f});'
            )
        elif lost:
            script.append(f'tl.to("#card{side}", {{opacity: 0.45, duration: {0.3 * f:.3f}}}, {2.0 * f:.3f});')
    win = winjs = ""
    if winner in ("a", "b"):
        wl = 40 if winner == "a" else 550
        win = (
            f'<div id="win" style="position:absolute;left:{wl + 120}px;top:960px;width:250px;height:70px;border-radius:35px;'
            f"background:{ACCENT};color:#111;text-align:center;line-height:70px;font:400 40px Bungee;"
            f'box-shadow:0 0 34px {ACCENT},0 5px 0 #000;opacity:0">WIN</div>'
        )
        winjs = (
            f'tl.fromTo("#win", {{scale: 0, rotation: -14, opacity: 1}}, '
            f'{{scale: 1, rotation: -4, duration: {0.4 * f:.3f}, ease: "back.out(3)"}}, {2.0 * f:.3f});'
        )
    return f"""<div id="stage" style="position:absolute;left:0;top:0;width:1080px;height:1920px">
  <img src="assets/photo.jpg" style="position:absolute;left:0;top:0;width:1080px;height:1920px" />
  <div id="round" style="position:absolute;left:90px;width:900px;top:280px;height:96px;background:#111;border:4px solid {ACCENT};
    border-radius:14px;text-align:center;line-height:90px;font:400 44px Bungee;color:{ACCENT};opacity:0">ROUND {round_no} · {_esc(label, 24)}</div>
  {"".join(cards)}
  <div id="vs" style="position:absolute;left:465px;top:860px;width:150px;height:150px;border-radius:50%;background:{ACCENT};color:#111;
    text-align:center;line-height:150px;font:400 64px Bungee;box-shadow:0 0 30px {ACCENT},0 6px 0 #000;opacity:0">VS</div>
  <div id="shock" style="position:absolute;left:440px;top:835px;width:200px;height:200px;border-radius:50%;border:6px solid {ACCENT};opacity:0"></div>
  <div id="flash" style="position:absolute;left:0;top:0;width:1080px;height:1920px;background:#fff;opacity:0"></div>
  <div id="sweep" style="position:absolute;left:-400px;top:0;width:300px;height:1920px;transform:skewX(-18deg);
    background:linear-gradient(90deg,transparent,rgba(255,255,255,0.28),transparent)"></div>
  {win}
</div>
<script>
tl.fromTo("#flash", {{opacity: 0.85}}, {{opacity: 0, duration: {0.35 * f:.3f}}}, {0.3 * f:.3f});
tl.fromTo("#shock", {{scale: 0.4, opacity: 0.9}}, {{scale: 6, opacity: 0, duration: {0.8 * f:.3f}, ease: "power2.out"}}, {0.5 * f:.3f});
tl.fromTo("#sweep", {{x: 0}}, {{x: 1900, duration: {1.1 * f:.3f}, ease: "power1.inOut"}}, {2.0 * f:.3f});
tl.to("#vs", {{scale: 1.12, duration: 0.45, ease: "sine.inOut", yoyo: true, repeat: {max(1, int(seconds / 0.9))}}}, {0.9 * f:.3f});
{winjs}
tl.fromTo("#round", {{y: -300, opacity: 1}}, {{y: 0, duration: {0.5 * f:.3f}, ease: "bounce.out"}}, 0);
tl.fromTo("#vs", {{scale: 0, opacity: 1}}, {{scale: 1, duration: {0.4 * f:.3f}, ease: "back.out(2.5)"}}, {0.3 * f:.3f});
{chr(10).join(script)}
</script>"""


def arena_sounds(seconds: float) -> list[tuple[str, float]]:
    f = min(1.0, seconds / 3.0)
    return [("pop", round(0.3 * f, 2)), ("ding", round(2.0 * f, 2))]


MAX_PARTS = 8
MAX_ANSWERS = 5


def parts_times(seconds: float, count: int) -> list[float]:
    f = min(1.0, seconds / (0.8 + 0.45 * count + 1.6))
    return [round((0.8 + 0.45 * i) * f, 3) for i in range(count)]


def parts_table_html(title: str, items: list[dict], total: int | None, budget: int | None, seconds: float) -> str:
    """ "Bảng linh kiện": a build's parts one row at a time (role chip, name, price counting up), then the total counts up
    and, when there is a budget, a bar fills to show how much of it is spent. Rows are {role, name, price | None}."""
    f = min(1.0, seconds / (0.8 + 0.45 * len(items) + 1.6))
    times = parts_times(seconds, len(items))
    pitch = min(150, 880 // max(len(items), 1))
    height = pitch - 16
    rows, script = [], []
    for i, item in enumerate(items):
        top = 430 + i * pitch
        price = item.get("price")
        rows.append(
            f'<div id="pr{i}" style="position:absolute;left:46px;top:{top}px;width:988px;height:{height}px;border-radius:18px;'
            f'background:linear-gradient(90deg,#1B2040,#12162E);border:3px solid {CYAN}66;opacity:0;overflow:hidden">'
            f'<div style="position:absolute;left:0;top:0;width:190px;height:100%;background:{CYAN};color:#0B0818;{FONT_UI};'
            f"font-weight:900;font-size:26px;text-align:center;display:flex;align-items:center;justify-content:center;"
            f'padding:0 8px">{_esc(item["role"], 12).upper()}</div>'
            f'<div style="position:absolute;left:208px;top:0;width:520px;height:100%;{FONT_UI};font-weight:800;font-size:31px;'
            f'line-height:35px;display:flex;align-items:center;color:#fff">{_esc(item["name"], 46)}</div>'
            f'<div id="pv{i}" style="position:absolute;right:20px;top:0;height:100%;display:flex;align-items:center;'
            f'font:400 {38 if price else 28}px Bungee;color:{ACCENT}">{money(price) if price else "—"}</div></div>'
        )
        script.append(
            f'tl.fromTo("#pr{i}", {{x: 700, opacity: 0}}, {{x: 0, opacity: 1, duration: {0.4 * f:.3f}, ease: "back.out(1.2)"}}, {times[i]:.3f});'
        )
        if price:
            script.append(
                f'tl.fromTo("#pv{i}", {{scale: 1.7}}, {{scale: 1, duration: {0.3 * f:.3f}, ease: "back.out(2)"}}, {times[i] + 0.25 * f:.3f});'
            )
    end = (times[-1] if times else 0) + 0.6 * f
    foot_top = 430 + len(items) * pitch + 20
    spent = (total or sum(i.get("price") or 0 for i in items)) or None
    foot = ""
    if spent:
        pct = min(100, round(100 * spent / budget)) if budget else 100
        foot = (
            f'<div id="tot" style="position:absolute;left:46px;top:{foot_top}px;width:988px;height:150px;border-radius:20px;'
            f'background:{ACCENT};color:#111;opacity:0;box-shadow:0 0 40px {ACCENT}AA">'
            f'<div style="position:absolute;left:30px;top:18px;{FONT_UI};font-weight:900;font-size:30px">TỔNG</div>'
            f'<div id="totv" style="position:absolute;right:30px;top:6px;font:400 74px/110px Bungee">0đ</div>'
            + (
                '<div style="position:absolute;left:30px;right:30px;bottom:14px;height:18px;border-radius:9px;background:#00000033">'
                '<div id="bud" style="width:0;height:100%;border-radius:9px;background:#111"></div></div>'
                if budget
                else ""
            )
            + "</div>"
        )
        script.append(
            f'tl.fromTo("#tot", {{y: 120, opacity: 0}}, {{y: 0, opacity: 1, duration: {0.4 * f:.3f}, ease: "back.out(1.5)"}}, {end:.3f});'
        )
        script.append(
            f'tl.to({{n: 0}}, {{n: {spent}, duration: {0.9 * f:.3f}, ease: "power2.out", '
            f'onUpdate: function() {{ document.getElementById("totv").textContent = Math.round(this.targets()[0].n).toString().replace(/\\B(?=(\\d{{3}})+(?!\\d))/g, ".") + "đ"; }}}}, {end:.3f});'
        )
        if budget:
            script.append(
                f'tl.to("#bud", {{width: "{pct}%", duration: {0.9 * f:.3f}, ease: "power2.out"}}, {end:.3f});'
            )
    size = max(46, min(88, int(1000 / max(len(title), 1) * 1.7)))
    heading = (
        f'<div id="ttl" style="position:absolute;left:40px;width:1000px;top:230px;height:170px;display:flex;align-items:center;'
        f"justify-content:center;text-align:center;font:400 {size}px/1.05 Bungee;color:{ACCENT};"
        f'text-shadow:0 6px 0 #000,0 0 36px {ACCENT}88;opacity:0">{_esc(title, 40)}</div>'
        f'<script>tl.fromTo("#ttl", {{scale: 1.5, opacity: 0}}, {{scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.7)"}}, 0);</script>'
    )
    return f"""{stage_html(seconds, CYAN)}
{heading}{"".join(rows)}{foot}
<script>
{chr(10).join(script)}
</script>"""


def parts_sounds(items: list[dict], seconds: float, with_total: bool) -> list[tuple[str, float]]:
    beeps = [("pop", at + 0.25) for at in parts_times(seconds, len(items))]
    if with_total:
        f = min(1.0, seconds / (0.8 + 0.45 * len(items) + 1.6))
        beeps.append(("ding", round((parts_times(seconds, len(items))[-1] if items else 0) + 0.7 * f, 3)))
    return beeps


def qa_times(seconds: float, count: int) -> list[float]:
    f = min(1.0, seconds / (1.6 + 0.7 * count + 0.6))
    return [round((1.6 + 0.7 * i) * f, 3) for i in range(count)]


def qa_reveal_html(question: str, answers: list[str], kicker: str, seconds: float) -> str:
    """ "Hỏi - đáp": a question card pops in with a wipe (the asker's kicker above it), then the answers drop in one by
    one, numbered, the last one in gold with a glow ("ĐÁP ÁN")."""
    f = min(1.0, seconds / (1.6 + 0.7 * len(answers) + 0.6))
    times = qa_times(seconds, len(answers))
    qsize = max(40, min(62, int(2600 / max(len(question), 1) + 30)))
    script = [
        'tl.fromTo("#qk", {y: -80, opacity: 0}, {y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)"}, 0);',
        f'tl.fromTo("#qc", {{scale: 0.6, opacity: 0}}, {{scale: 1, opacity: 1, duration: {0.5 * f:.3f}, ease: "back.out(1.6)"}}, {0.2 * f:.3f});',
        f'tl.fromTo("#qt", {{clipPath: "inset(0 100% 0 0)"}}, {{clipPath: "inset(0 0% 0 0)", duration: {0.9 * f:.3f}, ease: "none"}}, {0.5 * f:.3f});',
    ]
    cards = []
    pitch = min(190, 760 // max(len(answers), 1))
    for i, text in enumerate(answers):
        last = i == len(answers) - 1
        top = 820 + i * pitch
        color = ACCENT if last else CYAN
        cards.append(
            f'<div id="an{i}" style="position:absolute;left:46px;top:{top}px;width:988px;height:{pitch - 18}px;border-radius:20px;'
            f"background:{'#2A2410' if last else 'linear-gradient(90deg,#1B2040,#12162E)'};border:4px solid {color};opacity:0;"
            f'{"box-shadow:0 0 40px " + ACCENT + "99;" if last else ""}">'
            f'<div style="position:absolute;left:0;top:0;width:110px;height:100%;background:{color};color:#111;font:400 62px Bungee;'
            f'text-align:center;line-height:{pitch - 18}px;border-radius:14px 0 0 14px">{i + 1}</div>'
            f'<div style="position:absolute;left:132px;right:20px;top:0;height:100%;display:flex;align-items:center;{FONT_UI};'
            f'font-weight:800;font-size:32px;line-height:38px;color:{"#FFE680" if last else "#fff"}">{_esc(text, 90)}</div></div>'
        )
        script.append(
            f'tl.fromTo("#an{i}", {{y: -140, opacity: 0, rotation: -3}}, {{y: 0, opacity: 1, rotation: 0, duration: {0.5 * f:.3f}, ease: "bounce.out"}}, {times[i]:.3f});'
        )
    return f"""{stage_html(seconds, PINK)}
<div id="qk" style="position:absolute;left:46px;top:250px;width:500px;height:70px;border-radius:35px;background:{PINK};color:#fff;
  {FONT_UI};font-weight:900;font-size:30px;text-align:center;line-height:70px;opacity:0">{_esc(kicker, 30)}</div>
<div id="qc" style="position:absolute;left:46px;top:340px;width:988px;height:400px;border-radius:26px;background:#14172B;
  border:4px solid {CYAN};box-shadow:0 0 44px {CYAN}77;opacity:0;overflow:hidden">
  <div id="qt" style="position:absolute;left:36px;right:36px;top:0;height:100%;display:flex;align-items:center;
    font:400 {qsize}px/1.2 Bungee;color:#fff">{_esc(question, 120)}</div></div>
{"".join(cards)}
<script>
{chr(10).join(script)}
</script>"""


def qa_sounds(count: int, seconds: float) -> list[tuple[str, float]]:
    return [("pop", 0.3)] + [
        ("ding" if i == count - 1 else "pop", at + 0.3) for i, at in enumerate(qa_times(seconds, count))
    ]


def _title_html(title: str, top: int = 230, height: int = 170) -> str:
    size = max(44, min(88, int(1000 / max(len(title), 1) * 1.7)))
    return (
        f'<div id="ttl" style="position:absolute;left:40px;width:1000px;top:{top}px;height:{height}px;display:flex;'
        f"align-items:center;justify-content:center;text-align:center;font:400 {size}px/1.05 Bungee;color:{ACCENT};"
        f'text-shadow:0 6px 0 #000,0 0 36px {ACCENT}88;opacity:0">{_esc(title, 44)}</div>'
        '<script>tl.fromTo("#ttl", {scale: 1.5, opacity: 0}, {scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.7)"}, 0);</script>'
    )


MAX_STEPS = 6
RISK_COLOR = {"none": CYAN, "low": "#FFB703", "power": RED}
RISK_TAG = {"low": "CẨN THẬN", "power": "TẮT NGUỒN"}


def steps_times(seconds: float, count: int) -> list[float]:
    f = min(1.0, seconds / (0.9 + 0.8 * count + 0.5))
    return [round((0.9 + 0.8 * i) * f, 3) for i in range(count)]


def steps_flow_html(title: str, steps: list[dict], seconds: float) -> str:
    """ "Các bước": a vertical line grows down while numbered steps pop in along it, each with its title and detail; a step with
    a risk gets an amber or red tag. Steps are {title, detail, risk}."""
    f = min(1.0, seconds / (0.9 + 0.8 * len(steps) + 0.5))
    times = steps_times(seconds, len(steps))
    pitch = min(230, 1320 // max(len(steps), 1))
    cards, script = [], []
    for i, step in enumerate(steps):
        top = 440 + i * pitch
        color = RISK_COLOR.get(step.get("risk"), CYAN)
        tag = RISK_TAG.get(step.get("risk"))
        detail = (
            f'<div style="{FONT_UI};font-weight:600;font-size:26px;line-height:31px;color:#B8C4E0;margin-top:6px">{_esc(step.get("detail") or "", 90)}</div>'
            if step.get("detail")
            else ""
        )
        cards.append(
            f'<div id="st{i}" style="position:absolute;left:46px;top:{top}px;width:988px;height:{pitch - 22}px;opacity:0">'
            f'<div style="position:absolute;left:0;top:0;width:100px;height:100px;border-radius:50%;background:{color};color:#111;'
            f'font:400 56px/100px Bungee;text-align:center;box-shadow:0 0 30px {color}AA">{i + 1}</div>'
            f'<div style="position:absolute;left:128px;right:0;top:0;min-height:100px;padding:14px 22px;border-radius:20px;'
            f'background:linear-gradient(90deg,#1B2040,#12162E);border:3px solid {color}88">'
            f'<div style="{FONT_UI};font-weight:900;font-size:34px;line-height:38px;color:#fff">{_esc(step["title"], 60)}</div>{detail}</div>'
            + (
                f'<div style="position:absolute;right:16px;top:-16px;padding:4px 16px;border-radius:14px;background:{color};color:#111;'
                f'{FONT_UI};font-weight:900;font-size:22px">{tag}</div>'
                if tag
                else ""
            )
            + "</div>"
        )
        script.append(
            f'tl.fromTo("#st{i}", {{x: -120, opacity: 0, scale: 0.9}}, {{x: 0, opacity: 1, scale: 1, duration: {0.45 * f:.3f}, ease: "back.out(1.5)"}}, {times[i]:.3f});'
        )
    last = times[-1] if times else 0
    return f"""{stage_html(seconds, CYAN)}
{_title_html(title)}
<div id="spine" style="position:absolute;left:94px;top:480px;width:6px;height:{max(pitch * len(steps) - 120, 10)}px;border-radius:3px;
  background:linear-gradient({CYAN},{PINK});transform-origin:top;transform:scaleY(0)"></div>
{"".join(cards)}
<script>
tl.to("#spine", {{scaleY: 1, duration: {max(last, 0.4):.3f}, ease: "none"}}, {0.9 * f:.3f});
{chr(10).join(script)}
</script>"""


def steps_sounds(count: int, seconds: float) -> list[tuple[str, float]]:
    return [("pop", at + 0.2) for at in steps_times(seconds, count)]


def legend_html(product: str, year: int, price: str, points: list[str], verdict: str, seconds: float) -> str:
    """ "Huyền thoại": the launch year counts up from a decade earlier, the launch price slams in, the reasons follow, and
    a verdict stamp lands at the end ("today")."""
    f = min(1.0, seconds / (1.0 + 0.7 * len(points) + 1.6))
    cards, script = [], []
    for i, text in enumerate(points[:4]):
        top = 1010 + i * 150
        cards.append(
            f'<div id="pt{i}" style="position:absolute;left:60px;top:{top}px;width:960px;height:128px;border-radius:18px;'
            f"background:linear-gradient(90deg,#2A2410,#14172B);border-left:12px solid {ACCENT};opacity:0;{FONT_UI};"
            f'font-weight:800;font-size:31px;line-height:36px;color:#fff;display:flex;align-items:center;padding:0 28px">{_esc(text, 80)}</div>'
        )
        script.append(
            f'tl.fromTo("#pt{i}", {{x: 600, opacity: 0}}, {{x: 0, opacity: 1, duration: {0.45 * f:.3f}, ease: "power3.out"}}, {(1.5 + 0.7 * i) * f:.3f});'
        )
    stamp_at = (1.5 + 0.7 * min(len(points), 4)) * f
    stamp = (
        f'<div id="vd" style="position:absolute;left:140px;top:{1010 + min(len(points), 4) * 150 + 10}px;width:800px;height:120px;'
        f"border:8px solid {RED};border-radius:16px;color:{RED};font:400 56px/104px Bungee;text-align:center;opacity:0;"
        f'background:#00000099">{_esc(verdict, 22)}</div>'
        f'<script>tl.fromTo("#vd", {{scale: 3, rotation: -12, opacity: 0}}, {{scale: 1, rotation: -3, opacity: 1, duration: {0.35 * f:.3f}, ease: "power4.in"}}, {stamp_at:.3f});'
        f'tl.to("#stage2", {{x: 12, y: -8, duration: 0.06, yoyo: true, repeat: 5}}, {stamp_at + 0.35 * f:.3f});</script>'
        if verdict
        else ""
    )
    return f"""{stage_html(seconds, ACCENT)}
<div id="stage2" style="position:absolute;left:0;top:0;width:1080px;height:1920px">
<div style="position:absolute;left:0;width:1080px;top:230px;text-align:center;{FONT_UI};font-weight:900;font-size:36px;color:{CYAN};letter-spacing:6px">HUYỀN THOẠI</div>
<div style="position:absolute;left:40px;width:1000px;top:290px;height:130px;display:flex;align-items:center;justify-content:center;text-align:center;font:400 {max(44, min(84, int(1000 / max(len(product), 1) * 1.7)))}px/1.05 Bungee;color:#fff;text-shadow:0 6px 0 #000">{_esc(product, 40)}</div>
<div id="yr" style="position:absolute;left:0;width:1080px;top:470px;text-align:center;font:400 220px/230px Bungee;color:{ACCENT};text-shadow:0 8px 0 #000,0 0 60px {ACCENT}88">{year - 10}</div>
<div id="pc" style="position:absolute;left:0;width:1080px;top:740px;text-align:center;font:400 80px/90px Bungee;color:#fff;opacity:0;text-shadow:0 5px 0 #000">{_esc(price, 24)}</div>
<div style="position:absolute;left:0;width:1080px;top:850px;text-align:center;{FONT_UI};font-weight:800;font-size:30px;color:#9FB3C8;opacity:0.9">GIÁ RA MẮT</div>
{"".join(cards)}{stamp}
</div>
<script>
tl.to({{n: {year - 10}}}, {{n: {year}, duration: {1.0 * f:.3f}, ease: "power2.out", onUpdate: function() {{ document.getElementById("yr").textContent = Math.round(this.targets()[0].n); }}}}, 0);
tl.fromTo("#pc", {{scale: 2.4, opacity: 0}}, {{scale: 1, opacity: 1, duration: {0.4 * f:.3f}, ease: "back.out(1.8)"}}, {1.0 * f:.3f});
{chr(10).join(script)}
</script>"""


def legend_sounds(points: int, has_verdict: bool, seconds: float) -> list[tuple[str, float]]:
    f = min(1.0, seconds / (1.0 + 0.7 * points + 1.6))
    beeps = [("coin", round(1.0 * f, 2))] + [
        ("pop", round((1.5 + 0.7 * i) * f + 0.2, 2)) for i in range(min(points, 4))
    ]
    if has_verdict:
        beeps.append(("wrong", round((1.5 + 0.7 * min(points, 4)) * f + 0.3, 2)))
    return beeps


SPEC_KEYS = (("cpu", "CPU"), ("gpu", "GPU"), ("ram", "RAM"), ("storage", "Ổ CỨNG"))


def spec_versus_html(game: str, release: str, low: dict, rec: dict, seconds: float) -> str:
    """ "Cấu hình game": two columns, MIN (cyan) and KHUYẾN NGHỊ (gold), their spec rows lighting up one pair at a time."""
    rows = [
        (label, low.get(key) or "—", rec.get(key) or "—") for key, label in SPEC_KEYS if low.get(key) or rec.get(key)
    ]
    f = min(1.0, seconds / (1.0 + 0.7 * len(rows) + 0.6))
    cards, script = [], []
    for i, (label, a, b) in enumerate(rows):
        top = 640 + i * 250
        cards.append(
            f'<div id="sp{i}" style="position:absolute;left:46px;top:{top}px;width:988px;height:230px;opacity:0">'
            f'<div style="position:absolute;left:0;top:0;width:988px;height:46px;{FONT_UI};font-weight:900;font-size:28px;color:#9FB3C8;'
            f'letter-spacing:4px">{label}</div>'
            f'<div style="position:absolute;left:0;top:52px;width:482px;height:170px;border-radius:18px;background:#12162E;border:4px solid {CYAN};'
            f"{FONT_UI};font-weight:800;font-size:30px;line-height:35px;color:#fff;display:flex;align-items:center;justify-content:center;"
            f'text-align:center;padding:10px 16px">{_esc(a, 46)}</div>'
            f'<div style="position:absolute;left:506px;top:52px;width:482px;height:170px;border-radius:18px;background:#2A2410;border:4px solid {ACCENT};'
            f"box-shadow:0 0 30px {ACCENT}66;{FONT_UI};font-weight:800;font-size:30px;line-height:35px;color:#FFE680;display:flex;"
            f'align-items:center;justify-content:center;text-align:center;padding:10px 16px">{_esc(b, 46)}</div></div>'
        )
        script.append(
            f'tl.fromTo("#sp{i}", {{y: 90, opacity: 0}}, {{y: 0, opacity: 1, duration: {0.45 * f:.3f}, ease: "back.out(1.4)"}}, {(1.0 + 0.7 * i) * f:.3f});'
        )
    return f"""{stage_html(seconds, CYAN)}
{_title_html(game, 230, 150)}
<div style="position:absolute;left:0;width:1080px;top:408px;text-align:center;{FONT_UI};font-weight:800;font-size:30px;color:#9FB3C8">{_esc(release, 30)}</div>
<div id="hd" style="position:absolute;left:46px;top:480px;width:988px;height:110px;opacity:0">
  <div style="position:absolute;left:0;top:0;width:482px;height:100px;border-radius:50px;background:{CYAN};color:#0B0818;font:400 40px/100px Bungee;text-align:center">TỐI THIỂU</div>
  <div style="position:absolute;left:506px;top:0;width:482px;height:100px;border-radius:50px;background:{ACCENT};color:#111;font:400 40px/100px Bungee;text-align:center">KHUYẾN NGHỊ</div></div>
{"".join(cards)}
<script>
tl.fromTo("#hd", {{scale: 0.7, opacity: 0}}, {{scale: 1, opacity: 1, duration: {0.4 * f:.3f}, ease: "back.out(2)"}}, {0.4 * f:.3f});
{chr(10).join(script)}
</script>"""


def spec_sounds(count: int, seconds: float) -> list[tuple[str, float]]:
    f = min(1.0, seconds / (1.0 + 0.7 * count + 0.6))
    return [("pop", round((1.0 + 0.7 * i) * f + 0.2, 2)) for i in range(count)]


def price_guess_html(name: str, hint: str, price: int, seconds: float) -> str:
    """ "Đoán giá": the product's name and hint, a shaking "???" with a 3-2-1 countdown, then the price slams in gold with a
    flash and a shockwave."""
    f = min(1.0, seconds / 5.0)
    return f"""{stage_html(seconds, PINK)}
{_title_html(name, 250, 200)}
<div style="position:absolute;left:60px;width:960px;top:480px;text-align:center;{FONT_UI};font-weight:800;font-size:34px;line-height:42px;color:#B8C4E0">{_esc(hint, 100)}</div>
<div style="position:absolute;left:0;width:1080px;top:700px;text-align:center;{FONT_UI};font-weight:900;font-size:40px;color:{CYAN};letter-spacing:8px">GIÁ BAO NHIÊU?</div>
<div id="q" style="position:absolute;left:0;width:1080px;top:820px;text-align:center;font:400 260px/270px Bungee;color:#fff;text-shadow:0 8px 0 #000,0 0 50px {PINK}">???</div>
<div id="cd" style="position:absolute;left:0;width:1080px;top:1200px;text-align:center;font:400 200px/210px Bungee;color:{ACCENT};opacity:0;text-shadow:0 8px 0 #000">3</div>
<div id="shock" style="position:absolute;left:340px;top:900px;width:400px;height:400px;border-radius:50%;border:8px solid {ACCENT};opacity:0"></div>
<div id="pr" style="position:absolute;left:0;width:1080px;top:820px;text-align:center;font:400 {120 if price < 10_000_000 else 100}px/270px Bungee;color:{ACCENT};opacity:0;text-shadow:0 8px 0 #000,0 0 60px {ACCENT}AA">{money(price)}</div>
<div id="flash" style="position:absolute;left:0;top:0;width:1080px;height:1920px;background:#fff;opacity:0"></div>
<script>
tl.to("#q", {{x: 10, rotation: 2, duration: 0.07, yoyo: true, repeat: {int(3.4 * f / 0.07)}}}, {0.6 * f:.3f});
tl.fromTo("#cd", {{scale: 2, opacity: 1}}, {{scale: 1, opacity: 0.2, duration: 0.8 * {f:.3f}, ease: "power2.in", onStart: function() {{ document.getElementById("cd").textContent = "3"; }}}}, {1.2 * f:.3f});
tl.fromTo("#cd", {{scale: 2, opacity: 1}}, {{scale: 1, opacity: 0.2, duration: 0.8 * {f:.3f}, ease: "power2.in", onStart: function() {{ document.getElementById("cd").textContent = "2"; }}}}, {2.0 * f:.3f});
tl.fromTo("#cd", {{scale: 2, opacity: 1}}, {{scale: 1, opacity: 0.2, duration: 0.8 * {f:.3f}, ease: "power2.in", onStart: function() {{ document.getElementById("cd").textContent = "1"; }}}}, {2.8 * f:.3f});
tl.set("#q", {{opacity: 0}}, {3.7 * f:.3f});
tl.set("#cd", {{opacity: 0}}, {3.7 * f:.3f});
tl.fromTo("#flash", {{opacity: 0.9}}, {{opacity: 0, duration: 0.35}}, {3.7 * f:.3f});
tl.fromTo("#pr", {{scale: 3, opacity: 0}}, {{scale: 1, opacity: 1, duration: 0.35, ease: "power4.in"}}, {3.7 * f:.3f});
tl.fromTo("#shock", {{scale: 0.3, opacity: 0.9}}, {{scale: 4, opacity: 0, duration: 0.8, ease: "power2.out"}}, {4.0 * f:.3f});
tl.to("#pr", {{scale: 1.06, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: 8}}, {4.2 * f:.3f});
</script>"""


def guess_sounds(seconds: float) -> list[tuple[str, float]]:
    f = min(1.0, seconds / 5.0)
    return [
        ("pop", round(1.2 * f, 2)),
        ("pop", round(2.0 * f, 2)),
        ("pop", round(2.8 * f, 2)),
        ("coin", round(3.7 * f, 2)),
    ]


def series_title_html(label: str, episode: int | None, seconds: float, photo: bool = False) -> str:
    """The backdrop of a series' title scene: the neon stage, a glowing ring that spins up behind the middle of the frame,
    a "TẬP n" chip and the series name sliding in below the title text (which the render core draws on top)."""
    f = min(1.0, seconds / 3.0)
    chip = f"TẬP {episode:02d}" if episode else "TẬP MỚI"
    ticks = "".join(
        f'<i style="position:absolute;left:{540 - 3}px;top:{1000 - 330}px;width:6px;height:46px;background:{CYAN};'
        f'transform-origin:3px 330px;transform:rotate({a}deg);box-shadow:0 0 14px {CYAN}"></i>'
        for a in range(0, 360, 15)
    )
    pic = (
        f'<div id="pic" style="position:absolute;left:340px;top:800px;width:400px;height:400px;border-radius:50%;overflow:hidden;'
        f'opacity:0;box-shadow:0 0 50px {PINK}88"><img src="assets/photo.jpg" style="width:400px;height:400px;object-fit:cover"></div>'
        if photo
        else ""
    )
    return f"""{stage_html(seconds, CYAN)}
<div id="ring" style="position:absolute;left:0;top:0;width:1080px;height:1920px;opacity:0">
  <div style="position:absolute;left:260px;top:720px;width:560px;height:560px;border-radius:50%;border:8px solid {CYAN};
    box-shadow:0 0 60px {CYAN},inset 0 0 60px {CYAN}66"></div>
  <div style="position:absolute;left:330px;top:790px;width:420px;height:420px;border-radius:50%;border:6px dashed {PINK};
    box-shadow:0 0 40px {PINK}"></div>
  {ticks}
</div>
{pic}
<div id="chip" style="position:absolute;left:0;width:1080px;top:1330px;text-align:center;opacity:0">
  <span style="display:inline-block;padding:10px 48px;border-radius:50px;background:{ACCENT};color:#111;font:400 62px/84px Bungee;
    box-shadow:0 0 44px {ACCENT}AA">{chip}</span></div>
<div id="lbl" style="position:absolute;left:40px;width:1000px;top:1450px;text-align:center;opacity:0;{FONT_UI};font-weight:900;
  font-size:40px;letter-spacing:6px;color:#fff;text-shadow:0 0 24px {CYAN}">{_esc(label.upper(), 40)}</div>
<script>
tl.fromTo("#ring", {{scale: 0.4, rotation: -90, opacity: 0, transformOrigin: "540px 1000px"}}, {{scale: 1, rotation: 0, opacity: 1, duration: {0.8 * f:.3f}, ease: "back.out(1.4)"}}, 0);
tl.to("#ring", {{rotation: 360, duration: {max(seconds, 3.0):.3f}, ease: "none", transformOrigin: "540px 1000px"}}, {0.8 * f:.3f});
tl.fromTo("#pic", {{scale: 0.3, opacity: 0}}, {{scale: 1, opacity: 1, duration: {0.7 * f:.3f}, ease: "back.out(1.6)"}}, {0.35 * f:.3f});
tl.to("#pic", {{scale: 1.06, duration: 1.6, ease: "sine.inOut", yoyo: true, repeat: {max(1, int(seconds / 1.6))}}}, {1.1 * f:.3f});
tl.fromTo("#chip", {{y: 120, opacity: 0, scale: 0.6}}, {{y: 0, opacity: 1, scale: 1, duration: {0.5 * f:.3f}, ease: "back.out(2)"}}, {0.5 * f:.3f});
tl.fromTo("#lbl", {{opacity: 0, y: 40}}, {{opacity: 1, y: 0, duration: {0.5 * f:.3f}}}, {0.9 * f:.3f});
</script>"""


def series_title_sounds(seconds: float) -> list[tuple[str, float]]:
    return [("pop", round(0.5 * min(1.0, seconds / 3.0), 2))]
