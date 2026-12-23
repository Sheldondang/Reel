# 2026-12-23: "Đại chiến VS", a template of "Video mẫu" where two products taunt each other

The owner asked for comparison videos that are an argument, not slides: two camps in two colours, real product photos,
figures as bars, a source for every claim, no score and no winner. He approved the look from a demo (AMD in red against
RTX in green) and asked for one standard brief and two QC rounds before a final. Brief (Vietnamese):
[docs/briefs/dai-chien-vs.md](../briefs/dai-chien-vs.md).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-14-compare-video](2026-12-14-compare-video.md) | "So sánh 2 sản phẩm" is a video form with rounds, a running score and a verdict, made of slides | **Yes, in part.** The owner asked on 2026-12-24 to remove the old card, so it is hidden as `tier_list`'s was. Its videos, tab, data and MCP tools stay, so no stored video breaks. |
| [2026-12-18-template-video-auto-mode](2026-12-18-template-video-auto-mode.md) | "Tự động" sends the final to Chờ duyệt without asking | **Yes, for this template only.** Its automatic run stops, finished, at the final and waits for QC round 2. |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music, "so the music is always one the team picked" | **Yes, for this template only.** It keeps the beat of the approved demo (made by `synth_sfx.py`, no licence); a library track replaces it. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part**, as [Ráp PC](2026-12-23-rap-pc-template.md): one look, the colours follow the pair. |
| [2026-12-19-video-mau-build-mode](2026-12-19-video-mau-build-mode.md) | A template may narrow `BUILD_MODES` | No. This is the first with `["code"]`; the form no longer shows a build mode a template does not have. |

## Decision

- **New template `dai-chien-vs`**: `tools/video-dai-chien-vs` and `dai_chien_vs.py`, run through
  `huyen_thoai_3d.run_step(kind=dai_chien_vs)`. Scenes `hook`, `t1`…`t8` (4–8 turns), `end`; one voice line each; a scene
  lasts max(its seconds, voice + 0.4 s), and the sounds are placed from those lengths.
- **Two QC rounds, as a shared module** (`template_qc.py`, opted into with `QC_ROUNDS`). Round 1 is `validate`, the
  stills' layout check and a member's confirmation: without it no draft and no paid voice. Round 2 measures the MP4 with
  FFmpeg (size, rate, length, black, frozen, silent, loudness, peak, an empty opening) on the draft and again on the
  final, then a member confirms; without it nothing is sent to Chờ duyệt. A new script version or a new final asks again.
  Kept in the new column `template_video_jobs.qc_json` (migration 0176). Confirming has no MCP tool: it says a person looked.
- **An automatic run is not asked for round 1**, because the member chose not to stop between steps; the machine's checks
  still stop it, and round 2 is always asked.
- **A price older than two days is an error**, so an episode with a price must have it looked up again before it is
  rendered. It is not checked again when the finished video is sent, since a new date is a new script and a new render.
- **Photos are normalised by the api** (centred, one size, WebP) so any pair is balanced; the member clicks the fans.
- **Same axis rule**: each bar has its own full mark (1.3 × the larger value) unless `max` is given.
- **The "So sánh 2 sản phẩm" card is hidden** (`HIDDEN_SERIES`), so [2026-12-19-video-mau-all-series](2026-12-19-video-mau-all-series.md)
  gets a third exception. Its create dialog stays in the code, unreachable, until deleting the series is decided.
- **New environment variable `DAICHIEN_DIR`**, same role as `RAPPC_DIR`.

## Not done

- The brief's other kinds of bar (frame strip, price scale, thermometer, FPS over time).
- The QC rounds for the older templates.
- Listening with a real voice: the levels (`cues.json`) were set by measurement with a synthetic one.
