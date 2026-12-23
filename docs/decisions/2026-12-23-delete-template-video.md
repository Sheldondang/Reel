# Template videos are deleted from the page, by their maker only

Date: 2026-12-23

The owner asked to delete finished videos and drafts they do not like in "Video mẫu". The api already had
`DELETE /api/template-videos/{id}`, but no screen used it and any member could call it.

- **Where:** a red bin on each row of "Video đã làm" and "Xóa video" on the video's page, both confirmed.
- **Who:** only the maker, as for normal videos (403 `not_owner`); teammates see no button. This narrows
  [2026-12-18-template-video-mcp-owner.md](2026-12-18-template-video-mcp-owner.md) for this one route; the page's other
  routes stay open to every member.
- **When:** not while a step runs or waits in the queue (409 `template_video_busy`), whatever the status says.
- **What stays:** a video already sent to Chờ duyệt has its own MP4 and is not touched.
- No MCP tool deletes a template video.
