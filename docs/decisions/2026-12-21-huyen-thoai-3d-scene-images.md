# 2026-12-21: Huyền thoại 3D, a real photo in place of the 3D card in the other scenes

The team asked for real product photos in the scenes that still showed the 3D card (Ra mắt, So sánh, Số liệu lớn, Giờ còn
ai dùng), as the specs scene already can ([product photos](2026-12-20-huyen-thoai-3d-product-photos.md)).

## Decision

- **One optional field, `scene_images`**, with an optional photo per scene: `launch`, `compare`, `big_stat`, `today`.
  A scene with a photo hides the 3D card and shows the photo in its place; a scene without one keeps the card. The opening
  and the poll keep `hero_image`, the specs scene `spec_image`.
- **Same photos as the others.** A cut-out PNG picked from Kho tư liệu and copied for the video (`storage:`), or a sample
  of the tool (`data/<name>.png`); the same checks (`png_problem`, render.mjs's `LỖI ẢNH`), the same copy into the step's
  folder or a render machine's bundle (`IMAGE_FIELDS`). The AI never fills it.
- **Where it goes.** Classic look: the card's own box at that frame (`cardBox`), same centre and width, 0.7 of the width
  high, the photo contained in it, floating and fading in like the front photo; in Số liệu lớn it is as faint as the card
  there (0.35). A style pack: the box its `card()` gives, exactly as `hero_image` in the opening. A style that hides the
  card in a scene (BIOS in Số liệu lớn) hides the photo too.
- **Form:** "Ảnh thay card 3D ở từng cảnh" under the front photo, one row per scene with its Vietnamese name.
- **Eight styles.** With the eight styles of the library (#40), photos go where each style's `card()` puts the card; a test
  (`test_video_styles.py`) checks that only BIOS leaves a scene (Số liệu lớn) without it, as the guide says.

## Not done

- A person has to watch a render with real photos of an episode (only the sample's two photos were tried, in the
  classic look and the four styles).
