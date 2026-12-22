# 2026-12-22: "Tier list" becomes a template of "Video mẫu" and replaces the old `tier_list` series

The owner's brief ([docs/briefs/tier-list.md](../briefs/tier-list.md), approved 2026-12-20) asks for a template that ranks
5–7 products (5–6 by default) of one kind into an S/A/B/C/D board in 50–65 s (about 80 s at most with 7). It is made like Huyền thoại 3D: an HTML page in headless
Chrome driven by `render.mjs`, drawn with the shared style library, no slides and no Remotion.

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-14-series-catalog](2026-12-14-series-catalog.md), [-phase-2-3](2026-12-14-series-phase-2-3.md) | `tier_list` is a series (phase 3) whose scenes are still pictures of the board made with the Studio's own parts; tools `set_tier_item` | **Yes, in part.** The brief says the new template replaces it. Resolved below. |
| [2026-12-19-video-mau-all-series](2026-12-19-video-mau-all-series.md) | Every series has a card in "Video mẫu"; the one exception is the Remotion "Huyền thoại" series | **Yes.** `tier_list` becomes the second exception. |
| [2026-12-19-template-video-huyen-thoai-3d](2026-12-19-template-video-huyen-thoai-3d.md), [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates read their data from a `schema.json`, take `style_pack` from the library | No; this template follows them. |

The owner chose on 2026-12-22 (asked in the session): **hide the card, keep the data**, exactly as Huyền thoại was handled.

## Decision

- **New template `tier-list`** (`tools/video-tier-list`, `api/src/reels_api/tier_list.py`), listed in `template_kinds.KINDS`.
  Its data is one episode (`schema.json`): rubric of 5 weighted criteria, five S–D rows, 5–7 items each with five graded
  criteria, the board's two picks, a poll, the sources and one voice line per scene (opening, one per item, the board, the end).
- **The old `tier_list` series has no card any more.** The series stays in `series.py` (`CATALOG`, `WEEK`), its videos,
  the `series` table and the MCP tools (`create_video_from_series`, `set_tier_item`) keep working, so no stored video
  breaks. Deleting it is a separate decision after the new template has been used for a while.
- **Rank is computed, never typed.** A criterion is `good` (full weight), `ok` (half) or `bad` (0); the score is the weighted
  sum. Rows: S ≥ 75, A 60–74, B 50–59, C 35–49, D < 35. A tier that disagrees with the score is an error shown to the
  member; the code never corrects it for them.
- **Checks that make the video worth watching:** the last item is S, at least one item is C or D, at most three items in a
  row, every C or D item has a `bad` criterion, every item has a source and `sources` is not empty.
- **A new scene kind, `tier_board`**, in the style library (opening board, an item dropped into its row, the whole board).
  Two styles draw it for this template: `tier` (classic board; the item shown large below, stamped, then flying into its
  row) and `judge` (the judge scores five criteria, the score counts up, stamped, flies into the board). `style_pack`
  `auto` picks `judge` when two or more items are C or D, else `tier`.
- **Gacha and Phòng xử án are not made here** (the demo has them); a later PR.
- **Photos** follow Huyền thoại's rules (cut-out PNG from Kho tư liệu); an item without one gets a drawn card with its name.
- **Logo and years** use what #43 and #41 added (the series' brand logo, none when it has none; `K.isYear`).
- **New environment variable `TIERLIST_DIR`** (the tool folder), same role as `HT3D_DIR`.

## Not done

- Gacha and Phòng xử án styles.
- A person watching the sample MP4s (required before merging).
