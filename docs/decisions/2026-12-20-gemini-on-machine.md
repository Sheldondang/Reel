# 2026-12-20: "Gemini trên máy": the team's AI writing by a member's own Gemini CLI

Follows [2026-12-18-claude-on-machine](2026-12-18-claude-on-machine.md). The team asked for the same with Gemini CLI
signed in to a Google account, so writing needs neither an API key nor a Claude plan.

## Decision

- **One more provider, the same road.** "Gemini trên máy (Gemini CLI)" is a choice on Cài đặt › AI và nguồn tư liệu
  (preset `gemini_local`, kind `local` like Claude's, with `engine = "gemini"`): no key, no base URL, a model of Gemini
  CLI's own (`auto` by default, `pro`, `flash`, `flash-lite`). It goes through the same `llm_requests` queue, waits and
  failures as "Claude trên máy" (`claude_local.py` now serves both engines; the module keeps its name).
- **Each prompt says its engine; a machine says which it runs.** `llm_requests.engine` (`claude` | `gemini`, default
  `claude`) and `render_nodes.gemini_seen_at` (migration 0176). `python -m reels_api node --gemini` asks
  `/api/node/write/claim` with `{"engine": "gemini"}` and takes only Gemini prompts; a machine sending no body (one from
  before this change) is a Claude machine, so nothing already running breaks. One computer may run
  `--claude --gemini`, one loop each. "No machine" is per engine: a Claude machine does not make Gemini ready.
- **Locked down as tightly as Gemini CLI allows.** Gemini CLI has no "no tools" switch, so each prompt runs
  `gemini --output-format json --extensions none --allowed-mcp-server-names none --policy <file> --prompt <writer>` with
  the prompt on stdin, in an empty temporary folder, where the policy file denies every tool (`toolName = "*"`,
  priority 999; a denied tool is not even offered to the model). No extension and no MCP server of the computer is
  loaded. The environment drops every variable named like a key, token, secret or password, so a `GEMINI_API_KEY` or
  `GOOGLE_API_KEY` on the computer is not billed instead of the Google sign-in and the machine token never reaches it.
- **Images are refused**, as for Claude: the prompt goes as text only.
- **Cài đặt › AI và nguồn tư liệu has its own "Hướng dẫn"** (`guides/settings-ai.md`) for both machine providers.

## Not done / for the team to judge

- The whole team's writing then runs on one member's Google account and its Gemini CLI quota (free tier limits per day
  and per minute); whether that is acceptable is the team's call, as with Claude's plan.
- A policy file at a higher tier on the computer (an administrator's) could allow tools again; a member's own computer
  has none by default.
- Run against the real Gemini CLI 0.74.1 (through npx, not signed in) on the development machine: the flags are
  accepted, and that run showed two things the documentation does not stress, now handled: a failure's JSON comes on
  stderr (exit 41 without a sign-in is told as "chưa đăng nhập"), and headless runs refuse an untrusted folder (exit 55),
  so the empty run folder is passed with `--skip-trust`. `GOOGLE_GENAI_USE_GCA=true` makes it sign in with the Google
  account whatever its settings say. No script was written through a signed-in `gemini` yet.
