# 2026-12-24: "Đoán giá linh kiện", a template of "Video mẫu" for a price quiz

The third of the series that lacked a template, after [Hàng rẻ](2026-12-24-hang-re-template.md). Brief (Vietnamese):
[docs/briefs/doan-gia.md](../briefs/doan-gia.md).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-14-series-phase-2-3](2026-12-14-series-phase-2-3.md) | `doan_gia` is a series with its own data and the check `guess_cards_hidden` | No. The template keeps the rule and extends it to every text; only the mode `guess_price` is made. The series, its card and its videos are untouched. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part**, as Deal tuần and Hàng rẻ: one look, drawn for this template. |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music | No, followed. |

## Decision

- **New template `doan-gia`**: `tools/video-doan-gia` and `doan_gia.py`, run through `huyen_thoai_3d.run_step(kind=doan_gia)`.
  DOM only.
- **Nobody marks the answer.** It is the choice nearest the price, so the marked letter cannot be wrong; one choice has to be
  the rounded price (to a million from 5 million up, to a hundred thousand below).
- **A price given away early is an error**, in digits, in short forms ("17,39", "17tr39") or in the words the app would read.
  The caption the app writes and the cover show no price either.
- **The app reads the choices, the answer and the price** from the numbers shown, and is silent for the 2.7 s countdown.
- **Look:** photos without a background and little motion, as the owner asked for Deal tuần, with the turning fans he asked for
  in Hàng rẻ, up to three on a photo.
- **The price follows Deal tuần's age rule** (looked up today or yesterday).
- **New environment variable `DOANGIA_DIR`**, same role as `HANGRE_DIR`.

## Not done

- The mode `which_pricier` (which of two costs more).
- QC rounds, and hiding the old series card.
- Listening with a real voice.
