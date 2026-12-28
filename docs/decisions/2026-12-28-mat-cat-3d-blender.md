# 2026-12-28: a Mặt cắt 3D subject drawn by Blender

The owner had the termite film rendered in Blender (wood, tiles and soil with real materials and shadows), approved that look, and
asked for it in the tool, for Mặt cắt 3D only.

## Decision

- **A second subject, not a switch.** `tap/moi-blender` is offered in "Tập" as "… (Blender)"; `tap/moi` is unchanged. A subject is
  drawn by Blender when its folder has a `phim.blend`. Nothing changes in the web app.
- **The scene still decides everything that moves.** `lib/chuyen-dong.js` runs `scene.js` in Chrome and writes each object's place,
  the camera and the lights per frame; `lib/phim.py` poses `phim.blend` with them. A new voice therefore needs no work in Blender.
- **`tap/moi-blender/scene.js` and `sound.py` are the subject's first version** (14383d75), which the approved film was made from:
  `phim.blend` has exactly its objects. The corrections of 81640f17 are not in it. `blender.json` maps the objects, and
  the build stops when their number no longer fits.
- **Render machines only.** The VPS has no Blender: with the switch off, the draft and final stop and say so. A machine without
  Blender stops with its own name and what to install. `render-node.ps1` does not install Blender.
  It has to be the blender.org build: the owner's Microsoft Store build refused to be started by the tool (EPERM).
- **24 fps, 32 samples** as approved; a draft is half size with 8 samples. Finished frames are kept in the machine's temp folder,
  so a stopped render of the same video goes on where it was. The time limit is 3 hours instead of 1.
- **Captions sit at y 1480** like every template, higher than in the approved film.

## Not done

- A machine does not say whether it has Blender before it takes a job: with several machines, install Blender on each.
- Stills from Blender for QC round 1: they are Chrome's, right for the layout and labels, not for the materials.
- Carrying the corrections of 81640f17 into `phim.blend`.
