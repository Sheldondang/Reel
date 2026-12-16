# 2026-12-16 — "Gắn nhãn AI" is chosen per post on Facebook and Instagram

Asked by the owner: a tick where a video is posted, to say whether it is labelled as AI content.

## Decision

- A tick **Gắn nhãn AI**, on by default, where a video is posted and where it joins a Page's queue. It is kept on the
  post (`publications.ai_label`, `page_queue_items.ai_label`), so a scheduled post and "Thử lại" keep the choice.
- Ticked, Facebook's finish call and Instagram's container carry `is_ai_generated=true`; unticked, the field is left out.
- Posts made with no tick on screen (auto-approve, approve-and-post) are labelled.
- TikTok and YouTube are unchanged: they always say AI (2026-11-13, 2026-11-17).
