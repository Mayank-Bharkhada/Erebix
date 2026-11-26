# Architecture (as implemented)

## Product and repository layout

Erebix is a Node.js/TypeScript web-agent server. Users create a task with a natural-language prompt, explicitly start it, and poll the task record for the result. Scheduled/persistent monitoring is **not implemented** (see [status.md](./status.md)).

| Path | State | Notes |
|---|---|---|
| `backend/src/` | Implemented | All active application code. |
| `backend/tests/` | Implemented | Vitest unit + integration suites. |
| `backend/systems/api.system.js` | Present | PM2 config; not referenced by any npm script. |
| `backend/docs/ai-automations/` | Aspirational | Long-form product/architecture vision; partly stale. |
| `frontend/` | Empty | Placeholder only; the web client is served from `backend/src/services/dashboard/api/page.dashboard.ts` (Phase 3). |
| `.kiro/`, `.claude/` | Tool config | Instructions for Kiro and Claude Code; not project facts. |

## Runtime stack

Express 5 + TypeScript (strict, ES2022, CommonJS output, `@/*` path aliases resolved by `tsc-alias`); Mongoose 9 for MongoDB; BullMQ 6 + ioredis for queues; Zod 4 for validation; Vitest 5. Dependencies and versions: `backend/package.json:29-76`. TypeScript config: `backend/tsconfig.json:2-22`.

No Anthropic/OpenAI SDK is used: the LLM provider calls OpenRouter over axios (`backend/src/services/ai/modules/providers/llm/implementations/openrouter.llm.ts:26-59`). Qdrant is the only AI-specific SDK (`@qdrant/js-client-rest`).

## Module map (`backend/src/services/`)

| Service | Responsibility | Entry points |
|---|---|---|
| `auth` | Sign-in, JWT issuance/verification, roles, users, tokens | `auth/api/router.auth.ts`, `auth/domain/service.auth.ts` |
| `queue` | DB-driven BullMQ queue/job registration, generic job dispatch, Bull Board | `queue/init.queue.ts`, `queue/shared/base/base.queue.ts` |
| `ai` | Pluggable LLM/embeddings/vector-store providers, LangGraph agent, verified pattern memory (legacy task memory unwired) | `ai/modules/providers/**`, `ai/modules/agent/**`, `ai/modules/knowledge/**` |
| `browser` | Session pool with worker-level browser process, isolated per-run contexts, TTL sweep, stable identity profiles, pacing, challenge detection, scraping, search, proxy/network scaffolding, CAPTCHA contract | `browser/domain/service.browser.ts`, `browser/modules/{session,pacing,challenge,fingerprint}/**` |
| `credentials` | AES-256-GCM vault, credential CRUD, audit log | `credentials/api/router.credentials.ts`, `credentials/domain/service.credentials.ts` |
| `automation` | Automation/version models, durable Run/Attempt/Step/Evidence/Result, single-graph runner, dedicated BullMQ run queue | `automation/api/router.automation.ts`, `automation/domain/service.automation.ts`, `automation/domain/service.runner.ts`, `automation/domain/queue.run.ts` |
| `quotas` | Org-scoped Redis Lua lease admission, heartbeat, release, janitor, read-only usage snapshot | `quotas/domain/service.quotas.ts` |
| `dashboard` | Minimal browser client served as static assets, using only the HTTP API | `dashboard/api/page.dashboard.ts` |
| `scheduling` | MongoDB-backed schedules, BullMQ scheduler reconstruction, overlap/dedupe-safe dispatch, condition evaluation | `scheduling/domain/service.{schedules,dispatcher,conditions}.ts`, `scheduling/api/router.schedules.ts` |
| `notifications` | Dashboard inbox, signed webhooks with retries and delivery records | `notifications/domain/service.{notifications,webhooks}.ts`, `notifications/api/router.notifications.ts` |

Cross-service utilities and config singleton modules live in `backend/src/shared/` and `backend/src/configs/`.

## Bootstrap sequence

`backend/src/index.ts`:

1. Imports trigger side effects: dotenv + Zod env validation, DB config, seeds, queue init, and self-registration of LLM/embeddings/vector-store providers (`index.ts:21-28`).
2. `startServer()` sequentially: `db.connect()` → `initSeed()` → `initQueue()` → `RunRunner.reconcileAfterRestart()` → `ScheduleDispatcher.syncFromMongo()` → start the session sweeper → mount Bull Board at `/admin/bull` → `httpServer.listen(PORT)` (`index.ts`). Failure exits with code 1. The browser pool singleton is constructed at import time (`browser/modules/pool/domain/service.pool.ts:59-62,137`); the startup line only logs configuration. Bull Board is mounted at runtime after the app is built, so it sits behind the global error handler in Express's stack (`app.ts:71-72`, `index.ts:107-119`).
3. HTTP middleware order: helmet → CORS → JSON body parser (10 MB) → urlencoded → morgan → `GET /health` → `/api` router → global error handler (`app.ts:41-72`).
4. SIGTERM/SIGINT (async since Phase 2): close HTTP server → close run and schedule queue workers/queues → close all browser sessions/processes → await `db.disconnect()` → exit, with a 10 s force-exit guard. The legacy DB-driven queues and Redis clients are still **not** closed (`index.ts`).
5. `uncaughtException`/`unhandledRejection` log and call graceful shutdown (`index.ts:71-87`).

