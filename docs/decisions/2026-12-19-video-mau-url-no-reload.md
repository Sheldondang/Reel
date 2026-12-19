# "Video mẫu": picking a card or a build mode does not go to the server (2026-12-19)

Picking a card made two Next.js navigations (first `mau`, then `dung` added by the form on mount), each a server round trip
that re-rendered the page and restarted the card previews. Now:

- The address is changed with `window.history.replaceState`, once, with `mau` and (for a template) `dung` together; Next's
  `useSearchParams` follows. No `router.replace`, so no `_rsc` request and no new history entry (Back is not stepped through
  every card).
- The `dung` of a card is the one remembered for it (`tpl-build-mode:<slug>`), else `ai`.
- A link without `dung` (an old link) is only read: the form shows the default mode and the address is left alone.

This changes only how the address is written; the link format in
[2026-12-19-video-mau-build-mode.md](2026-12-19-video-mau-build-mode.md) stands.
