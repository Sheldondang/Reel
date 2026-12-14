# Picture layer, phase A: themes and cut-out photos (2026-12-15)

From the owner's spec "Spec tổng hiệu ứng và thư viện 3D" (version 1, sections 2–4, 9–11). Phase A of its section 14 is only
partly made here: the data, the six themes, the cut-out of a product picture and the studio picture. The rest is listed below.

- **No render-core change.** Like the compare split, the studio picture is drawn with Pillow (`reels_render.studio`) when
  the render job builds the scene and handed to the renderer as the scene's photo; the photo's own slow zoom is the scene's
  motion (the spec's "trôi nhẹ + phóng chậm 3–5%"). So nothing here needs the render core's "a person watches the MP4" rule
  beyond a look at one sample (still open).
- **Data (migration 0169).** `videos.theme`, `scenes.visual` (`{kind: photo | cutout, theme, cutout: {asset_id, scale,
  offset, rotate, studio}}`), `affiliate_products.color_theme`, and the table `cutouts` (the source picture, the transparent
  PNG, status, warnings; one row per product + picture hash, so a picture is never cut twice). `asset_id` is `cutouts.id`.
- **Theme order:** the product's `color_theme` > the scene's `visual.theme` > the video's `theme` > the series' default
  (`visual_themes.SERIES_THEME`, spec section 9, in code, not a `series` column) > `den_tim`. Only the glow and the gradient
  studio use the theme; the font, the yellow accent and the logo never change.
- **Cut-out by a job.** `cutout_product_image` queues a `cutout` job; only the worker image installs rembg (`api[cutout]`,
  ISNet `isnet-general-use` baked into `U2NET_HOME`, alpha matting on), like LaMa. The result is trimmed with 4% around it.
  `get_cutout` reads the state. Checks that need no OCR: product covering under 15% or over 95% of the picture
  (`visual_cutout_suspect`) and several separate pieces (`visual_cutout_pieces`), both warnings.
- **Checks.** Blocking `visual_cutout_missing` (the cut does not exist, failed or is still queued); warnings
  `visual_cutout_suspect`, `visual_cutout_pieces`, `visual_theme_mismatch`. The render fingerprint includes `visual` and the
  theme, but not a product's later `color_theme` change (set the theme before rendering).
- **Choices on the spec's open points.** Model: `isnet-general-use` (to be confirmed on 20 Shopee pictures: the spec's
  acceptance test, 17 of 20 usable). The studio does not tint its background with the theme except in `theme_gradient`
  (question 1). A compare scene's split photo cannot take a `visual`.

## Follow-up: transitions and `price_slam`

- **Four transitions** (`digital_scan`, `data_stream`, `light_sweep_wipe`, `glitch_rgb`) are added to `effects.SCENE_TRANSITIONS`
  and the web preview, each an FFmpeg `xfade` mode (`wiperight`, `vuslice`, `smoothright`, `hlslice`): close to the spec's look,
  not its custom shaders (a scanning line with a grid, columns of glowing characters, an RGB split). The "by role" default
  rules (section 8) are not applied by themselves; a scene or the video picks them.
- **`price_slam`** (`set_scene_template`) is made as a "Cảnh động" (`visual_templates.py`): GSAP markup over the scene's studio
  picture, rendered by the existing HyperFrames motion job into the scene's clip (so the render core is again untouched), with
  `coin` on the slam and `pop` on the percentage added as scene sounds. The beats are the spec's (old price 1.0 s, strike
  1.5 s, slam 2.3 s with a decaying shake, count 2.3-3.4 s, `-X%` disc 3.1 s, glint every 1.6 s), scaled down on a scene
  shorter than 3.8 s; the clip is at most 10 s. Without `price_ref` there is no old price, strike, count or percentage.
  Setting the scene's `visual` again drops the template from `visual` but the clip stays until the scene gets a photo again.
  Needs the scene to have a done cut-out; a person must watch a sample MP4.

- **`hud_specs`** (same tool) is made the same way: a scan line reveals the studio picture, two rings turn behind the product,
  then every 0.6 s a callout's line grows from its `point` to its box (left and right in turn) and a numeric `value` counts up,
  with `pop` per box. A `point` is `[x, y]` as 0 to 1 of the product picture (the spec's "điểm 2D đặt tay"; the web tool to
  place points is not made, so a member or the assistant gives them), mapped onto the frame by `studio.point_on_frame` (a rotated
  product is not followed). Text is HTML-escaped. Warnings `hud_missing_source` (no `source`) and `hud_too_many` (over 4); over
  6 is refused. On the 3D model it will follow the model's anchors (phase B).

- **`preview_scene_frame`** is the existing "Xem khung hình của cảnh" (`scene_preview`): `videos.scene_still` now takes the
  `db` and draws a cut-out scene's studio picture, so the preview, the thumbnail and the text-box editor show what the render
  draws. A cut-out scene needs no photo of its own (the "has a picture" check accepts it). The preview shows the studio
  picture, not the template's animation (that is a clip made by the motion job; look at its clip).

**Not done (spec phases A-rest, B, C).** the "text or logo stuck on the product" OCR warning, choosing one of
several pieces, `visual_defaults` per series as a column, `visual` carried by `create_video_from_series`, the 3D library and its
motions, `vs_arena`, `checklist_stamp`, `tier_board`. These need Remotion/three.js work and a person's check of the rendered
sample. Still to verify: the worker image build with rembg, a real cut on Shopee pictures, and one sample MP4 watched by a person.
