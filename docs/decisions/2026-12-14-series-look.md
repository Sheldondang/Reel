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
