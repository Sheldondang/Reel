# 2026-12-25: "Mẹo 30 giây", a template of "Video mẫu" that answers one PC problem

The third of the series that lacked a template, after [Deal tuần](2026-12-24-deal-tuan-template.md) and
[Hàng rẻ](2026-12-24-hang-re-template.md). Brief (Vietnamese): [docs/briefs/meo-30s.md](../briefs/meo-30s.md).

The owner saw a first demo (flat diagrams) and asked instead for constant movement, real product photos and numbers, in the
manner of the templates the channel already has; then for the order problem → solution, and a survey at the end ("anh em nào
bị giống vậy không?"). The second demo was approved on 2026-12-25.

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-14-series-catalog](2026-12-14-series-catalog.md) | `meo_30s` is a series of 15–30 s with `duration_max_30` | **In part.** The template runs 30–40 s, because a finished template video under 30 s does not pass QC. The series, its card and its videos are untouched. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part**, as Hàng rẻ: one look, drawn for this template. |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music, "so the music is always one the team picked" | **In part, for this template only.** The owner asked for "Nhạc GG Setup" by default. It is still a track of the team's library, picked by name; without it the episode has no music, and "Bỏ nhạc" still works. |

## Decision

- **New template `meo-30s`**: `tools/video-meo-30s` and `meo_30s.py`, run through `huyen_thoai_3d.run_step(kind=meo_30s)`.
  three.js with text on a 2D canvas. Scenes are `hook`, `c1`–`c2`, `f1`–`f3`, `result`, `survey`, one line each.
- **Two scenes to choose from** (`stage`): `khe_ram`, the mainboard of Ráp PC with two sticks that move between its slots, and
  `anh`, photos of Kho tư liệu, for every other tip. The mainboard, RAM and CPU photos and the board's measurements are copied
  into the tool's `parts/`, so the two templates change apart.
- **The movement has its own length.** A stick needs about 2.6 s to change slots, so a scene never goes under its base length,
  however short its line is.
- **One card per step**: specs (or a switch) or a bar, never both; they share one place under the picture.
- **Links for the numbers are required** (`sources`). Bars with the same unit share one scale through the video.
- **Defaults of a template**: `DEFAULT_VOICE` (voice and speed) and `DEFAULT_MUSIC` (a track's name) are new optional names of a
  template's module. The form opens with the voice filled in; the api applies both when they are not given (MCP). This
  template: `vieneu:hai-dang`, 1.25, "Nhạc GG Setup". Other templates are unchanged. A track claimed on YouTube is never taken.
- **New environment variable `MEO30S_DIR`**, same role as `HANGRE_DIR`.

## Not done

- Other 3D scenes than the RAM slots (video outputs, fan direction): the photo scene covers them for now.
- QC rounds, and hiding the old series card.
- Listening with a real voice, and a person watching the sample against docs/ux-guidelines.md.
