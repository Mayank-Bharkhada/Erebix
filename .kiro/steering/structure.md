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

## Module Layout Convention

Every module (service root or `modules/{name}/`) uses three layer folders. A module only creates the folders it has files for — no empty folders.

```
{module}/
├── contract/          — abstraction: types, base class, registry or factory
│   ├── types.{name}.ts
│   ├── base.{name}.ts
│   └── registry.{name}.ts   (or factory.{name}.ts for engine-style resolution)
├── api/               — HTTP surface: router, controller, schema, middleware
│   ├── router.{name}.ts
│   ├── controller.{name}.ts
│   ├── schema.{name}.ts
│   └── middleware.{name}.ts
├── domain/            — business logic: service, model
│   ├── service.{name}.ts
│   └── model.{name}.ts
├── implementations/   — concrete providers (only for pluggable modules)
│   └── {provider}.{name}.ts
├── modules/           — sub-features of this module
└── shared/            — types and utils private to this module
```

**Rules:**
- `contract/` is only created when the module defines an abstract base class or pluggable types
- `implementations/` is only created when concrete providers exist
- Pure feature modules (no abstract base) have only `api/` + `domain/`
- Single-responsibility modules (one service, no HTTP surface) have only `domain/`

## `src/services/` — Full Structure

```
services/
│
├── auth/
│   ├── api/
│   │   ├── router.auth.ts
│   │   ├── controller.auth.ts
│   │   ├── schema.auth.ts
│   │   ├── middleware.auth.ts
│   │   └── constants.auth.ts
│   ├── domain/
│   │   └── service.auth.ts
│   ├── shared/types/types.auth.ts
│   └── modules/
│       ├── roles/
│       │   └── domain/
│       │       ├── model.role.ts
│       │       └── service.roles.ts
│       ├── tokens/
│       │   ├── contract/
│       │   │   └── types.tokens.ts
│       │   ├── api/
│       │   │   ├── router.tokens.ts
│       │   │   └── controller.tokens.ts
│       │   └── domain/
│       │       └── model.tokens.ts
│       └── users/
│           └── domain/
│               ├── model.users.ts
│               └── service.users.ts
│
├── queue/
│   ├── init.queue.ts
│   ├── shared/
│   │   ├── types/types.ts
│   │   ├── base/
│   │   │   ├── base.queue.ts
│   │   │   └── registry.queue.ts
│   │   └── helpers/setQueue.helper.ts
│   └── modules/
│       ├── jobs/
│       │   ├── contract/
│       │   │   ├── types.jobs.ts
│       │   │   ├── base.job.ts
│       │   │   └── registry.job.ts
│       │   ├── api/
│       │   │   ├── router.jobs.ts
│       │   │   └── controller.jobs.ts
│       │   └── domain/
│       │       ├── model.jobs.ts
│       │       └── service.jobs.ts
│       └── queues/
│           ├── contract/
│           │   └── types.queues.ts
│           ├── api/
│           │   ├── router.queues.ts
│           │   └── controller.queues.ts
│           └── domain/
│               ├── model.queues.ts
│               └── service.queues.ts
│
├── ai/
│   ├── shared/types/types.ai.ts            — AgentState, TaskPlan, PlanStep, NetworkRequest, etc.
│   └── modules/
│       ├── providers/
│       │   ├── llm/
│       │   │   ├── contract/
│       │   │   │   ├── types.llm.ts        — LLMOptions and provider contract type
│       │   │   │   ├── base.llm.ts         — BaseLLMProvider abstract class
│       │   │   │   └── registry.llm.ts
│       │   │   └── implementations/
│       │   │       └── openrouter.llm.ts
│       │   ├── embeddings/
│       │   │   ├── contract/
│       │   │   │   ├── types.embeddings.ts
│       │   │   │   ├── base.embeddings.ts
│       │   │   │   └── registry.embeddings.ts
│       │   │   └── implementations/
│       │   │       └── ollama.embeddings.ts
│       │   └── vectorstore/
│       │       ├── contract/
│       │       │   ├── types.vectorstore.ts
│       │       │   ├── base.vectorstore.ts
│       │       │   └── registry.vectorstore.ts
│       │       └── implementations/
│       │           └── qdrant.vectorstore.ts   — owns QdrantClient internally
│       ├── knowledge/
│       │   ├── domain/
│       │   │   └── service.knowledge.ts        — singleton facade
│       │   ├── memory/
│       │   │   ├── task/
│       │   │   │   └── domain/
│       │   │   │       ├── model.taskmemory.ts
│       │   │   │       └── service.taskmemory.ts
│       │   │   └── bypass/
│       │   │       └── domain/
│       │   │           ├── model.bypassmemory.ts
│       │   │           └── service.bypassmemory.ts
│       │   └── filters/output/
│       │       └── domain/
│       │           ├── model.outputfilter.ts
│       │           └── service.outputfilter.ts
│       └── agent/
│           ├── api/
│           │   ├── router.agent.ts
│           │   ├── controller.agent.ts
│           │   └── schema.agent.ts
│           ├── domain/
│           │   ├── service.agent.ts
│           │   ├── graph.agent.ts           — full LangGraph definition (all nodes + edges)
│           │   ├── state.agent.ts           — AgentState + StateAnnotation + createInitialState()
│           │   └── job.agent.ts             — AgentJob extends BaseJob
│           └── modules/
│               ├── planner/
│               │   └── domain/
│               │       └── service.planner.ts
│               ├── analyser/
│               │   └── domain/
│               │       └── service.analyser.ts
│               └── tasks/
│                   └── domain/
│                       ├── model.tasks.ts
│                       └── service.tasks.ts
│
├── browser/
│   ├── domain/
│   │   └── service.browser.ts              — facade: pool, scrape, search, captcha
│   ├── shared/types/types.browser.ts
│   └── modules/
│       ├── engines/
│       │   ├── contract/
│       │   │   ├── types.engine.ts         — engine/context contract types
│       │   │   ├── base.engine.ts          — BaseBrowserEngine abstract class
│       │   │   └── factory.engine.ts       — resolves engine from envConfig.browser.engine
│       │   └── implementations/
│       │       ├── firefox.engine.ts       — Camoufox (C++ fingerprint spoofing)
│       │       └── chromium.engine.ts      — playwright-extra + stealth plugin
│       ├── captcha/
│       │   └── contract/
│       │       ├── types.captcha.ts
│       │       ├── base.captcha.ts
│       │       └── registry.captcha.ts
│       ├── pool/
│       │   └── domain/service.pool.ts
│       ├── session/
│       │   └── domain/service.session.ts
│       ├── fingerprint/
│       │   └── domain/service.fingerprint.ts
│       ├── proxy/
│       │   └── domain/service.proxy.ts
│       ├── network/
│       │   └── domain/service.network.ts
│       ├── scraper/
│       │   └── domain/service.scraper.ts
│       └── search/
│           └── domain/service.search.ts
│
└── credentials/
    ├── api/
    │   ├── router.credentials.ts
    │   ├── controller.credentials.ts
    │   └── schema.credentials.ts
    ├── domain/
    │   └── service.credentials.ts
    ├── shared/types/types.credentials.ts
    └── modules/vault/
        └── domain/
            ├── model.credential.ts
            ├── model.auditlog.ts
            └── service.vault.ts            — AES-256-GCM encrypt/decrypt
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

| Role | Layer | Example |
|------|-------|---------|
| `router` | `api/` | `api/router.auth.ts` |
| `controller` | `api/` | `api/controller.auth.ts` |
| `schema` | `api/` | `api/schema.auth.ts` |
| `middleware` | `api/` | `api/middleware.auth.ts` |
| `service` | `domain/` | `domain/service.auth.ts` |
| `model` | `domain/` | `domain/model.users.ts` |
| `graph` | `domain/` | `domain/graph.agent.ts` |
| `state` | `domain/` | `domain/state.agent.ts` |
| `job` | `domain/` | `domain/job.agent.ts` |
| `types` | `contract/` | `contract/types.llm.ts` |
| `base` | `contract/` | `contract/base.llm.ts` |
| `registry` | `contract/` | `contract/registry.llm.ts` |
| `factory` | `contract/` | `contract/factory.engine.ts` |
| `config` | `configs/` | `db.config.ts` |
| `helper` | `shared/helpers/` | `frequency.helper.ts` |
| `util` | `shared/utils/` | `logger.util.ts` |

## Adding a New Module

1. Create the module folder under `src/services/{service}/modules/{name}/`
2. Add only the layer folders the module needs (`api/`, `domain/`, `contract/`, `implementations/`)
3. If it exposes HTTP routes, add `api/router.{name}.ts` and mount it in the parent router
4. Wrap async handlers with `RequestHandler.wrap()`
5. Use `ResponseHandler` methods for all responses — never call `res.json()` directly
6. New env vars go in `src/configs/env.config.ts` Zod schema with typed namespace export

## Queue / Job Pattern

- Extend `BaseQueue` for a new queue, extend `BaseJob` for a new job type
- Register the job class in `JobRegistry` (switch statement in `contract/registry.job.ts`)
- Add the job name to `JobName` union and queue name to `QueueName` union in `src/services/queue/shared/types/types.ts`
- Queue instances registered in `QueueRegistry`, initialised in `init.queue.ts`
- Job config (options, cron schedule, active status) is DB-driven — no hardcoded schedules

## TypeScript Type Conventions

- **No `interface` keyword** — use `type` for all type definitions
- **No inline type declarations** — all types live in `types.{domain}.ts` files and are imported
- **Abstract base classes** replace interface files — use `contract/base.{domain}.ts` with `abstract class` and `abstract` method declarations
- Implementations extend the base class: `class OpenRouterLLM extends BaseLLMProvider`

## Pluggable Provider Pattern

All external providers (LLM, embeddings, vector store, CAPTCHA solvers, browser engines) follow:

1. Define contract in `contract/types.{name}.ts`, `contract/base.{name}.ts`, `contract/registry.{name}.ts` (or `factory.{name}.ts`)
2. Implement each provider in `implementations/{provider}.{name}.ts` — provider owns its own connection/config, never a shared singleton
3. Register at startup; `resolve()` always throws on unknown name — never returns `undefined`
4. Resolve by name from env config at runtime — no core logic changes to swap providers

**Critical**: provider implementations never share a config singleton. Each reads its own env vars directly.

## Security Rules

- All routes under `/api/agent` and `/api/credentials` require `authMiddleware('user')`
- All DB queries for user-scoped data must include `{ userId }` filter — no application-layer-only checks
- Plaintext credentials never written to DB, logs, AgentState, or HTTP responses
- `CREDENTIAL_ENCRYPTION_KEY` lives only in env — never stored alongside encrypted data
