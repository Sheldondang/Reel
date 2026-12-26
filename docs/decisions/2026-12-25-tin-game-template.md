# 2026-12-25: "Tin game", a news bulletin template of "Video mẫu"

The owner of the PC Page, which is becoming "PC Life" (PC deals, game news, life around a PC), asked for a game-news bulletin
with effects, sharp news photos, motion, music and the wording of a newscast. He watched a trial MP4 on 2026-12-24 and asked for
it as a template on 2026-12-25. Brief (Vietnamese): [docs/briefs/tin-game.md](../briefs/tin-game.md).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music | **For this template only**: it has a news bed of its own, as Đại chiến VS and Review 3D have theirs. The owner asked for music, and a bulletin is known by its theme. A chosen track replaces it. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part**, as Deal tuần and Hàng rẻ: one look, drawn for this template. |
| [2026-11-28-safe-layout](2026-11-28-safe-layout.md) | Text stays above y 1530 | No. The trial MP4 had its captions lower; the template moved them up, and its layout check blocks any word below. |
| [2026-12-24-pc-life-logo](2026-12-24-pc-life-logo.md) | PC Life's logo top left for the first and last seconds | No, followed: the "TIN GAME" tag and the date are on the right. The big logo of the trial's opening is gone, so that two are never shown at once. |

## Decision

- **New template `tin-game`**: `tools/video-tin-game` and `tin_game.py`, run through `huyen_thoai_3d.run_step(kind=tin_game)`.
  DOM only.
- **Every story has a source** with a name, a date and an `https://` link, shown on the screen and listed in the caption. News
  over ten days old is pointed out, not refused.
- **Every photo says what it is** (`photo_note`), because a stock picture beside a news story can be taken for the event.
- **No AI pictures**, for the same reason.
- **One graphic a story**, of four kinds, in place of the trial's drawings made for its four stories.
- **The app reads the date** from the one on the screen.
- **The writer's prompt** allows only facts and links the member pasted, and asks for "chưa được xác nhận" where that is so.
- **Photos by their library number.** The owner wants one bulletin a day, made by an assistant through MCP, which cannot use
  the page's picker. Data sent through MCP may name a photo as `media:<id>`; the app replaces it with the same sized copy the
  picker makes, for every template with photos. With `auto` such an episode goes on to Chờ duyệt, where a person watches it.
- **New environment variable `TINGAME_DIR`**, same role as `HANGRE_DIR`.

## Not done

- Finding the news by itself: a member (or the assistant) brings the stories and their links.
- QC rounds. A series card in the catalogue.
- Listening with one of the group's voices.
