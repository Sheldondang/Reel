# Huyền thoại phần cứng 3D: real product photos (2026-12-20)

The owner wants the real product in the video, not only the drawn 3D card. They sent a draft page (`heroHTML`) and two
cut-out photos of an MSI GTX 1060 (the box with the card, and the card's front).

- **Two optional fields of the episode's data.** `hero_image` shows in the opening (it flies in, a light sweeps across,
  then it grows and fades so the 3D card takes over from 3.3 s) and small again in the poll; `spec_image` (`src`,
  `anchors`) replaces the 3D card in the specs scene and the spec lines point at its anchors, in percent of the photo. An
  anchor left out falls back to its place on the 2-fan card. Without the fields the episode is drawn as before.
- **The opening style still applies.** With a photo, the opening styles (scan, holo, sweep, bounce, shatter) act on the
  photo instead of the 3D card, which is hidden until the photo fades. The glow behind a photo takes the colour set's
  primary colour.
- **Only cut-outs.** A photo must be a PNG with an alpha channel and clear pixels; the api (picking from Kho tư liệu),
  render.mjs (the file) and the page (the pixels) each refuse one that is not, in Vietnamese.
- **A photo is copied for the video** (`storage:template-videos/<id>/image-<media>.png`), like every other use of Kho tư
  liệu, so deleting the library's item never changes a video. Sample photos of the tool sit beside the sample episode (`data/<name>.png`), which the api and worker images already copy.
- **The AI never fills them.** The sample's photos are taken out of the example the AI is given, so another product never
  gets the GTX 1060's box.
- The power spec's label of the sample says "bản gốc 1 dây 6 pin" (the reference card; the pictured MSI card has another
  connector), so a spec label may now be 32 characters (it wraps to two lines in its box).
