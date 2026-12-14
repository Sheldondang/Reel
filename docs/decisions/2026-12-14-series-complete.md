# Series catalog: the remaining spec items

Date: 2026-12-14. Follows [series-catalog](2026-12-14-series-catalog.md) and [series-phase-2-3](2026-12-14-series-phase-2-3.md).

## Decisions

- **External kinds are derived, not stored.** `review`, `buildpc_sansale` and `so_sanh` already have their own
  flows. `series_kinds.code_of(video)` maps a video to one of them from its existing fields, and `listing()` shows
  them as `external: true, makeable: false`. No migration.
- **Caption template.** `render_caption` fills `{placeholders}` from `series_data`; lines whose placeholders are empty
  are dropped, so a half-filled episode never posts a broken line. `make()` uses it.
- **Week turns.** `series_for_date` rotates the active, unlocked series by ISO week and weekday schedule;
  `assign_plan_series` (MCP) stamps `series_code` on plan items from a start date.
- **Daily question harvest.** The worker calls `series_questions.run_due` once a day per series with
  `comment_harvest`; the last run is stored in `Series.overrides["harvested_at"]`.
- **Reply suggestion.** `suggest_series_reply` proposes "Tập này giải đáp câu của bạn nè: {link}" for the comment that
  became the episode; a person still posts it.
- **Series screen.** `/series` (menu "Series") lets members toggle a series, edit episode start, survey default,
  caption template, hashtags and weekdays, and promote harvested questions.
- **Deal suggestions.** `suggest_deal_items` ranks approved Shopee products by discount against `reference_price`,
  then commission.
- **TikTok caption** drops lines naming Facebook or the fanpage.
- **New check:** `guess_price_spoken` warns when a price is spoken in a guess-the-price episode.

## Not done (needs a person or another change)

- Tier board fly-in animation, product cut-out and the 0.3 s price-card slide-up: render-core change, needs a person
  to watch the render.

- `parts_compatible` / `upgrades_compatible` checks: need slot data from DB items, not names.
- Shared script-writing skill: lives outside the repo.
