# "Video mẫu" becomes the hub of ready-made frames (2026-12-19)

The owner wants one place to start every video that comes with a fixed frame, like a template gallery: pick a card on the
left, fill in the panel on the right, see the videos already made below.

- **Web only.** No table, migration, endpoint or change to a render flow. The page reads `GET /template-videos/templates`
  and `GET /series` side by side.
- **Cards are of two kinds** (`HubCard`): the templates drawn by code (Mặt cắt 2D, Huyền thoại 3D), whose form now sits in
  the panel (it was a modal), and two Build PC series, "Săn sale build PC" and "So sánh 2 sản phẩm", whose cards open the
  flow they already had (the Build PC screen, and the compare dialog of the Series page). Only series that are active
  are shown; when `/series` cannot be read the hub shows the templates.
- **The picked card is in the URL** (`?mau=<key>`), so a link and F5 keep it.
- **The "Video đã làm" table** filters by the picked template on the client. Series videos are normal videos and stay in
  the Video screen; the hub only points there.
- **No conflict with earlier decisions.** The renderer is unchanged, so
  [2026-12-19-template-video-huyen-thoai-3d.md](2026-12-19-template-video-huyen-thoai-3d.md) and
  [2026-12-14-series-look.md](2026-12-14-series-look.md) stand. The other Remotion series stay on the Series page, and the
  Remotion "Huyền thoại" series has no card because Huyền thoại 3D covers it.
