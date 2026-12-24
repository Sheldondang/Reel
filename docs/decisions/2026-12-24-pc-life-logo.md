# 2026-12-24: PC Life's turning logo, top left, for a few seconds

Asked by the owner of the PC Page, which is becoming "PC Life" (PC deals, game news, life around a PC): take the old round
logo out of the top right corner of new videos and put PC Life's top left; only the lettering, not a round badge, with the
fan in its C turning; and only for a few seconds, because most of these videos are full of words it would cover. He approved
a demo of it on 2026-12-24.

## Earlier decisions this changes, for the PC channel only

| Decision | What it said | Now |
| --- | --- | --- |
| [2026-11-13-brand-logo](2026-11-13-brand-logo.md), [2026-11-28-logo-top-corner](2026-11-28-logo-top-corner.md) | A round badge, top right, from the end of the title scene to the end of the video; a member may move it | The turning logo top left, on the title scene too, at a fixed place. Every other channel keeps its badge. |
| [2026-12-21-huyen-thoai-3d-brand-logo](2026-12-21-huyen-thoai-3d-brand-logo.md) | The templates draw the badge the PC channel uploaded, and none without it | Replaced: the templates always draw PC Life's logo, from the repo. |

## Decision

- **Place and time:** 230 px wide at (36, 64) of 1080×1920. It slides in from the left edge at 0.3 s, leaves at 3.2 s, and is
  back for the last 3.4 s. A video under 8 s keeps it all along. The cover frames of a template hold it still.
- **One picture:** `tools/video-styles/logo/pc-life.png`, five frames side by side. The fan has seven blades, so a seventh of a turn
  loops.
- **Laid by FFmpeg on finished frames,** not by each template's page, so every look is the same and a new template gets it
  with two lines. `corner_logo.mjs` and `reels_render/corner_logo.py` hold the same numbers; a worker test compares them.
- **Who has it:** the eight PC templates, always; ordinary and "Săn Sale" videos while the PC channel's logo is on
  (`series.PC_NEON["brand_id"]`), so "Gắn logo" still turns it off. "Săn Sale" videos had no logo before.
- **Words that were in its place moved:** the "GIẢI ĐÁP #01" tag to the right, Review 3D's progress bar beside it, and the
  headers of nine styles of the library.
- **MP4s made before are not marked outdated** (the fingerprint is unchanged), so nothing waiting in a queue stops.
- **Update render machines:** one on older code refuses an ordinary video with this logo. Templates bring their own copy.

## Limits

- The apps lay their own top bar over about the first 190 px, so part of the logo can sit under it on a phone. The owner
  chose the corner from a demo without that bar; `Y` and `y` are the numbers to change.
- A clip cut from the middle of a video carries no logo.
- The logo on articles' photos and the channel's picture in Quản lý Page are still the uploaded one.
