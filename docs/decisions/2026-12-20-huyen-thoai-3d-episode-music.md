# Huyền thoại 3D: background music per episode from Thư viện nhạc

Date: 2026-12-20

## Context

Every Huyền thoại 3D video played the template's own synthetic beat (`cues.json` `music.file`). The team wants to pick
a track from Thư viện nhạc per episode, keep the voice on top, and not wait for a 3D render to hear another track.

## Decision

- The choice lives on the video, not in the episode's data: `template_video_jobs.music_key` / `music_name` (migration
  0175). Changing the music then never bumps `script_version`, so the stills, draft and final stay valid.
- Like "Chọn từ thư viện" on a normal video, the track is **copied** into the video's storage; editing or deleting the
  library track never changes it. A track flagged "Đã bị claim trên YouTube" is refused (`music_claims.ensure_usable`).
  No track: the template's own music.
- render.mjs takes `--music <file>` and brings the track to `cues.music.library_lufs` (−19, the measured loudness of
  `beat.wav`) before the usual gain, so any track sits under the voice like the default; the sidechain ducking and the
  two-pass −14 LUFS stay as they were.
- Changing the music once a draft or a final exists queues a `music` step (`music_running`): render.mjs `--audio-only`
  per file (the final with its voice lines), then FFmpeg copies the old video stream and muxes the new sound into a new
  storage key. Frames are never drawn again (checked: the video stream's MD5 is the same before and after). The new key
  gives a new URL, so the browser never plays the cached sound.
- The step runs on the VPS (it loads the page for the timeline only). A draft or final on a render machine gets the
  track as `music.<ext>` beside `data.json`, passed in the manifest's `args`; render.mjs resolves it from the data's
  folder, so a machine needs no new code.
- Refused while a step runs, and once the video is sent to Chờ duyệt (that copy would keep the old sound: change it on
  the Video screen there, or change the data and render again).

## Not done

- No start offset in the track (it starts at 0 and loops); no per-episode music volume.
- Mặt cắt 2D has no music (its sound is voice and effects only).
- MCP's template_video tools do not choose music yet.
