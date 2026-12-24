# 2026-12-24: "Hàng rẻ có dùng được không", a template of "Video mẫu" for judging one cheap product

The second of the series that lacked a template, after [Deal tuần](2026-12-24-deal-tuan-template.md). The owner asked for the
templates one at a time. Brief (Vietnamese): [docs/briefs/hang-re.md](../briefs/hang-re.md).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-14-series-catalog](2026-12-14-series-catalog.md) | `hang_re` is a series with its own data and the checks `has_fail_or_reason`, `skip_not_main` | No. The template keeps both rules and the field names of a check; `final` becomes an object (verdict, who for, who not for, its lines). The series, its card and its videos are untouched. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part**, as Deal tuần: one look, drawn for this template. |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music | No, followed. |

## Decision

- **New template `hang-re`**: `tools/video-hang-re` and `hang_re.py`, run through `huyen_thoai_3d.run_step(kind=hang_re)`.
  DOM only.
- **The app reads the price and every verdict** ("Đạt.", "Không đạt.", "Kết luận, đáng mua.") from the fields that are shown,
  as Deal tuần does with prices. A ✓ can never be heard as a fail, and each mark falls as its line starts.
- **Every point has a source**, a link or "tự thử". Saying the product was tried when no point has that source is an error.
- **The price follows Deal tuần's age rule** (looked up today or yesterday), because it is the reason to watch.
- **Look:** photos without a background and little motion, as the owner asked for Deal tuần on 2026-12-24. A yellow
  background, on which both black and white products stand out; photos stand on the bench and only cross-fade.
- **A point may have its own photo**, so that what is being checked is what is seen.
- **A fan turns on the photo itself** (`fan`, optional), the one lasting movement: the owner watched the first sample and
  missed it. The sample's lit photo joins the maker's two renders from the same angle (blades of the unlit one, colours of the
  lit one), because the lit render has no visible blades. A member marks the fan by clicking its hub and five or more points
  round the blades (`FanPicker.tsx` fits the ellipse); a changed photo loses its fan.
- `ProductPhotos.tsx` replaces `DealTuanPhotos.tsx` and serves both templates.
- **New environment variable `HANGRE_DIR`**, same role as `DEALTUAN_DIR`.

## Not done

- Filling the product from the affiliate stock; attaching the replacement's link by itself.
- QC rounds, and hiding the old series card.
- Listening with a real voice.
