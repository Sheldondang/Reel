# 2026-12-20: The style library's first four styles in Huyền thoại 3D

Follows [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) (PR 1 of its plan).

## Decision

- **`tools/video-styles`** holds the shared core (`core/core.js`) and four styles: VHS hoài niệm (`vhs`), Tạp chí công
  nghệ (`tap_chi`), BIOS khởi động (`bios`) and Thẻ bài sưu tầm (`the_bai`). Huyền thoại 3D picks one with
  `style_pack`; its `schema.json` enum is the template's allowed list. `classic` (the default) and no value draw as before,
  so episodes already made do not change.
- **The mono font is JetBrains Mono (OFL)**, not DejaVu Sans Mono as the spec said: no DejaVu licence file was at hand,
  and JetBrains Mono has Vietnamese glyphs at 400 and 700. Styles also use the template's fonts (Oswald, Be Vietnam Pro,
  Bungee, Chakra Petch) instead of shipping copies.
- **With a style the 3D card renders with a clear background and no bloom**: the style draws the background, and bloom
  would glow over it. The card is moved into the style's box with a CSS transform; `theme` and `style` are unused.
- **Long text shrinks to fit one line** (`core.fitSize`, measured once the fonts are loaded) instead of wrapping: the
  template's layout check sees text leaving the page but not text overlapping text.
- **The library goes with the tool**: the worker image copies it beside `tools/video-huyen-thoai-3d`, and a render
  machine's bundle carries it inside `tool/` so it counts in the tool's hash. `HT3D_STYLES_DIR` can point elsewhere.

## Measured

Seconds per frame on the render machine (the dev PC, GeForce GTX 1060 3GB; `render.mjs --bench 60` over the GTX 1060
episode). The VPS
was not measured: production is off-limits to agents, and the VPS renders with Chrome's CPU renderer (SwiftShader), the
same as the CPU column.

| | CPU (SwiftShader) | GPU (`--gpu`) |
| --- | --- | --- |
| classic | 1.41 | 0.13 |
| vhs | 0.59 | 0.09 |
| tap_chi | 0.48 | 0.09 |
| bios | 0.47 | 0.07 |
| the_bai | 0.56 | 0.10 |

The styles are faster than classic because they drop bloom.

**VHS file size** (after the owner watched the samples): its grain changed every frame, so x264 at crf 19 made 78 MB
for 34 s (18.5 Mb/s). The grain is now coarser and softer (baked at 180×320, drawn at 8% instead of 10%), it and the
card's shake change 12 times a second, and the style asks for `-tune grain -crf 26 -maxrate 2200k` (a style's optional
`encode`; every other style and classic keep crf 19). Same sample: 9.9 MB for 33.7 s (2.3 Mb/s), about 17.6 MB a minute.

## Not done

- A person watching a full MP4 of each style (required before the styles are used for real).
- The other four Huyền thoại styles of the allowed list (Phim tài liệu, Game 8-bit, Hồ sơ mật, Tier), Build PC and Review
  đơn: later PRs of the plan.
