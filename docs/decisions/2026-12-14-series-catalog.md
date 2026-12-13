# Series catalog for the PC channel (phase 1)

Date: 2026-12-14. From the spec "Danh mục Series cho kênh PC" (draft 1).

**Decision.** A series is a configuration, not a video kind of its own. `api/src/reels_api/series.py` holds the definitions
(`CATALOG`, in git): scene frame, title marker, survey, caption and hashtags, products allowed, duration, a pydantic model for
the series' own data and its checks. The `series` table holds only what members change (on or off, first episode number,
overrides of survey, caption, hashtags, weekdays, marker). Phase 1 makes 8 series with the layouts that exist; later phases
(`hang_re`, `deal_tuan`, `setup_goc_may`, `doan_gia`, `tier_list`) are listed as locked.

A video of a series has `videos.series_code`, `series_data` (checked on write, wrong data makes nothing and names the field) and
`episode_no`. Four MCP tools: `list_series`, `get_series`, `create_video_from_series`, `set_series_data`. A new video gets the
`pc_neon` look through the ordinary video PATCH, the series' hashtags and survey line, the marker `GIẢI ĐÁP #01` as title line 1.

**Choices on the spec's open questions.**

- Definitions in code, state in a table (spec question 1): git for the frame, no deploy to turn a series off.
- The episode number is the highest posted or scheduled one of the series plus one, or `episode_start`: a deleted draft never
  uses a number (question 2). Two drafts made before either is posted share a number.
- One shared script-writing skill reads `get_series` (`writing_guide`) (question 8); the skill itself lives with the member.
- **Deviation from the spec:** `content_type` stays the free "Loại nội dung" text (the title motion and the lists read it), the
  series code goes in its own column `series_code`. Old videos are not remapped; nothing breaks.

**Not done in phase 1.** Caption text from `caption_template` (only hashtags and the survey line are set); the compatibility
checks `parts_compatible` and `upgrades_compatible`; the web screens (series picker, Series tab, manager, weekly calendar); comment
harvesting and the weekly plan; phases 2 and 3.
