# Project Structure

## Top-Level

```
src/
├── index.ts          — server bootstrap, graceful shutdown, error handlers
├── app.ts            — Express app setup (middleware, routes, health check)
├── api.ts            — root API router, mounts all service routers under /api
├── configs/          — singleton config modules (env, db, redis, axios) — no provider-specific configs here
├── seeds/            — DB seed scripts run at startup via init.seed.ts
├── services/         — all feature domains live here
└── shared/           — cross-service utilities, no service-specific logic
```

## `src/services/` — Domain Services

Each service follows a consistent internal structure:

```
services/{name}/
├── router.{name}.ts       — Express Router, mounts controller methods
├── controller.{name}.ts   — request parsing, calls service, sends response
├── schema.{name}.ts       — Zod schemas for request validation
├── service.{name}.ts      — business logic
├── middleware.{name}.ts   — service-specific middleware (e.g. authMiddleware)
├── modules/               — sub-features of this service
│   └── {module}/
│       ├── model.{module}.ts
│       ├── service.{module}.ts
│       ├── controller.{module}.ts
│       ├── router.{module}.ts
│       └── types.{module}.ts
└── shared/
    ├── types/
    └── utils/
```

## New Services (`ai`, `browser`, `credentials`)

```
services/
├── ai/
│   ├── shared/types/types.ai.ts            — AgentState, TaskPlan, PlanStep, NetworkRequest, etc.
│   └── modules/
│       ├── providers/
│       │   ├── llm/
│       │   │   ├── types.llm.ts            — LLMOptions and provider contract type
│       │   │   ├── base.llm.ts             — BaseLLMProvider abstract class
│       │   │   ├── registry.llm.ts
│       │   │   └── implementations/openrouter.llm.ts
│       │   ├── embeddings/
│       │   │   ├── types.embeddings.ts     — embeddings contract type
│       │   │   ├── base.embeddings.ts      — BaseEmbeddingsProvider abstract class
│       │   │   ├── registry.embeddings.ts
│       │   │   └── implementations/ollama.embeddings.ts
│       │   └── vectorstore/
│       │       ├── types.vectorstore.ts    — vector store contract type
│       │       ├── base.vectorstore.ts     — BaseVectorStoreProvider abstract class
│       │       ├── registry.vectorstore.ts
│       │       └── implementations/qdrant.vectorstore.ts  — owns QdrantClient internally
│       ├── knowledge/
│       │   ├── service.knowledge.ts         — singleton facade
│       │   ├── memory/task/                 — task memory (MongoDB + vector store)
│       │   ├── memory/bypass/               — bypass technique success tracking
│       │   └── filters/output/              — learned per-domain network block lists
│       └── agent/
│           ├── router.agent.ts
│           ├── controller.agent.ts
│           ├── schema.agent.ts
│           ├── service.agent.ts
│           ├── graph.agent.ts               — full LangGraph definition (all nodes + edges)
│           ├── state.agent.ts               — AgentState + StateAnnotation + createInitialState()
│           ├── job.agent.ts                 — AgentJob extends BaseJob
│           └── modules/
│               ├── planner/service.planner.ts
│               ├── analyser/service.analyser.ts
│               └── tasks/model.tasks.ts + service.tasks.ts
│
├── browser/
│   ├── service.browser.ts                   — facade: pool, scrape, search, captcha
│   ├── shared/types/types.browser.ts
│   └── modules/
│       ├── engines/
│       │   ├── types.engine.ts             — engine/context contract types
│       │   ├── base.engine.ts              — BaseBrowserEngine abstract class
│       │   ├── firefox.engine.ts            — Camoufox (C++ fingerprint spoofing)
│       │   └── chromium.engine.ts           — playwright-extra + stealth plugin
│       ├── pool/service.pool.ts             — BrowserPoolService
│       ├── session/service.session.ts       — SessionManager (userId isolation)
│       ├── fingerprint/service.fingerprint.ts
│       ├── proxy/service.proxy.ts           — ProxyRotator with failure tracking
│       ├── network/service.network.ts       — NetworkInterceptor (logging + block lists)
│       ├── scraper/service.scraper.ts
│       ├── search/service.search.ts         — independent HTTP call, no browser dep
│       └── captcha/
│           ├── types.captcha.ts            — captcha contract types
│           ├── base.captcha.ts             — BaseCaptchaSolver abstract class
│           └── registry.captcha.ts
│
└── credentials/
    ├── router.credentials.ts
    ├── controller.credentials.ts
    ├── schema.credentials.ts
    ├── service.credentials.ts
    ├── shared/types/types.credentials.ts
    └── modules/vault/
        ├── service.vault.ts                 — AES-256-GCM encrypt/decrypt
        └── model.credential.ts
```

