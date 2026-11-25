# Erebix — Claude Code

Autonomous web agent platform: tasks are created via API, explicitly started, and executed by a LangGraph agent through a stealth browser. Persistent/monitoring mode is not implemented — see `docs/status.md`.

## Shared documentation (read first)

`docs/` is the single tool-independent knowledge base, shared with Kiro and any other agent. Start with `docs/README.md`, then read the relevant doc(s) for your task:

- `docs/architecture.md` — layout, bootstrap, stack, integrations, deployment
- `docs/api.md` — endpoints and auth
- `docs/data.md` — MongoDB models, agent state, vault
- `docs/workflows.md` — agent, browser, queue, knowledge flows
- `docs/configuration.md` — env var names, runtime, security config
- `docs/testing.md` — commands, coverage, known stale tests
- `docs/status.md` — implemented / partial / planned, known drift
- `docs/governance.md` — mandatory documentation policy for all developers and agents

`backend/docs/ai-automations/` holds the original long-form vision (partly aspirational; `docs/status.md` marks the drift). Source code is the final authority. `.kiro/` contains Kiro configuration and specs — **do not delete, rename, edit, or migrate it**; Kiro remains active and uses `docs/` through `docs/README.md`.

## Layout and commands

- `backend/` — the only active codebase; `frontend/` is empty.
- `claude-openrouter.ps1` — local launcher; never read/edit it. `backend/.env` holds real secrets — never read, print, edit, or commit it.

Run all commands from `backend/`:

```bash
npm install
npm run dev               # development server
npm run build             # tsc + tsc-alias → dist/
npm start                 # production (rebuild dist first)
npm test                  # all tests (Vitest)
npm run test:unit         # unit tests only
npm run test:integration  # needs MongoDB, OpenRouter, Ollama, Qdrant
npm run test:coverage
npm run check:cycles
```

## Mandatory documentation workflow

Follow `docs/governance.md` exactly — it is the canonical policy shared with Kiro and all developers. In short: before implementation read the relevant `docs/` files and source, identify docs affected by actual impact; after implementation review all changes, update every affected doc, verify against the final code, and report the updated files (or explicitly why none were needed). Never mark a task complete with documentation updates outstanding. Verify with the fastest relevant command (`npm run test:unit` first; integration tests need services).

For substantial work, use plan mode. Don't create new spec/requirements/task documents; keep knowledge in `docs/`. Preserve project conventions: `{role}.{domain}.ts` naming, contract → base → registry → implementation for providers, `type` not `interface`, `userId` filters on user-scoped DB queries, `authMiddleware('user')` on protected routes, no plaintext credentials in logs/state/responses. Detailed conventions are in `.claude/rules/`.
