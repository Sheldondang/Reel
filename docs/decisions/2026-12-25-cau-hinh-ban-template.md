# 2026-12-25: "Cấu hình bẩn", a template of "Video mẫu" that jokes about a cheap PC

The owner named a TikTok channel whose cheap-build videos get many views and comments, and asked for a template with that kind of
content, in the channel's own look: real photos, a strong hook, a mocking voice that laughs, a funny instrumental track. A demo was
made first, then the owner asked for the template itself.

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-25-meo-30s-template](2026-12-25-meo-30s-template.md) | A template may bring a default voice | No, same names. |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music | **In part**, as Đại chiến VS: this template has a track of its own (`OWN_MUSIC`). |

## Decision

- **New template `cau-hinh-ban`**: `tools/video-cau-hinh-ban` and `cau_hinh_ban.py`, run through `huyen_thoai_3d.run_step(kind=…)`.
- **Prices are data, sums are not**: the wallet, the total and what is left are worked out from the prices. Every part is paid once, by
  its own price or by the next `combo`; the total stays under the budget.
- **The jokes are in the words, not in the facts**: the prompt asks for prices and game requirements from the given sources only.
- **Photos on white are cut by flood fill** from the edge (Pillow, no model, no queue). A photo on any other backdrop is refused.
- **Sound tags** `[cười]`, `[thở dài]`, `[hắng giọng]` go to VieNeu as they are; any other tag is an error. Default voice
  `vieneu:adam-2` at 1.35, the slowest that keeps the sample under 45 s.
- **Music**: "Sneaky Snitch" by Kevin MacLeod, CC BY 4.0, in the repo with its licence. The credit is drawn on the last scene and
  written in the caption, since a remix changes the sound and not the picture.
- **New environment variable `CAUHINHBAN_DIR`**, same role as `MEO30S_DIR`.

## Not done

- A price looked up by the app, and a date for each price.
- Warning when a voice of another service is chosen for lines with sound tags.
