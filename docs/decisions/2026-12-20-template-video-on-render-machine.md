# "Video mẫu" renders on a render machine (Huyền thoại 3D first)

Date: 2026-12-20

## Context

Render machines (Cài đặt › Máy render) took only `render` and `motion` jobs. Huyền thoại 3D draws every frame of a 3D
card in headless Chrome; on the VPS Chrome draws with SwiftShader (the CPU), so a final of ~40 s takes 6–9 minutes. A
member's computer has a graphics card.

## Decision

- With "render trên máy render" on, the **draft and the final** of a Huyền thoại 3D video are packed for a machine
  (`huyen_thoai_3d._hand_off`): the data (`data.json`, its own photos named `images/<name>`), the voice lines
  (`voice/<scene>.mp3`) and the tool folder (`tool/`: render.mjs, the page, cues, schema, package files, fonts, sounds,
  sample photos; never node_modules). The job stays `running` with `node_stage` like a render job, and its
  `template_video_renders` row stays open until the machine is done.
- The **voice and the stills stay on the VPS**: the voice calls ElevenLabs (keys stay on the server), and the stills
  are short.
- The machine installs the tool once per version (`tool_hash` of its files) in `%LOCALAPPDATA%\reels-templates\` with
  `npm ci`, and runs render.mjs with `--gpu` (Chrome on ANGLE/Direct3D 11, the GPU it used printed as a `GPU ...` line
  in the log). `REELS_NODE_GPU=0` draws on the CPU instead. The final's layout check runs on the machine before the
  render, with the same blocking rule as the VPS.
- A machine names the job kinds it renders when it claims (`{"kinds": [...]}`); a machine on older code names none and
  is given only `render` and `motion`, so it never takes a bundle it cannot render.
- Bundles may now hold subfolders; a machine unpacks only plain relative paths (no `..`, drive, backslash or hidden
  part).
- If the data changed while the machine rendered (`script_version`), the result is refused and the step fails, so an
  old video is never kept for new data.

## Not done

- Mặt cắt 2D still renders on the VPS (its tool is not packed yet).
- The page shows "Đang chờ máy render nhận" / "Máy render đang dựng" but not a percentage while a machine renders.
- A human has to watch a GPU-rendered sample against the SwiftShader one: colours or bloom may differ slightly.
