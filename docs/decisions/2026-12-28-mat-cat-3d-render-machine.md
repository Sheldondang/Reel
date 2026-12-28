# 2026-12-28: Mặt cắt 3D drafts and finals on a render machine

The owner renders on their own computer. [The template's decision](2026-12-27-mat-cat-3d-template.md) left the render machine out,
because a machine's Python had no scipy or soundfile; this closes that point and follows
[2026-12-20-template-video-on-render-machine](2026-12-20-template-video-on-render-machine.md).

## Decision

- With "render trên máy render" on, the **draft and the final** are packed for a machine: `times.json`, the voice file and the tool
  folder with the one subject. The voice, its matching to the sentences and the stills stay on the VPS.
- `render-node.ps1` installs the api's `matcat3d` extra (numpy, scipy, soundfile). The manifest names the modules, and a machine
  without them refuses the job saying which are missing.
- **The machine calls this tool as it calls the others** (`render.mjs <data> --out ... --gpu`); the tool's `render.mjs` turns that into
  `build.mjs`'s own arguments. `build.mjs` is not changed.
- **A machine on older code** still claims the job (it asks for the same job kind) and does not pass `--python`. `render.mjs` then
  stops at once and writes in the step's log to update the machine, rather than leave the job waiting with no reason shown.
- The final is measured by the api when the MP4 arrives, so QC round 2 is the same wherever the video was rendered.
- **Python always writes UTF-8** (`lib/*.py` set it themselves, `build.mjs` and `mat_cat._env` pass `PYTHONUTF8` and
  `PYTHONIOENCODING`): on Windows a piped Python writes cp1252 and stopped at the first Vietnamese print. The tool travels in the
  bundle, so a machine gets this fix without an update.

## Not done

- A percentage on the page while a machine renders, as for the other templates.
