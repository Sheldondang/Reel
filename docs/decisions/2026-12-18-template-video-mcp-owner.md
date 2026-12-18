# Template video MCP tools: only the maker changes or sends a video

Date: 2026-12-18

The MCP tools `template_video_update_script`, `_stills` (make), `_render`, `_generate_voice`, `_attach_voice`,
`_render_final` and `_publish` refuse with 403 `not_owner` unless the connection's member made the template video
(same rule as `ensure_owner` for normal videos). `template_video_get` stays open to every member. The page's
routes are unchanged. Raised in issue #7; the owner asked for the check.
