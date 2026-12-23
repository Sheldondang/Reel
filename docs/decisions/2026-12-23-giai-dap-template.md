# 2026-12-23: "Giải đáp", a template of "Video mẫu" that answers a question with measured numbers

The owner asked for the "Giải đáp" series to have its own template with good motion graphics and the makers' photos, watched
a demo, and approved the script of episode 1 (Ryzen 5 5600 with an RTX 5070).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-14-series-catalog](2026-12-14-series-catalog.md) | `giai_dap` is a series made with the Studio's own scenes | No. The series keeps its card and data; the template is a second way to make the same subject. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part**, as [Ráp PC](2026-12-23-rap-pc-template.md): one look, because its scenes (falling bars, scales, meter) are not kinds the library draws. |
| [2026-12-19-template-video-huyen-thoai-3d](2026-12-19-template-video-huyen-thoai-3d.md) | Limits in `schema.json`, a voice line per scene, shared steps | No; followed. |

## Decision

- **New template `giai-dap`**: `tools/video-giai-dap` and `giai_dap.py`, run through `huyen_thoai_3d.run_step`. Nine fixed
  scenes, for a question of the shape "is this card wasted on this CPU?". Another shape of question needs other scenes.
- **The captions follow the voice by phrase.** A voice line and its caption carry the same number of `|`, checked as an error;
  `||` marks the phrase the picture turns on. No provider's word timings are needed.
- **Soft sounds only** (owner: the same heavy hit in every video is tiring). `sfx/` is made by `synth_sfx.py`, nothing below
  200 Hz. The other templates keep theirs.
- **The question card is the channel's, not a comment.** It carries no name, picture or like count, so nobody takes it for
  a screenshot of a real person's comment.
- **Numbers carry their source on screen**: the site, the date, the resolution, and the card used when it is not the one asked
  about.
- **A picture is optional**: without one the scene draws a card with the product's name, so the sample episode ships without
  the makers' and publishers' pictures.
- **New environment variable `GIAIDAP_DIR`**, same role as `RAPPC_DIR`.

## Not done

- Moving the soft sounds to the other templates.
