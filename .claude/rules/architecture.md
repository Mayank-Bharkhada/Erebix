# Code conventions (Claude Code)

Project facts live in `docs/` — read `docs/architecture.md`, `docs/data.md`, and `docs/workflows.md` before changing code. This file only records working conventions for code edits.

- Source layout: `backend/src/services/<service>/{api,domain,contract,implementations,modules,shared}/`. A module creates only the layer folders it needs.
- File naming: `{role}.{domain}.ts` — e.g. `router.agent.ts`, `service.credentials.ts`, `base.llm.ts`, `types.graph.ts`.
- TypeScript: use `type`, never `interface`; put shared types in `types.{domain}.ts` / shared types files rather than inline declarations. Abstract base classes replace interface files.
- Provider pattern: contract types → abstract base class → registry/factory → `implementations/{provider}.{name}.ts`. Each provider owns its own config; `resolve()` must throw on unknown names. Register new providers on module import and side-effect-import them from `src/index.ts`.
- HTTP: wrap async handlers with `RequestHandler.wrap()`; use `ResponseHandler` methods, never `res.json()` directly. Mount new routers in `src/api.ts`; apply `authMiddleware('user')` to protected routes.
- DB: register new Mongoose models in `src/configs/db.config.ts`; every user-scoped query includes `userId`. Plaintext credentials never enter logs, `AgentState`, DB, or responses.
- Queue/job: extend `BaseQueue`/`BaseJob`, register in `QueueRegistry`/`JobRegistry`, add names to the unions in `services/queue/shared/types/types.ts`. Job configuration is DB-driven.
- Documentation synchronization is mandatory for every change: follow `docs/governance.md` (read docs + source before editing, identify affected docs by actual impact, update and verify them after implementation, report them in the final summary). Do not edit `.kiro/` or `backend/docs/ai-automations/` unless the user asks.
