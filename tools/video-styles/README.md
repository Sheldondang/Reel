# Style library (`tools/video-styles`)

Shared looks for the HTML templates of "Video mẫu" ([decision](../../docs/decisions/2026-12-20-html-engine-style-library.md)).
A template picks one with its data's `style_pack`; the template's `schema.json` enum is the list it allows, and `auto`
hashes the product's name among that list (`core.resolvePack`). `templates.json` holds the approved list of every
template (Huyền thoại 3D, Build PC, Review đơn), and an api test keeps a template's enum equal to its list. Huyền thoại 3D and Tier list use
the library so far; Build PC and Review đơn come with PR 3 and 4 of the plan.

To look at any style, even one a template does not offer: `node render.mjs <data> --preview-style <name> --stills auto`
(Huyền thoại 3D); the Studio never passes it.

```text
core/core.js          helpers every style uses (timing, easing, seeded noise, baked layers, text fitting, fonts, loading)
fonts/                JetBrains Mono `SMono` (400, 700), Lora `SSerif` (400, 700), Tiny5 `SPixel` (400); OFL, with Vietnamese
core/tier_board.js    the Tier list board scene kind `tier_board` (rows, cards, item drop, board and poll) shared by `tier` and `judge`
templates.json        the styles each template may offer (the approved lists) and their Vietnamese labels
styles/<name>/        style.js (the style) and sfx.json (its opening and transition sounds)
```

The page serves this folder at `/__styles/` and loads a style with `core.loadStyle('/__styles', name)`.

## A style

`style.js` exports a default object:

| Key | What it is |
| --- | --- |
| `label` | The Vietnamese name the render log prints |
| `fonts` | Font strings (`'700 40px SMono'`) the page loads before the first frame, so text measured with `core.fitSize` is right |
| `setup(ctx)` | Once, before the first frame: bake the canvases the style reuses |
| `backdrop(g, T, s, ctx)` | Draws the background on the 1080×1920 canvas `g` (`T` total seconds) |
| `card(s, ctx)` | Where the 3D card goes: `{x, y, w, rot, opacity, filter}` on the 540×960 page, or `null` to hide it |
| `scene.<kind>(s, d, ctx)` | The scene's HTML, from its normalized data `d`; kinds `hook, price, specs, compare, stat, list, outro` |
| `overlay(g, T, s, ctx)` | Drawn last, over everything (scanlines, grain, vignette) |
| `transition(t, s, ctx, g)` | The first seconds of a scene: `{stage: {transform, filter}}` or `null`; may also draw on `g` |
| `enter(s, ctx)` | Optional, the opening: `{stage: {...}}` or `null` |
| `encode` | Optional x264 settings for a style that is hard to compress: `{crf, tune, maxrate}` (VHS: grain, capped at 2.2 Mb/s); without it the template's own (crf 19) |

`s = {kind, key, i, t, T, dur, total}`: the scene's kind, the template's own scene key, its index, the time in the scene,
the video's time, the scene's length and the video's length. `ctx = {core, data, theme, W, H, meta, marks}`:
`meta = {series, episode, year, product, kind, brand}`, `marks.ok`/`marks.no` are the template's ✓/✗ SVGs. A style
draws no channel logo: [video-logo](../video-logo/corner_logo.mjs) lays it on the finished frames, top left, for the
first and the last seconds, so keep x 36–266, y 64–198 (of 1080×1920) free of words in the opening and closing scenes.

`sfx.json`: `{"hook": [{"t", "name", "gain"}], "transition": "<name>"}`; every name is a sound of the template's `sfx/`.

## Rules

- Draw from time alone: no state between frames, no `Math.random` (use `core.seeded`), so any frame renders the same.
- Grain and flicker change about 12 times a second, not every frame: every changed pixel costs bitrate.
- Bake what does not move (paper, scanlines, frames) once in `setup`; a frame only copies it.
- Numbers on screen go through `core.fmt` (Vietnamese separators: 1.280, 1,5). A year is written as a year: pass
  `core.isYear(target, unit)` as its third argument (an integer 1900–2100 with no unit), judged on the value
  it counts up to, so "2028" never shows as "2.028" or "1.941" on the way.
- Keep every text inside x 10..530 of the page, and size long text with `core.fitSize` (one line, shrunk to a width).
- Use only glyphs the fonts have (no ●, █, ▶, →): draw dots, bars and arrows with CSS or SVG. Shapes that are not text
  carry `data-nocheck` so the template's layout check skips them.
- Fonts: `SMono`, `SSerif`, `SPixel` from here, and the template's own (`Osw`, `BVP`, `TBai`, `TBevn`, `TBungee`,
  `TChakra`, `TLexend`, `TMontserrat`). Text never goes under 12 px (the layout check warns below that).
- Adding a style: a folder here, its label in `templates.json`, its name in a template's list there and in that
  template's `schema.json` enum, a label in the web editor's `OPTIONS`, and stills of the sample episodes checked by a
  person.

## Tier list board (`tier_board`)

The Tier list template ([decision](../../docs/decisions/2026-12-22-tier-list-template.md)) draws its scenes with one
extra scene kind, `tier_board` (`core/tier_board.js`, `makeTierBoard(P)`): an S/A/B/C/D board, an item dropping into its
row with the earlier items staying, the whole board and the poll. A style that offers Tier list exports
`tierBoard: { base, board }` (its scene lengths and the board built from its own palette and item panel) and a
`scene.tier_board`. Two styles do: `tier` (the classic board, big card stamped then flown to its row) and `judge` (a
5-criteria panel with TỐT / ĐƯỢC / KÉM, the score counting up; board cards show the score). `judge` takes every other
scene kind from `tier`. The template's `auto` picks `judge` with two or more C/D items, else `tier`.