Seeds run in order users → **tenants (P1-02/P1-06)** → providers → queues (P1-11: the role seed was removed); each seed and the outer initializer catch and log errors, so startup continues with partially seeded state (`seeds/init.seed.ts:21-32`, `seeds/role.seed.ts:36-38`, `seeds/user.seed.ts:48-50`, `seeds/queue.seed.ts:50-52`). The tenant seed upserts the default organization by slug and backfills one active membership per global user, deriving the org role from the preserved legacy role (`seeds/tenant.seed.ts`, `auth/modules/organizations/shared/utils/tenant.utils.ts`; see [data.md](./data.md)). On each boot it also reconciles stored `permissions[]` with the canonical role matrix and bootstraps an Owner when the org has none, so read-only-only orgs remain administrable. The provider seed is a stub (`seeds/provider.seed.ts:2-8`). The legacy role seed is gone (P1-11); the default admin is created with no global role (`seeds/user.seed.ts`). A `log` queue/job with a `repeat` pattern is seeded (`seeds/queue.seed.ts:24-53`), but with installed BullMQ 6.3.9 `queue.add()` ignores `repeat` and creates a one-off job with a numeric ID; `BaseQueue.upsertJob()` rejects that ID shape, so the cron is never actually established (`base.queue.ts:79-115`). No `log` job implementation is registered either (`services/queue/modules/jobs/contract/registry.job.ts:24-37`). See [workflows.md](./workflows.md) for details.

## External integrations

| Integration | Implementation | Status |
|---|---|---|
| MongoDB | Two named connections: `auth`, `queue` (`configs/db.config.ts:33-60`) | Implemented |
| Redis / BullMQ | Three clients are created (`redisLocal`, `redisQueue`, `redisCloud`); `redisQueue` is consumed by legacy workers and the dedicated `runs` queue, `redisCloud` by org quota leases (P1-09); `redisLocal` is unused (`configs/redis.config.ts:18-42`, `base.queue.ts:26-37`, `services/quotas/domain/service.quotas.ts`, `automation/domain/queue.run.ts`) | Implemented, one client unused |
| OpenRouter LLM | axios POST to `https://openrouter.ai/api/v1/chat/completions` (`openrouter.llm.ts:27-59`) | Implemented |
| Ollama embeddings | axios POST to `/api/embeddings` on configured URL (`ollama.embeddings.ts:24-42`) | Implemented |
| Qdrant | `QdrantClient`, per-user payload filter, collection assumed to exist (`qdrant.vectorstore.ts:44-120`) | Implemented |
| DuckDuckGo HTML | axios POST + regex HTML parsing (`browser/modules/search/domain/service.search.ts:20-78`) | Implemented, fragile |
| Browser engines | Camoufox (Firefox) and playwright-extra + stealth (Chromium) (`browser/modules/engines/implementations/*`) | Partial — see [status.md](./status.md) |
| Bull Board | `/admin/bull`, mounted after the app is built, no auth; shows only queues returned by `initQueue()` (`index.ts:107-119`) | Implemented, unauthenticated |
| AWS S3 helper | `shared/heplers/buccket.helper.ts` called by `storage.helper.ts:15,170,242` with a hardcoded legacy bucket name; `storage.helper.ts` itself has no live consumers | Present, dormant |

## Deployment

- Development: `npm run dev` → nodemon watching `src`, executing `tsx` (`nodemon.json:1-6`).
- Build: `npm run build` → `tsc` + `tsc-alias`.
- Production: `npm start` → `NODE_ENV=production node ./dist/index.js`.
- PM2: `systems/api.system.js` defines one fork instance of `dist/index.js`, 1536 MB memory limit, logs to `logs/`. No npm script or deployment manifest references it; no Dockerfile/CI workflow exists.
- **Caution:** `dist/` is a stale, untracked local build artifact (not checked in) with two overlapping trees (`dist/` and `dist/src/`); it lacks the agent/credentials routes and provider imports. Rebuild before running `npm start` (`package.json:6-17`, `dist/api.js`, `dist/index.js`).

## Naming and module conventions

Actual convention in source: `{role}.{domain}.ts` files inside layer folders `api/`, `domain/`, `contract/`, `implementations/`, `modules/`, `shared/`. Provider modules use contract → abstract base → registry → implementation, registering on module import. Types are declared with `type`. Full detail in [status.md](./status.md) drift notes and source; the older convention reference is `backend/docs/ai-automations/architecture/architecture.md`.
