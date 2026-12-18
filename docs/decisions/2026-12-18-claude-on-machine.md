# 2026-12-18: "Claude trên máy": the team's AI writing by a member's own Claude Code

The team asked for "AI viết kịch bản" on the web to be written by the Claude on a member's computer (their Claude plan)
instead of an API key, the way the LumReels project runs `claude -p` locally. Reels Studio's server runs on Coolify and
cannot reach a member's computer, so the computer comes to the server, as a render machine already does.

## Decision

- **A provider like the others.** "Claude trên máy (Claude Code)" is one more choice on Cài đặt › AI và nguồn tư liệu
  (`llm.LOCAL`, preset `claude_local`): no key, no base URL, a model of Claude Code's own (`sonnet` by default, `opus`,
  `haiku`). With it chosen, **every** AI writing call of the app (scripts, clones, Mặt cắt 2D, Build PC narration...)
  goes to a machine; nothing else in the pipeline changes. MCP (Claude or Muse writing and saving through the Studio's
  tools) is unchanged and still the way to write without any machine running.
- **The render machine program does it.** `python -m reels_api node --claude` adds a second loop that asks
  `/api/node/write/claim` every 3 seconds with the machine's existing token; `--no-render` keeps only that loop.
  `llm.complete` puts the prompt in `llm_requests` and waits (polling every 2 s, up to 10 minutes, under the worker's
  15-minute job limit); the row is deleted with the outcome, so prompts are not kept. Asking for work marks
  `claude_seen_at`, not `last_seen_at`, so a writing-only machine never hides the "no render machine" warning.
- **Nothing waits for nobody.** With no machine listening in the last minute the call fails at once with how to start
  one; a machine silent for 3 minutes while writing fails it; a late answer is turned away (409).
- **Locked down like LumReels, tighter.** `claude -p --output-format json --tools "" --strict-mcp-config
  --setting-sources project --no-session-persistence --max-turns 1 --system-prompt <writer>` in an empty temporary
  folder: the prompt only becomes text, it can read, run or fetch nothing. The environment drops every variable named
  like a key, token, secret or password (keeping `CLAUDE_CODE_OAUTH_TOKEN`), so an `ANTHROPIC_API_KEY` on the computer
  is never billed instead of the plan and the machine token never reaches Claude.
- **Images are refused** ("chọn clip bằng AI" sends stills): the prompt goes as text only; that feature needs another
  provider.

## Not done / for the team to judge

- The whole team's writing then runs on one member's Claude plan and its usage limits; a plan is meant for its owner.
  Whether that is acceptable, or each member runs their own machine, is the team's call.
- The worker waits while a machine writes (one job at a time, as with a slow API call).
- No real script was written through it in development (a fake `claude` program answered; the real `claude -p` was run
  once with a one-word prompt to check the flags).
