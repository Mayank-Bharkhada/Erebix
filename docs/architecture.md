# Architecture (as implemented)

## Product and repository layout

Erebix is a Node.js/TypeScript web-agent server. Users create a task with a natural-language prompt, explicitly start it, and poll the task record for the result. Scheduled/persistent monitoring is **not implemented** (see [status.md](./status.md)).

| Path | State | Notes |
|---|---|---|
| `backend/src/` | Implemented | All active application code. |
| `backend/tests/` | Implemented | Vitest unit + integration suites. |
| `backend/systems/api.system.js` | Present | PM2 config; not referenced by any npm script. |
| `backend/docs/ai-automations/` | Aspirational | Long-form product/architecture vision; partly stale. |
| `frontend/` | Empty | Placeholder only — no web client exists. |
| `.kiro/`, `.claude/` | Tool config | Instructions for Kiro and Claude Code; not project facts. |

## Runtime stack

Express 5 + TypeScript (strict, ES2022, CommonJS output, `@/*` path aliases resolved by `tsc-alias`); Mongoose 9 for MongoDB; BullMQ 6 + ioredis for queues; Zod 4 for validation; Vitest 5. Dependencies and versions: `backend/package.json:29-76`. TypeScript config: `backend/tsconfig.json:2-22`.

No Anthropic/OpenAI SDK is used: the LLM provider calls OpenRouter over axios (`backend/src/services/ai/modules/providers/llm/implementations/openrouter.llm.ts:26-59`). Qdrant is the only AI-specific SDK (`@qdrant/js-client-rest`).

## Module map (`backend/src/services/`)

| Service | Responsibility | Entry points |
|---|---|---|
| `auth` | Sign-in, JWT issuance/verification, roles, users, tokens | `auth/api/router.auth.ts`, `auth/domain/service.auth.ts` |
| `queue` | DB-driven BullMQ queue/job registration, generic job dispatch, Bull Board | `queue/init.queue.ts`, `queue/shared/base/base.queue.ts` |
| `ai` | Pluggable LLM/embeddings/vector-store providers, LangGraph agent, task memory | `ai/modules/providers/**`, `ai/modules/agent/**`, `ai/modules/knowledge/**` |
| `browser` | Session pool over a single engine facade, scraping, search, fingerprinting, proxy/network scaffolding, CAPTCHA contract | `browser/domain/service.browser.ts` |
| `credentials` | AES-256-GCM vault, credential CRUD, audit log | `credentials/api/router.credentials.ts`, `credentials/domain/service.credentials.ts` |

Cross-service utilities and config singleton modules live in `backend/src/shared/` and `backend/src/configs/`.

## Bootstrap sequence

`backend/src/index.ts`:

1. Imports trigger side effects: dotenv + Zod env validation, DB config, seeds, queue init, and self-registration of LLM/embeddings/vector-store providers (`index.ts:21-28`).
2. `startServer()` sequentially: `db.connect()` → `initSeed()` → `initQueue()` → log browser engine/pool settings → mount Bull Board at `/admin/bull` → `httpServer.listen(PORT)` (`index.ts:92-133`). Failure exits with code 1. The browser pool singleton is constructed at import time (`browser/modules/pool/domain/service.pool.ts:59-62,137`); the startup line only logs configuration. Bull Board is mounted at runtime after the app is built, so it sits behind the global error handler in Express's stack (`app.ts:71-72`, `index.ts:107-119`).
3. HTTP middleware order: helmet → CORS → JSON body parser (10 MB) → urlencoded → morgan → `GET /health` → `/api` router → global error handler (`app.ts:41-72`).
4. SIGTERM/SIGINT: `db.disconnect()` (not awaited), then close HTTP server, forced exit after 10 s. BullMQ workers, Redis clients, and browser sessions are **not** closed (`index.ts:39-64`).
5. `uncaughtException`/`unhandledRejection` log and call graceful shutdown (`index.ts:71-87`).

Seeds run in order roles → users → providers → queues; each seed and the outer initializer catch and log errors, so startup continues with partially seeded state (`seeds/init.seed.ts:21-32`, `seeds/role.seed.ts:36-38`, `seeds/user.seed.ts:48-50`, `seeds/queue.seed.ts:50-52`). The provider seed is a stub (`seeds/provider.seed.ts:2-8`). Roles seeded: `owner`, `admin`, `user` (`seeds/role.seed.ts:20-39`); the default admin is created with the `admin` role (`seeds/user.seed.ts:28-43`). A `log` queue/job with a `repeat` pattern is seeded (`seeds/queue.seed.ts:24-53`), but with installed BullMQ 6.3.9 `queue.add()` ignores `repeat` and creates a one-off job with a numeric ID; `BaseQueue.upsertJob()` rejects that ID shape, so the cron is never actually established (`base.queue.ts:79-115`). No `log` job implementation is registered either (`services/queue/modules/jobs/contract/registry.job.ts:24-37`). See [workflows.md](./workflows.md) for details.

## External integrations

| Integration | Implementation | Status |
|---|---|---|
| MongoDB | Two named connections: `auth`, `queue` (`configs/db.config.ts:33-60`) | Implemented |
| Redis / BullMQ | Three clients are created (`redisLocal`, `redisQueue`, `redisCloud`); only `redisQueue` is consumed by workers/queues (`configs/redis.config.ts:18-42`, `base.queue.ts:26-37`) | Implemented, two clients unused |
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
