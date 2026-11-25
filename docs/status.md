# Implementation status and known drift

This file is the authority for "what actually works". `backend/docs/ai-automations/` and `.kiro/specs/` describe product intent and are partly stale. When code changes, update this file and the affected docs in this directory. The confirmed future state is [target-architecture.md](./target-architecture.md) — do not treat it as implemented; use it to guide changes and to update this file as the implementation advances.

Status legend: **Implemented** — present in source and wired into a live flow. **Partial** — code exists but incomplete/unwired/has known defects. **Planned** — described in vision/spec documents only.

## Implemented and wired

- Express server, middleware stack, health endpoints, JWT sign-in/verify, role middleware (`src/app.ts`, `src/api.ts`, `src/services/auth/**`).
- **Phase 1 P1-01:** Organization and Membership models + tenant types (`OrgRoleType`, `Permission`, `TenantContext`) registered on the `auth` connection; legacy global `User.role` deliberately preserved for P1-02 backfill (`auth/modules/{organizations,memberships}/domain/*`, `configs/db.config.ts:50-53`). Models exist only — no APIs or tenant middleware yet (P1-03/P1-04).
- Agent task CRUD with explicit run endpoint; task records store plan/result/execution path/network log (`src/services/ai/modules/agent/api/**`, `.../tasks/domain/**`).
- Two registered LangGraph graphs; browserAutomation is the one actually invoked (`.../graphs/implementations/**`).
- Planner/analyser loop with configured retry/replan limits (escalation works: at the retry limit the analyser returns `replan` and the graph routes to planner); LLM-generated plans and results (`.../planner/**`, `.../analyser/**`).
- Provider registries and one implementation each: OpenRouter (axios), Ollama embeddings (axios), Qdrant vector store (`.../providers/**`).
- Task-memory persistence with Qdrant similarity search; bypass memory and output filter models exist but their services are unwired (see below).
- Credentials vault (AES-256-GCM), CRUD + soft revoke + audit log, user-scoped queries (`src/services/credentials/**`).
- Browser pool/sessions, two engine implementations, scraping/search helpers, fingerprint generation (`src/services/browser/**`).
- BullMQ queue/worker bootstrap, DB-driven job config, reactive cron scheduler registration, Bull Board dashboard (`src/services/queue/**`, `src/index.ts`).
- MongoDB dual connections, model registration, seeds for roles/users/queue.

## Partial / defective

| Area | Actual state | Evidence |
|---|---|---|
| Persistent / monitoring tasks | **Planned only in code path:** `AgentJob` registered but never enqueued; condition block is a comment; no `mode`, `condition`, `monitoring`, or `condition_met` fields. | `ai/modules/agent/domain/job.agent.ts:30-48`, `.../tasks/domain/model.tasks.ts:18-68` |
| `research` graph | Registered and compiled, but never invoked. | `ai/modules/agent/domain/service.agent.ts:45-79` |
| Browser engines | Two engines launch; 3 of 9 generated fingerprint fields are applied on Firefox (the default engine) and 4 of 9 on Chromium. Each acquire overwrites the engine's browser reference; normal release only closes the page context, so browser processes can leak. `closeAll()` does not clear sessions. | `browser/modules/engines/implementations/*`, `.../pool/domain/service.pool.ts:65-126` |
| Proxy rotation | Rotator exists, but no source code populates or marks proxies; sessions always run proxy-less in practice. | `browser/modules/proxy/domain/service.proxy.ts:40-92` |
| Network blocking | Log processing exists; `shouldBlock()` is never used to abort requests. An independent Mongo-backed output filter is not consulted by the browser. | `browser/modules/network/domain/service.network.ts:44-110` |
| CAPTCHA | Contract + registry only; no solver implementation is registered. | `browser/modules/captcha/contract/*` |
| Scraper/search | `extractStructured` ignores selector; pagination helper unwired. Search is regex-based DuckDuckGo HTML scraping with debug `console.log`. | `browser/modules/scraper/domain/service.scraper.ts`, `.../search/domain/service.search.ts` |
| Auth node | Fetches a credential for audit, then discards plaintext; no actual site login. | `ai/modules/agent/modules/nodes/auth.node.ts:32-54` |
| Notification | Notify node logs only; no webhook/email/push. | `ai/modules/agent/modules/nodes/notify.node.ts` |
| Planner memory reuse | Cached paths collapse all steps to `browser` with empty params. | `.../planner/domain/service.planner.ts:49-63` |
| Queue HTTP API | Routers/controllers are empty; no endpoint for queue/job config. | `services/queue/modules/{queues,jobs}/api/*` |
| Cron scheduling | Seeded `log` job's `repeat` pattern is inert under BullMQ 6.3.9 (`queue.add()` ignores it; numeric job IDs fail the `upsertJob()` regex). No cron actually runs; job `configs.frequencies` is dead data. | `base.queue.ts:79-115`, `seeds/queue.seed.ts:37-42`, `bullmq/dist/cjs/classes/queue.js:152` |
| Provider seed | Stub — logs "skipped" despite providers existing. | `src/seeds/provider.seed.ts:2-8` |
| Knowledge services | Only `searchTaskMemory` and `saveTaskMemory` have callers; bypass selection/result recording and all three output-filter facade methods have none. `updateSuccessRate()` unused; memory save/search failures are silently logged. | `ai/modules/knowledge/domain/service.knowledge.ts:24-73`, `.../task/domain/service.taskmemory.ts:32-125` |
| Graph selection | `AgentService.resolveGraphName()` implemented but unused; `runTask()` hardcodes `browserAutomation`. | `ai/modules/agent/domain/service.agent.ts:31-52` |
| Task cancellation | `cancel()` does no existence check; running graphs can overwrite `cancelled`. `bullJobId`/`lastRunAt` are never written. | `.../tasks/domain/service.tasks.ts:75-82`, `.../agent/domain/service.agent.ts:45-79` |
| Auth responses/status codes | Sign-in returns a `.lean()` user containing the password hash and full role document. Malformed/expired JWT yields 500 (throw → global handler), not 403; sign-in validation yields 400. | `auth/api/controller.auth.ts:32-49`, `auth/shared/utils/jwt.utils.ts:41-44`, `shared/middlewares/error.middleware.ts:20-23` |
| Graceful shutdown | Does not close BullMQ workers, Redis clients, or browser sessions; DB disconnect is not awaited. | `src/index.ts:39-64` |
| Build output | `dist/` is a stale, untracked local artifact with two overlapping trees, lacking current routes/providers. | `dist/index.js`, `dist/api.js`, `backend/.gitignore:4` |
| Test suite | 9 of 38 unit tests fail against current source; two test files target removed APIs. | `docs/testing.md` |

