# Visual layer, phase B: the 3D part library

Date: 2026-12-15. Follows [phase A](2026-12-15-visual-layer-phase-a.md).

## Decision

- A scene may have `visual.kind = "model3d"`: a generic PC part (14 models: graphics card, CPU, RAM, M.2 SSD,
  mainboard, PSU, case, cooler, AIO, fans, SATA drives, monitor, keyboard, thermal paste) drawn by three.js.
- The library is our own code, `api/src/reels_api/models3d/models3d.js` (three.js r152 UMD, `three@0.152.2`), built from
  primitives; the supplied source zip was not available, so the models are first-pass and meant to be improved
  (GLB export and anchor-named replacement are not done).
- No render-core change: a 3D scene is a **motion job** (HyperFrames). The markup (`parts3d.model3d_markup`) drives
  `M3D.render(t)` from the paused GSAP timeline, so every frame is a function of time. The studio background is the
  scene photo (`assets/photo.jpg`). `motion.composition` adds three.js and the library only when the markup carries
  `data-models3d`.
- Headless Chrome draws WebGL with SwiftShader (flags in `Dockerfile.worker`). It is slow, so a video warns above 3
  model scenes (`visual_model3d_many`).
- HUD callouts on a 3D scene use the model's named anchors, not x/y points. Checks: `visual_model_unknown` (blocking),
  `visual_model3d_many`, `visual_brand_on_generic`, `hud_missing_source`, `hud_too_many`.
- A test keeps `parts3d.MODELS` and the JavaScript ids and anchors in step.

## Not verified

A HyperFrames render of a 3D scene, the Docker build with three.js, render speed at 1080×1920 and a person watching a
sample MP4 are still open. The models were only checked in headless Chromium screenshots.

## Tier board with pictures

A `tier_board` item may carry `cutout_id`; its cut-out is shrunk to a 56 px palette PNG and inlined as a data URI in the
chip (the markup may not point outside). Only the id is stored on the scene, never the picture.
