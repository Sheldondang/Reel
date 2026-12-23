# 2026-12-23 — The page of a video that came complete only posts it

Asked by a member (Looper): series, build PC and review videos arrive with their words, music and look already in the
file, so "Chữ trên video" and "Thiết lập chữ" are in the way; the page should keep only posting, comments and products.

**Narrows** [2026-11-30-upload-text-music](2026-11-30-upload-text-music.md) and
[2026-12-02-video-effects-on-uploads](2026-12-02-video-effects-on-uploads.md): every other "MP4 tải lên" keeps its
editing column, the silent affiliate videos from Muse included.

## Decision

- An "MP4 tải lên" is **complete** when it was sent from "Video mẫu" (its `upload_key` starts with `matcat-`, which
  "Thay MP4" does not change) or is of a series kind (`series_kinds.code_of`: a catalog series, build PC, review, comparison).
- Its page leaves out "Chữ trên video", "Thiết lập chữ", "Nhạc nền", "Hiệu ứng" and "Xuất video". The player, "Thay MP4",
  "Đăng bài" and "Bình luận & Sản phẩm" are unchanged.
- **Nothing in use is hidden:** with a text, music or effect added, or an export still waiting, the column is shown.
- Worked out when the video is read: no new column, no migration, and videos sent before this are covered.
- Videos built from scenes in the Studio, "Review đơn" and "Săn sale build PC" included, are unchanged: their words are
  still edited scene by scene.

## Not done

- A video sent from "Video mẫu" still has no `series_code` or `episode_no`.