## `src/shared/` — Cross-Service Utilities

```
shared/
├── constants/        — db connections map, HTTP status codes, util constants
├── handlers/
│   ├── response.handler.ts   — ResponseHandler class (ok, created, notFound, etc.)
│   └── request.handler.ts    — RequestHandler.wrap() for async error forwarding
├── heplers/          — bucket, queue, storage helpers (note: folder name has typo)
├── middlewares/
│   └── error.middleware.ts   — global Express error handler (always mounted last)
├── types/            — shared TypeScript types
└── utils/            — Logger, common utils, query utils, country/state utils
```

## Naming Conventions

Files follow a consistent `{role}.{domain}.ts` pattern:

| Role | Example |
|------|---------|
| `router` | `router.auth.ts` |
| `controller` | `controller.auth.ts` |
| `service` | `service.auth.ts` |
| `schema` | `schema.auth.ts` |
| `model` | `model.users.ts` |
| `middleware` | `middleware.auth.ts` |
| `types` | `types.auth.ts` |
| `base` | `base.llm.ts` |
| `registry` | `registry.llm.ts` |
| `config` | `db.config.ts` |
| `helper` | `frequency.helper.ts` |
| `util` | `logger.util.ts` |

## Adding a New Service

1. Create `src/services/{name}/` following the structure above
2. Mount the router in `src/api.ts` with `authMiddleware('user')`
3. Wrap async handlers with `RequestHandler.wrap()`
4. Use `ResponseHandler` methods for all responses — never call `res.json()` directly
5. New env vars go in `src/configs/env.config.ts` Zod schema with typed namespace export

## Queue / Job Pattern

- Extend `BaseQueue` for a new queue, extend `BaseJob` for a new job type
- Register the job class in `JobRegistry` (switch statement in `registry.job.ts`)
- Add the job name to `JobName` union and queue name to `QueueName` union in `src/services/queue/shared/types/types.ts`
- Queue instances registered in `QueueRegistry`, initialised in `init.queue.ts`
- Job config (options, cron schedule, active status) is DB-driven — no hardcoded schedules

## TypeScript Type Conventions

- **No `interface` keyword** — use `type` for all type definitions
- **No inline type declarations** — all types live in `types.{domain}.ts` files and are imported
- **Abstract base classes** replace interface files — use `base.{domain}.ts` (e.g. `base.llm.ts`) with `abstract class` and `abstract` method declarations
- Implementations extend the base class: `class OpenRouterLLM extends BaseLLMProvider`

## Pluggable Provider Pattern

All external providers (LLM, embeddings, vector store, CAPTCHA solvers, browser engines) follow:

1. Define contract types in `types.{type}.ts`
2. Define abstract base class in `base.{type}.ts` — implementations extend it
3. Implement per provider in `implementations/{name}.{type}.ts` — provider owns its own connection/config
4. Register in a `registry.{type}.ts` class with `register(name, instance)` and `resolve(name)` methods
5. `resolve()` always throws on unknown name — never returns `undefined`
6. Resolve by name from env config at runtime — no core logic changes to swap providers

**Critical**: provider implementations never share a config singleton. Each reads its own env vars directly.

## Security Rules

- All routes under `/api/agent` and `/api/credentials` require `authMiddleware('user')`
- All DB queries for user-scoped data must include `{ userId }` filter — no application-layer-only checks
- Plaintext credentials never written to DB, logs, AgentState, or HTTP responses
- `CREDENTIAL_ENCRYPTION_KEY` lives only in env — never stored alongside encrypted data
