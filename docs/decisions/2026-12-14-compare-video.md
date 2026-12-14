# "So sánh 2 sản phẩm" video (2026-12-14)

From the owner's spec "Spec dạng video so sánh 2 sản phẩm" (draft 2). A third video form beside single reviews and
"Săn sale build PC": two products of one kind, one round per scene, a running score, a verdict by need, and a survey.

- **Data.** `videos.compare` (JSONB, null for every other video) holds the format (`value` cheap vs dear, `faction`
  teams), both products, the rounds (`criteria`, their order is the order of the scenes and of the score), the cons, the
  verdict and the survey; `content_type` is "So sánh". Scenes get `layout` (`vs_title`, `vs_split`, `vs_verdict`),
  `side`, `criterion_key`, `image_b_key` (the right half's photo) and `keywords_b` (migration 0167). The left half is
  the scene's own photo. A duplicate or TikTok copy copies all of it (they copy every column).
- **Render without a new FFmpeg graph.** The api draws each split scene's whole frame with Pillow
  (`reels_render.versus.split_frame`, the half that lost the round dimmed 35%) and hands it to the renderer as the
  scene's photo; the VS badge and the scoreboard are full-frame transparent pictures laid over the finished video as
  `overlay` photo layers (`layers.OVERLAY`), so they stay still while the photos zoom. The title keeps its three tiers
  and the scenes their two. A machine on older code refuses the `overlay` style instead of drawing without it.
- **Choices on the spec's open points** (all can be changed later): the dividing line is straight; the losing half is
  dimmed 35%; a scene's text is regenerated from the data only while it still equals what the old data generated, so a
  text a member typed is never overwritten (`set_compare`, "Đổi A ↔ B"); the scoreboard switch lives in `compare`
  (`scoreboard`, default true), not in `options`, so the video options and every old fingerprint stay as they were;
  `slides` mode only; the right half takes a photo, not a clip.
- **Left for later:** the numbers' flip animation and the `reveal_ting` sound on each round (the overlay fades in over
  0.3 s), hiding the duplicate score sub-line when the overlay is on, tool slots on the existing photo tools
  (`set_scene_media_b` is its own tool), a reusable saved comparison, and linking a `faction` video to a Build PC plan.
- **Preset.** `compare.PRESET` is the look of videos #886 and #1135 (Bungee, `neon_game`, three tiers / two tiers,
  slide, strong zoom, Adam at 1.05, hold 2 s, phrase captions) applied by `create_compare_video` unless
  `apply_preset` is false; the channel stays the group's Page's and the music the group's.
- **Checks** are warnings only (`compare_*` codes of the spec's section 9, shown in the "So sánh" tab and returned by
  `create_compare_video` / `set_compare`); a scene with no left photo is already blocked by the existing "Cảnh chưa có
  ảnh". `get_video` returns `compare` and the scenes' new fields; `list_videos` filters by `content_type`.

## Follow-up (2026-12-15)

- The comment under the reel writes a compare video's two links as `A: <link>` and `B: <link>`, A first
  (`affiliate.comment_text`), instead of "<product name>: <link>".
- A split scene's card has "Tải ảnh B" / "Đổi ảnh B" for the right half's photo (`SceneImageB`).

## Follow-up (2026-12-15, 2)

- The preset also takes the library's track named "Lofi Chill…" (first by id, not claimed on YouTube) at 15%, in place of
  the music the video started with; no such track keeps the group's. The channel is still the group's Page's
  (`brands.default_for`): the spec's `brand_id 9` is an id of the production database, so it is not hard-coded.
- `POST /api/compare-videos` makes a video from its data (what MCP's `create_compare_video` does; both call
  `compare_ops.make`), and `POST /api/scenes/{id}/image-b/from-url` takes the right half's photo from a link.
