# Every series is a card of "Video mẫu"; the Series screen goes (2026-12-19)

The owner wants all series in "Video mẫu" and no separate "Series" menu item. This replaces the part of
[2026-12-14-series-complete.md](2026-12-14-series-complete.md) that put a Series screen at `/series`, and widens
[2026-12-19-video-mau-hub.md](2026-12-19-video-mau-hub.md), which kept the other series on that screen.

- **Still web only.** `GET /series` and `PATCH /series/{code}` are unchanged; no table, migration or render change.
- **Every series has a card**, the older kinds ("Có sẵn") first, then the own series that are on, then those that are
  off or not unlocked yet (dimmed, "Đang tắt", still clickable). The one exception stays: the Remotion "Huyền thoại"
  series has no card, as Huyền thoại 3D covers it; it can still be made and changed through MCP.
- **What the Series screen did moves into the panel**: the on/off switch, "Tạo video" (the series' own dialog),
  "Sửa cấu hình" and "Câu hỏi chờ". "Review đơn" points to the Video screen's "Tạo Review đơn". The weekly schedule is a
  card at the end of the page.
- **The filter** is "Tất cả / Dựng bằng code / Series". `/series` redirects to `/template-videos?loc=series`, which
  opens with the series filter on, so old links and bookmarks keep working.
- **The guide** of the old screen becomes the second guide of "Video mẫu" (`template-videos-series.md`).
