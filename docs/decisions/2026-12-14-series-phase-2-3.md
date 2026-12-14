# Series catalog, phases 2 and 3

Date: 2026-12-14. Continues [phase 1](2026-12-14-series-catalog.md).

**Decision.** `series.CURRENT_PHASE` is 3: the five later series are makeable: `hang_re`, `deal_tuan`, `setup_goc_may`, `doan_gia`
(phase 2) and `tier_list` (phase 3), with their data models and checks.

- **Several products:** already there (`set_video_products` takes up to 20, the pinned comment lists the links); the series
  product-count check now counts the video's real products.
- **Price card, verdict stamp and tier board are made with the studio's own parts, not the render core:** a picture drawn with
  Pillow and kept as the scene's "Thẻ" (`routes_layers.store_card`), plus sticker (`check`, `cross`, `sale`, `hot`) and text layers
  and sound effects (`coin`, `ding`, `success`, `wrong`). `scenes.series_card` remembers each scene's data and the layers and sounds
  this code added, so setting a scene again replaces only its own. The hidden price ("???" then the price) is two text layers
  timed to `reveal_after_sec`. Tools: `set_scene_product`, `set_scene_verdict`, `set_tier_item`. The spec's `product_ref` is the
  scene's `series_card.product_ref`.
- **Tier board** is a still picture per scene showing the items so far (the newest with a gold border), not an animated fly-in; items
  are name chips, not cut-out photos. A fly-in would need a new render-core layer a person must watch against `ux-guidelines.md`.
- **Comments to ideas:** `series_questions` ("Câu hỏi chờ"): `harvest_series_questions` reads the last 14 days of comments under the
  series' posted videos (own Page's comments and hidden ones skipped), keeps those that ask (a "?", "cho hỏi", "làm tập về", or a
  model name), and groups them by the models named, else the first words, counting distinct authors. `promote_series_question` makes
  a plan idea carrying `series_code` and `source_comment_id`. It runs on request, not as a daily job, and never answers a comment.
- **Week:** `series.WEEK` is the default schedule (also in `list_series` as `week`); plan ideas take a `series_code`. A day whose series
  is off takes the next series of that day; no automatic day assignment when the plan is generated yet.

**Not done.** The web screens; the suggested reply to the source comment when the episode is posted; a daily harvest job; a fly-in
animation and cut-out photos for the tier board; the "reads the price before the reveal" check of `doan_gia`; picking `deal_tuan`'s
products from the stock; a person's check of a sample MP4 with a price card, a stamp and a board (needed before relying on them).
