# Series and compare videos get the moving look (2026-12-14)

The owner wants every series and PC video to look as designed and as animated as the Review and Build PC videos:
a fixed structure, only the backdrop, the products and the script change.

- **No second renderer.** The effect templates of the picture layer (`visual_templates.py`, motion job) are the moving look.
  `series_look.apply` (MCP `apply_series_look`) lays them: compare rounds get `vs_arena`, a tier list's scenes get
  `tier_board` with the board as it stands at that scene, then the default transitions by role. Scenes that already have a
  template are left alone. Templates that need a cut-out product are not laid by it (the cut is its own job).
- **`tier_board` redone**: an animated neon backdrop (`stage_html`: gradient, drifting grid, glow orbs, rising sparks,
  sweeping light band), bigger rows and chips, a title that fits, rows sliding in and chips flying in with a bounce and a flash.
- **Price scenes**: `price_slam` and `checklist_stamp` no longer need a cut-out; without one they sit on the scene's own photo, dimmed, or a neon gradient (`visual.backdrop`). `apply_series_look` turns a scene with a price card into `price_slam` and removes its still card.
  fallback when a template is not laid. A person must watch a sample MP4.

## Parts table and Q&A

- Two more templates, `parts_table` (rows slide in with their prices, the total counts up, a budget bar fills) and `qa_reveal`
  (a question card, then numbered answers dropping in, the last in gold). Both use the neon stage and need no picture.
- `apply_series_look` lays `qa_reveal` on the first content scene of a "Giải đáp" episode (question, verdicts or parts,
  suggestion last) and `parts_table` on the last content scene of `cau_hinh_ngan_sach`, `pc_theo_nghe`, `nang_cap_may_cu`
  and `giai_dap` (from `series_data`). The other series have no template yet.

## The rest of the series

- Four more templates: `steps_flow` (numbered steps along a growing line, amber and red risk tags), `legend` (the launch year
  counts up, the launch price slams, reasons slide in, a verdict stamp lands), `spec_versus` (minimum and recommended specs in
  two columns, row by row) and `price_guess` (a shaking "???", a 3-2-1 countdown, the price slams with a flash).
- `apply_series_look` lays them from `series_data`: `sua_loi_pc` and `meo_30s` get `steps_flow`, `huyen_thoai` `legend`,
  `cau_hinh_game_moi` `spec_versus`, `doan_gia` (guess mode) one `price_guess` per scene, `hang_re` `checklist_stamp` from its
  checks, `deal_tuan` and `setup_goc_may` `parts_table`. The single-template ones go on the first content scene (the hook is
  left alone), the closing ones on the last.

## One template at a time

A video runs one job at a time, so `apply_series_look` marks the video (`options.look`), lays the transitions and queues the
first template; each finished motion job queues the next (`series_look.after_motion`, called from `jobs.run_job` like the
Build PC scene chain). A scene that cannot take its template is reported in `skipped` and the chain goes on without it.
Checked end to end with three sample videos (tier list, budget build, compare) through the voice and render jobs.

## Title scene and a guard

- `series_title`: the title scene of a series (or compare) video gets the neon stage, a spinning ring and a "TẬP n" chip with
  the series name; the title text stays the core's own and sits on top. It is laid first by `apply_series_look`.
- Several templates added earlier were refused by `set_scene_template` because `TEMPLATES` and the tool's choices had not
  been extended; a test now checks `PARAMS`, `TEMPLATES` and the tool agree.

The title scene's ring shows a round crop of the video's first picture (the title scene's own, else the first scene that has one);
with no picture yet the ring stays empty (`visual.title_picture`).

## Fixes found on a real compare video, and the create forms

- A compare round's generated text is now `LABEL` over `A 1TR B 1,5TR` (value and unit as one word, no dot between), and the
  verdict's lines are cut to fit, so the generated text no longer breaks the two-tier layout's 16 characters / four words.
- `compare_latin_in_voice` only flags words a voice would misread (not Vietnamese syllables), so plain Vietnamese stops
  being flagged on every scene (`compare.latin_words`).
- The "Tạo video" forms: `GET /api/series/{code}`, `POST /api/series/{code}/videos` (data + a "Tự viết" script) and
  `POST /api/compare-videos/simple` (two products and the rounds; scenes written from the data).

## Remotion for the series scenes (2026-12-14)

The owner wants every series to look like "Săn sale build PC" and "Review đơn" (Remotion, same themes, fonts and effects). The
HyperFrames templates stay as the fallback, but when Remotion is installed (`remotion/node_modules`) the `vs_arena` and
`series_title` templates are rendered by the `SeriesClip` composition (`remotion/sansale/src/SeriesClip.tsx`) through the same
motion job: `scene.motion["remotion"]` carries the props and stored copies of the pictures (`series_clip.py`). The chain, the
voice, the transitions and the render are unchanged. Other templates move to `SeriesClip` one series at a time, after the
owner has watched a sample of the previous one. Render-node hand-off does not take these scenes.

The templates that draw their own background (tier_board, parts_table, qa_reveal, steps_flow, legend, spec_versus,
price_guess) are in `remotion/sansale/src/SeriesScenes.tsx`, rendered by the same `SeriesClip` composition. Still on
HyperFrames: `price_slam`, `checklist_stamp`, `hud_specs`, `hologram_in`, which sit on a cut-out or studio picture.

"So sánh" also gets Remotion scenes for the two product introductions and the survey (`product_intro`, `survey_poll`; Remotion
only, no HyperFrames fallback). The video page has one "Dựng video series" button (fetch Google photos through the Chrome
extension when present, then `POST /api/series/videos/{id}/look`); AI pictures cost money and stay a separate button.

`price_slam` and `checklist_stamp` on a scene without a cut-out are Remotion too (the scene's photo, dimmed, as the backdrop);
with a cut-out, and `hud_specs` and `hologram_in`, they stay on HyperFrames (the studio picture is drawn by the api).

Every content scene of a series video that has no template of its own gets `scene_card` (a framed picture with a scan line and a
counter; plain-layout scenes with a picture only), so no series scene is left as a bare slide. "So sánh" also has a
`verdict_board` (the rounds' score, a crown on the leader) for the verdict scene.

A series video (or any compare video) opens on its own board (`web/src/components/video/SeriesBoard.tsx`) instead of the
slide editor's list: four steps, one build button, the scenes as tiles by role, the full scene card one click away; "Xem dạng
slide cũ" returns to the list. The right-hand panels (voice, music, publish) are the page's own.
