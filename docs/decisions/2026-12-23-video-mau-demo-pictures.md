# Every card of "Video mẫu" shows a demo picture (2026-12-23)

The owner wants to see what each template and series makes before picking it; Tier list, Ráp PC and all the series were dark
or plain colour boxes.

- **Templates** keep `media/poster.jpg` and `media/sample.mp4` in their tool folder. A test fails when a template has none.
  The card shows the poster and fetches the video only while the pointer is on it, so opening the page loads no video.
- **Series** have one still each, `web/public/previews/series/<code>.webp`, drawn by `remotion/sansale/previews/make.mjs`
  from `posters.json` with the scenes real videos use and the Ráp PC cut-outs. They are illustrations: prices on them are
  the saved product prices of December 2026 and do not follow the shop. The previews have their own Remotion entry, so the
  render worker's code is unchanged.
- **A new series** without a still falls back to the colour box with its name; the browser test on the cards then fails, as
  a reminder to draw one.
- This replaces the colour boxes of [2026-12-19-video-mau-hub.md](2026-12-19-video-mau-hub.md); nothing else there changes.