## Planned / aspirational (not implemented)

From `backend/docs/ai-automations/overview/` and `/architecture/`, plus `.kiro/specs/`:

- Web dashboard, live graph view, knowledge map, monitoring view, settings UI.
- npm SDK distribution (`createAgent(...).router()/.dashboard()`).
- Prometheus `/metrics` and component-specific `/health/*` endpoints.
- Persistent scheduling node, canary/anomaly detection, condition evaluation.
- Community bypass profiles with signing/validation.
- KMS-backed key rotation, credential revocation terminating active sessions.
- Webhook/email notification channels.
- Pluggable search providers, full stealth fingerprint injection (WebGL/canvas/audio/WebRTC/TLS), CAPTCHA solvers.
- Property-based testing with `fast-check` (dependency absent).

## Documentation contradictions (source wins)

1. `POST /api/agent/tasks` creates only; execution requires `POST /tasks/:id/run` — older docs say create-and-run and accept `mode`/`condition`/`interval`.
2. `createInitialState` takes 3 args and has no `mode`; tests and older design docs expect 4 args with `mode`.
3. `routeAfterAnalysis` no longer exists; routing is private inside graph implementations with different semantics (`done → router`, not `__end__`). No `__FAIL__` terminal.
4. Docs describe one `graph.agent.ts` and a `scheduler.node.ts`; actual code uses `modules/graphs/` + `modules/nodes/` registry pattern, no scheduler.
5. Env names `QDRANT_URL`/`QDRANT_COLLECTION` in older architecture doc; actual `DEFAULT_VECTOR_STORE_URL`/`DEFAULT_VECTOR_STORE_COLLECTION`.
6. `@langchain/openai` cited in older docs; absent from `package.json`; OpenRouter uses axios.
7. Root README quick start references nonexistent `backend/.env.example`.
8. Queue docs claim mount-level auth on `/api/agent`; actual guard is per route. Docs claim `/api/agent/dashboard`; absent.
9. `.kiro/specs/**/tasks.md` mark everything `[x]` and claim 55/55 tests passing; current code contradicts both.
10. `/admin/bull` is unauthenticated; sign-in returns a user object containing the password hash.
11. Hardcoded Qdrant Cloud URL/key in an integration test — values intentionally omitted here.
12. Long-form vision docs contain internal duplication and `[Project Name TBD]` placeholders.

## Maintenance rule

Follow `docs/governance.md` for every code change. When a task changes behavior, update only the affected files in `docs/` plus this status table. Mark partial features accurately — do not upgrade a status unless source confirms it. Include the updated doc list (or an explicit "none needed" justification) in the task summary.
