# 2026-12-25 — "Đăng lên N nền tảng" is carried on by the worker

Reported by the owner: with Facebook and TikTok both picked, posting stopped once Facebook was done.

## Why it stopped

The platforms still to go lived in the open page. Closing the pop-up, leaving the page or hiding the tab while Facebook was
being sent left TikTok unsent, and nothing said so.

## Decision

- **`POST /api/videos/{id}/post-round`** takes the platforms (each with the body of its own endpoint), sends the first and
  keeps the others in its job's `params.post_round`. No migration. This reverses one point of
  [2026-12-08](2026-12-08-multi-platform-drawer.md), which left a single `POST` with a list of platforms out of scope.
- **The worker sends the next one** when that job has ended (`routes_post_rounds.send_due`: after each job, and every
  minute). A platform refused, failed or cancelled does not hold back the others.
- **Never twice:** a platform leaves the list before it is sent. Cut off right then, it reads "Chưa rõ đã gửi hay chưa".
- **`post_round` on the video** (platforms still to go, how the others ended) is what the page shows.
- **Unchanged:** the rules of each platform; TikTok is still a draft in the member's inbox and YouTube a private upload, both
  sent at once even with "Hẹn giờ".
