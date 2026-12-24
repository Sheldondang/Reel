# 2026-12-24: "Deal tuần", a template of "Video mẫu" for the week's offers

The owner asked for a template for each series that still lacks one, one at a time, starting with Deal tuần (Friday). He saw a
demo of the look and asked for the template to be coded. Brief (Vietnamese): [docs/briefs/deal-tuan.md](../briefs/deal-tuan.md).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-14-series-catalog](2026-12-14-series-catalog.md), [2026-12-14-series-phase-2-3](2026-12-14-series-phase-2-3.md) | `deal_tuan` is a series with its own data, price age (24 h) and checks | No. The template keeps its rules (3–5 products, price age, `deal_not_expired`, caption); the series, its card and its videos are untouched. Hiding the card, as for `tier_list`, is left to the owner. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part**, as [Ráp PC](2026-12-23-rap-pc-template.md) and [Đại chiến VS](2026-12-23-dai-chien-vs-template.md): one look, drawn for this template. |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music | No, followed. |
| [2026-12-23-dai-chien-vs-template](2026-12-23-dai-chien-vs-template.md) | A template may opt into two QC rounds | Not opted into: the owner asked on 2026-12-24 to leave QC for later. |

## Decision

- **New template `deal-tuan`**: `tools/video-deal-tuan` and `deal_tuan.py`, run through
  `huyen_thoai_3d.run_step(kind=deal_tuan)`. DOM only, so it needs no graphics card (about 0.13 s a frame on 2 cores).
- **The price is read by the app, from the number on the screen.** Each product has two voice lines, the member's
  introduction (`iN`) and the price (`iN_price`), written by `price_words`. The two cannot differ, and the tag falls exactly
  as the second line starts. A price that is not a whole number of thousands is rounded and read as "khoảng …".
- **A price looked up before yesterday is an error**, so is an offer past its last day: neither can be saved or rendered.
  The series' 24 hours is kept as two calendar days because the data holds a date, not a time.
- **Cut-out photos straight on the background, little motion.** The first version hung each product on a swinging white
  card; the owner watched it on 2026-12-24 and asked for photos without a background and less movement.
- **A photo is required** and normalised by the api (`dai_chien_vs.normalized`, now with a canvas size).
- **New environment variable `DEALTUAN_DIR`**, same role as `DAICHIEN_DIR`.

## Not done

- Filling a product's name, price and link from the affiliate stock.
- QC rounds, and hiding the old series card.
- Listening with a real voice: the lengths were tried with synthetic lines.
