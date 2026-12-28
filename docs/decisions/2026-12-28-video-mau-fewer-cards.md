# 2026-12-28: "Video mẫu" shows a video kind once: a series with a template loses its card

The owner asked for it: Deal tuần, Mẹo 30 giây, Hàng rẻ, Cấu hình cho game mới and Review đơn were in both tabs.

- **Changes** [2026-12-19-video-mau-all-series](2026-12-19-video-mau-all-series.md) ("every series has a card"): the
  exceptions (Huyền thoại, Tier list, So sánh) become the rule. Series without a template of their own keep a card, and so
  does "Giải đáp thắc mắc Build PC", which the owner chose to keep beside its two templates.
- **Only the card is hidden.** The `series` rows, episode numbers, videos, `WEEK`, "Tạo Review đơn" and the MCP tools are
  unchanged.
- **The settings move to the template's panel**, in "Series và lịch tuần" under the form: switch, "Sửa cấu hình", "Câu
  hỏi chờ" (Deal tuần only). Tier list and Huyền thoại, hidden earlier, get theirs back the same way. The switch is about
  the schedule and the assistants; it does not lock the template.
- **The old "Tạo video" dialog of a hidden series goes from the web** (the owner's choice): the template makes the
  episode. MCP can still make a video of the series.
- **Old links** (`?mau=<series code>`) and the names in the weekly schedule open the template that took the place.
- **The Mẫu tab has two headings**, "Kể chuyện" (Mặt cắt 2D and 3D, first) and "PC và game". The group comes from the api
  (`template_kinds.STORY_KEYS`); a new template is "PC và game" unless listed there.
