# 2026-12-25: a 3D look for the "Săn sale Build PC" episodes

The owner found the Remotion look of the series unattractive ("bản cũ đang dùng trông không hấp dẫn lắm") and asked for the
motion of the single-product reviews, still inside the series: linked episodes, fans that really turn, and a closing episode
that builds the whole PC in 3D. He approved the look from two demos on 2026-12-24 (episode 6, the graphics card; and the
closing build).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md) | Build PC keeps its data, page and job; only the engine changes (`sansale.engine`); no second Build PC as a "Video mẫu" card | No, followed: this is its PR 4 for one look. **In part** on two points: `engine` is kept in the episode, so the fingerprint and the page's save cover it; and the look is one approved 3D look, not a `style_pack` of the shared library, as Ráp PC and Review 3D. |
| [2026-12-08-buildpc-one-look-and-state](2026-12-08-buildpc-one-look-and-state.md) | A whole PC keeps one look | No. The next episode takes the 3D look from the one before. |
| [2026-12-10-sansale-cover-still](2026-12-10-sansale-cover-still.md) | Each render makes a designed cover | **Yes, for this look only:** the thumbnail is a frame of the hook, which already is the designed frame. |
| [2026-12-05-sansale-template](2026-12-05-sansale-template.md) | 18 colour sets | The 3D look has its own colours; `theme` and `variants` stay stored for the other look. |

## What was decided

- **`episode.engine = "3d"`** draws the stored episode with `tools/video-review-3d/build-pc` (three.js in headless Chrome).
  Absent means Remotion, which stays the default, so no stored video changes. The folder sits inside Review 3D's tool to share its
  Node packages, fonts and sounds.
- **The product is one solid thing for the whole video.** It never cuts: it turns to a new side in every scene and flies into
  its place on the board of eight at the end. With `episode.model` it is a real 3D block of the Ráp PC parts library (graphics
  cards for now); otherwise it is the product's picture with thickness.
- **Fans turn.** On a model by itself; on a picture where a member marked them (`episode.fans`, the same `FanPicker` as Hàng
  rẻ, up to 3). They go when the picture is changed.
- **Episodes are linked by data they already have:** a strip of the eight parts in the hook, the total of the parts hunted so far,
  the next part's place lit at the end.
- **Same scenes, lengths and voice files as Remotion** (a test compares them), so the two looks can be compared on one video.
- **PC Life's corner logo** ([2026-12-24-pc-life-logo](2026-12-24-pc-life-logo.md)) is laid by the tool when the PC channel's logo is on.
- **Sound** is finished by the tool at the levels of `postfx.sh`; without a chosen track it plays Review 3D's quiet bed.
- **No text goes lower than y 1530**, the captions' floor of [2026-11-28-safe-layout](2026-11-28-safe-layout.md); the tool's layout
  check stops on one that does.
- **Time:** without a graphics card a frame takes about half a second, so a 3D render may run 40 minutes (45 for the job).

## Not done

- The closing episode (the eight parts put together in 3D): it needs Ráp PC to take the series' labels, and a 3D part for each
  product of the configuration. Its own PR.
- 3D models for the products of Cấu hình 3, and for kinds other than graphics cards.
- Rendering on a member's GPU machine: `sansale_render` jobs do not go there.
- Making 3D the default.
