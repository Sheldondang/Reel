# "Video mẫu" › "Huyền thoại phần cứng 3D" (2026-12-19)

The owner wants the "Huyền thoại phần cứng" series as a whole video drawn by code: a 3D graphics card (three.js, from the
owner's "Mẫu linh kiện 3D" drafts), the Vàng Đen theme of the Remotion templates, a grid that scrolls down, 7 fixed
scenes and its own sound effects. The AI writes only the episode's data; the drawing code is fixed. The owner approved a
sample MP4 (GTX 1060, 34.5 s) before this work.

- **An exception to "No second renderer" (2026-12-14-series-look.md), chosen by the owner.** The template is an HTML page
  with three.js rendered frame by frame in headless Chrome, not a Remotion composition. The owner compared both and chose
  HTML because the template already runs as it is; moving it to Remotion (React scenes, `@remotion/three`, a new bloom)
  is left for later, with this template as the reference to compare against. The rest of the series keep the Remotion
  path of 2026-12-14.
- **It joins "Video mẫu" as a second template**, beside "Mặt cắt 2D" (2026-12-17-template-video-mat-cat-2d.md), which was
  built for that: `template_video_jobs.template_key = "huyen-thoai-3d"`, the same steps (script → checks → stills →
  voice → final → Chờ duyệt), queue, logs, "Tự động" mode and MCP tools. No new table.
- **The render core is a tool folder spawned with Node**, like Mặt cắt 2D: `tools/video-huyen-thoai-3d/` (the page,
  `schema.json` for the data, `cues.json` for the sound cues, the fonts and sounds, `render.mjs` with playwright-core and
  HyperFrames' Chrome).
- **The script is the episode's data** (`schema.json`): product, launch, up to 5 specs anchored on the card, a comparison,
  a big number, "giờ còn ai dùng" rows, the poll, one voice line per scene and the sources. Checks block on the schema's
  limits; the render's own layout check (text outside the safe area, a glyph the font lacks) blocks the final render.
- **Voice sets the scenes' lengths.** One voice line per scene, read by the Studio's voice service; a scene lasts
  max(its base length, 0.25 s + the line + 0.35 s). Motion keeps its base timing, the extra time holds the last pose.
- **Sound** comes from `cues.json` (named effects at motion times, at most 3 low impacts), the music ducks under the
  voice, and the mix is normalised to −14 LUFS.
- **Colours** follow the 10 themes of `remotion/sansale/src/themes.ts`; the 3D materials exist for 6 of them first
  (the owner's drafts), the others fall back to Vàng Đen.
