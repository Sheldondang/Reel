"""The effect templates of the picture layer (docs/decisions/2026-12-15-visual-layer-phase-a.md, spec section 7).

A template is made as a "Cảnh động" (motion.py): HTML and GSAP that HyperFrames renders into the scene's clip, over the
scene's studio picture. Every number is computed here from the data and every motion is a tween on the paused timeline
`tl`, so a render is the same every time. Only `price_slam` exists so far."""

TEMPLATES = ("price_slam",)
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
