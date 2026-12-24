# 2026-12-24: "Review 3D", a template of "Video mẫu" that reviews one product with the maker's photos

The owner asked for the single-product review to be redone in the 3D style, with the maker's photos, honest about good and
bad points, ending on whether to buy. He turned down two demos: a blue one (dull) and a 4 min 22 s one of 17 scenes with a
drawn model ("too long, too detailed, one product needs many photos"). He approved the third: 69 s, seven scenes, 16 of
the maker's photos of the AULA F75 on a charcoal background. Brief (Vietnamese): [docs/briefs/review-3d.md](../briefs/review-3d.md).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-11-26-upload-mp4](2026-11-26-upload-mp4.md) | Chờ duyệt takes videos up to 90 s | No. The template refuses data estimated over 90 s and QC refuses a longer file. |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music | **Yes, for this template only**, as Đại chiến VS: it keeps the quiet bed of the approved demo (made by `synth_sfx.py`, no licence); a library track replaces it. |
| [2026-12-18-template-video-auto-mode](2026-12-18-template-video-auto-mode.md) | "Tự động" sends the final to Chờ duyệt without asking | **Yes, for this template only**, as Đại chiến VS: it stops at the final and waits for QC round 2. |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | HTML templates take `style_pack` from the shared library | **In part**, as Ráp PC: one approved look. |
| [2026-12-23-dai-chien-vs-template](2026-12-23-dai-chien-vs-template.md) | QC round 2 wants 30–60 s | No. A template may now pass its own length; Đại chiến VS keeps 30–60 s. |

## What was decided

- **New template `review-3d`**: `tools/video-review-3d` and `review_3d.py`, run through `huyen_thoai_3d.run_step`.
- **Nothing in it knows the kind of product.** A scene is a title, 1–4 photos, one optional panel and a line. No model is
  drawn: depth comes from stacking the product's own cut-out photo, which fits any outline. Two samples prove it: a
  keyboard (AULA F75) and a graphics card (ASUS Dual RX 9060 XT).
- **The maker's photos are the picture.** Fewer than 8 different photos is a warning, not an error, because some makers
  publish few.
- **It says it has not held the product.** The prompt forbids pretending; criticism names the site it comes from.
- **The voice decides when pictures change**: `|` and `/` in the line, matched to the pauses of the voice file.
- **The old "Review đơn" card stays** until the owner says otherwise; it takes product data from the shop, this one does not.
