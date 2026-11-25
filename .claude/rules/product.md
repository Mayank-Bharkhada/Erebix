# Product context (Claude Code)

Erebix executes natural-language tasks through a stealth browser. Current behavior, status, and known gaps are documented in `docs/` — especially `docs/architecture.md` and `docs/status.md`. Read those instead of assuming features described in older specs/vision docs are implemented.

Key boundaries as of this documentation snapshot:

- Tasks are created via `POST /api/agent/tasks` and started explicitly via `POST /api/agent/tasks/:id/run`.
- Only `browserAutomation` is invoked at runtime; persistent/monitoring mode, notification channels, CAPTCHA solving, proxy population, and request blocking are not wired — see `docs/status.md` before relying on them.
- Kiro (`.kiro/`) remains active. Do not delete, rename, edit, or migrate it. Both Kiro and Claude Code use `docs/` as the shared knowledge base.
- The frontend is empty; backend is the only active codebase.
