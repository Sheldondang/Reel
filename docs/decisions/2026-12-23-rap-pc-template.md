# 2026-12-23: "Ráp PC", a template of "Video mẫu" where real parts are built into a PC in 3D

The owner asked for the "Cấu hình cho game mới" episodes to show eight parts put together one by one like a real build,
with the makers' own photos, and approved the look and the dark red colours from a demo. Brief and spec (Vietnamese):
[docs/briefs/rap-pc.md](../briefs/rap-pc.md).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-14-series-catalog](2026-12-14-series-catalog.md) | `cau_hinh_game_moi` is a series made with the Studio's own scenes | No. The series keeps its card and data; the template is a second way to make the same subject. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part.** See "One look, four palettes". |
| [2026-12-19-template-video-huyen-thoai-3d](2026-12-19-template-video-huyen-thoai-3d.md) | A template reads its limits from `schema.json`, voice per scene, steps shared | No; followed. |

## Decision

- **New template `rap-pc`**: `tools/video-rap-pc` (three.js page `scene.js`, `render.mjs`) and `rap_pc.py`, run through
  `huyen_thoai_3d.run_step(kind=rap_pc)`. Twelve fixed scenes; the building order is not data.
- **A parts library, not photos per episode.** A part only fits if its photo has been measured (socket, slots, scale), so
  parts live in the tool as `parts/<id>/part.json` with WebP cut-outs, and an episode names ids. A member cannot upload a
  photo for a part. Adding one is a small PR; a new shape (AIO cooler, AMD socket, bottom PSU case) needs code.
- **The checks refuse a PC that cannot be built**: socket, kind of RAM, board size, cooler height, card length.
- **One look, four palettes** (`tim`, `do`, `xanh`, `sang`) instead of `style_pack`: the library's styles draw flat scenes
  and cannot draw this one, and the owner wants one recognisable look whose colours follow the game.
- **The voice meets the clicks.** A line marks with "|" the words that must land on a click; `sync.mjs` finds the moment in
  the audio (share of syllables, then the nearest pause) and the scene's motion is stretched to meet it. No provider's word
  timings are needed, so every voice of the Studio works. The mark is stripped before the voice is made.
- **The opening shows all eight parts floating and glowing around the case** (owner's reference, 23/12), pulled into the
  case at the end.
- **Prices are not in the data**: they change faster than a video and the owner's rule is not to quote unverified prices.
- **Without a graphics card** the page draws its 3D at 80 % and two Chromes film alternate frames; time limits are 20 min
  (draft) and 45 min (final). Such a render holds the worker's queue, so a render machine is the recommended way.
- **New environment variable `RAPPC_DIR`**, same role as `TIERLIST_DIR`.

## Not done

- Only one part of each kind exists. The next ones to add are the owner's choice.
- The photo of the i5-14400F is a shop's (Intel publishes no straight-on photo of that model); the other seven are the makers'.
- `media/sample.mp4` and `poster.jpg` for the picker, once a person has approved a sample.
