# Implementation status and known drift

This file is the authority for "what actually works". `backend/docs/ai-automations/` and `.kiro/specs/` describe product intent and are partly stale. When code changes, update this file and the affected docs in this directory. The confirmed future state is [target-architecture.md](./target-architecture.md) — do not treat it as implemented; use it to guide changes and to update this file as the implementation advances.

Status legend: **Implemented** — present in source and wired into a live flow. **Partial** — code exists but incomplete/unwired/has known defects. **Planned** — described in vision/spec documents only.

## Implemented and wired

- Express server, middleware stack, health endpoints, JWT sign-in/verify, role middleware (`src/app.ts`, `src/api.ts`, `src/services/auth/**`).
- **Phase 1 P1-01:** Organization and Membership models + tenant types (`OrgRoleType`, `Permission`, `TenantContext`) registered on the `auth` connection; legacy global `User.role` deliberately preserved for P1-02 backfill (`auth/modules/{organizations,memberships}/domain/*`, `configs/db.config.ts:50-53`). No APIs or tenant middleware yet (P1-03/P1-04).
- **Phase 1 P1-02:** Default organization (env-configured slug/name) and one active membership per existing user backfilled idempotently at startup from the legacy global role (`owner→owner`, `admin→admin`, `user→member`, unknown→`viewer`); role-based permission sets assigned; legacy `User.role` still preserved (`seeds/tenant.seed.ts`, `seeds/init.seed.ts`, `auth/modules/organizations/shared/utils/tenant.utils.ts`, `configs/env.config.ts`). On each boot the seed now reconciles stale `permissions[]` to the stored role's canonical set and promotes the oldest active member to Owner if the org has none. Legacy records were backfilled with `orgId` in P1-06.
- **Phase 1 P1-03:** Sign-in resolves the active organization from the user's oldest active membership, returns sanitized `{id, email}` user + `{id, slug, name, role, permissions, status}` org summary, and issues a 24 h JWT `{id, orgId, orgSlug}` (no role/permission claims). Malformed/expired JWTs now return 403 instead of 500 (`tests/unit/auth-jwt.test.ts`, `tests/unit/auth-signin.test.ts`).
- **Phase 1 P1-04:** `tenantMiddleware` on all protected routes resolves/validates the active membership + org from MongoDB per request, verifies the token `orgSlug`, enforces DB-backed route permissions, and sets `req.tenant` (`TenantContext`); `req.authClaims` carries token claims (`tests/unit/tenant-middleware.test.ts`). The legacy role hierarchy check was removed in P1-11.
- **Phase 1 P1-05:** `GET /api/auth/me` and `POST /api/auth/switch-org`; switch-org reissues a JWT for any active membership (`tests/unit/auth-org-switch.test.ts`).
- **Phase 1 P1-06:** `AgentTask`, `Credential`, `CredentialAuditLog` schemas and all their service queries are org-scoped (`orgId` + `userId`); legacy records are backfilled to the default org at startup; `AgentState` and browser sessions now carry `orgId`, and controllers pass `req.tenant.orgId`. Unit-tested (`tests/unit/tenant-scoping.test.ts`).
- **Phase 1 P1-07:** Agent and credentials controllers read `req.tenant.orgId` for all scoped service calls; auth `me`/`switch-org` intentionally use identity-level `req.user`.
- **Phase 1 P1-08:** Canonical org-role permission matrix and named route permission sets in `auth/api/constants.auth.ts`; agent/credentials routes use named guards; matrix consistency unit-tested (`tests/unit/rbac-matrix.test.ts`).
- **Phase 1 P1-09:** Org-scoped Redis quota leases via Lua (atomic expiry cleanup + ZCARD count + idempotent reservation + once-only daily usage); heartbeat/release/janitor helpers; fail-closed `QUOTA_UNAVAILABLE` (503) on Redis errors; run admission wired into `POST /agent/tasks/:id/run` using `req.tenant.quota` defaults (`services/quotas/domain/service.quotas.ts`, `tests/unit/quota-service.test.ts`). Lease reconciliation against authoritative Run state is wired into startup in Phase 2.
- **Phase 1 P1-10:** `/api/organizations/members` CRUD + ownership transfer with atomic last-owner protection via MongoDB transactions (`tests/unit/membership-management.test.ts`). Requires a MongoDB replica set for transactions; standalone deployments will fail these operations.
- **Phase 1 P1-12:** Verification suites for token claims, role matrix, route permissions, and owner-only transfer (`tests/unit/phase1-verification.test.ts`). The two stale test files were updated to exercise production routing/state code; the full unit suite now passes (129 tests).
- **Phase 1 P1-11:** Legacy global `Role` removed — `User.role`, `Role` model registration, role seed, and role hierarchy check are gone; `authMiddleware()` now validates identity only and `tenantMiddleware` is the sole authorization source. Deprecated role module files are no-op historical markers. New users receive `viewer` until an Owner assigns a role.
- **Phase 2 (core):** Automation/Version/Run/Attempt/Step/Evidence/Result models, org-scoped CRUD with immutable versions and publishing, guarded run transitions, idempotent run creation, fail-closed quota admission, dedicated BullMQ `runs` queue with a worker, one-graph `RunRunner`, step/evidence persistence, explicit `verifyOutcome()` verdicts, cancellation protection, boot-time stale-run/lease reconciliation, and unit tests (`services/automation/**`, `tests/unit/phase2-automation.test.ts`). The evidence viewer and authenticated-login integration were completed in Phases 3–4.
- **Phase 7 (core):** `VerifiedPattern` records only completed+verified Run plans with org/user scope and provenance (run/version IDs); Qdrant payload/search filters include `orgId`; the planner reuses full verified steps (node/action/params) instead of collapsing them, and the analyser no longer saves unverified success-rate-1.0 memories (`services/ai/modules/knowledge/memory/verified/**`, `tests/unit/phase7-verified-memory.test.ts`).
- **Phase 6 (core):** MongoDB-owned `Schedule` definitions with `upsertJobScheduler` reconstruction, overlap/dedupe-safe dispatch into the same Run engine, monitoring condition evaluation with a no-baseline guard, dashboard inbox, and signed webhooks with retry/delivery records (`services/scheduling/**`, `services/notifications/**`, `tests/unit/phase6-scheduling.test.ts`).
- **Phase 5 (core):** Chromium is the default engine with a reused worker-level browser process and isolated per-run contexts; sessions carry org/user/run ownership, sliding TTL, sweep and run-level cleanup; fingerprints are stable per identity profile; jittered pacing/backoff, shared challenge detection → `waiting_for_user`, and base64 screenshot evidence are wired (`services/browser/**`, `tests/unit/phase5-browser-infrastructure.test.ts`).
- **Phase 4 (core):** `loginConfig` is stored in immutable automation versions with selectors and a credential reference only; `AuthFlowService` validates domain ownership, decrypts just in time (audited), injects into a scoped browser context, verifies post-login state, redacts secrets from errors, and maps access challenges / failed verification to `waiting_for_user`. Credentials now support an optional username; the create-audit argument bug was fixed (`services/automation/domain/service.auth.ts`, `services/credentials/**`, `tests/unit/phase4-authenticated-automation.test.ts`).
- **Phase 3 (core):** `GET /api/organizations/usage` exposes quota config/status and run counts; `GET /dashboard` serves a tabbed cards client (Overview, Automations, Runs, Schedules, Inbox, Members) with quota tiles/meters and a structured run-detail panel (steps table, screenshot thumbnails, readable evidence/result), backed exclusively by the API (`services/dashboard/**`, `auth/modules/organizations/api/**`). No separate frontend build exists.
- Agent task CRUD with explicit run endpoint; task records store plan/result/execution path/network log (`src/services/ai/modules/agent/api/**`, `.../tasks/domain/**`).
- Two registered LangGraph graphs; browserAutomation is the one actually invoked (`.../graphs/implementations/**`).
- Planner/analyser loop with configured retry/replan limits (escalation works: at the retry limit the analyser returns `replan` and the graph routes to planner); LLM-generated plans and results (`.../planner/**`, `.../analyser/**`).
- Provider registries and one implementation each: OpenRouter (axios), Ollama embeddings (axios), Qdrant vector store (`.../providers/**`).
- Verified-pattern memory persistence with Qdrant similarity search; legacy task memory, bypass memory and output filter services are unwired (see below).
- Credentials vault (AES-256-GCM), CRUD + soft revoke + audit log, user-scoped queries (`src/services/credentials/**`).
- Browser pool/sessions, two engine implementations, scraping/search helpers, fingerprint generation (`src/services/browser/**`).
- BullMQ queue/worker bootstrap, DB-driven job config, Bull Board dashboard, plus the dedicated run/schedule queues (`src/services/queue/**`, `src/services/automation/domain/queue.run.ts`, `src/services/scheduling/domain/service.dispatcher.ts`).
- MongoDB dual connections, model registration, seeds for roles/users/queue.

## Partial / defective

| Area | Actual state | Evidence |
|---|---|---|
| Legacy persistent / monitoring tasks | The old `AgentJob`/`AgentTask` monitoring path is still unwired; recurring monitoring now uses Phase 6 `Schedule` + `Run`. | `ai/modules/agent/domain/job.agent.ts`, `scheduling/**` |
| `research` graph | Registered and compiled, but never invoked. | `ai/modules/agent/domain/service.agent.ts:45-79` |
| Browser engines (remaining gaps) | Chromium is now default and reuses its browser process; Firefox still launches per acquire. Only 4 of 9 fingerprint fields are applied in Chromium; canvas/WebGL/audio fields are generated but unused. | `browser/modules/engines/implementations/*` |
| Proxy rotation | Rotator exists, but no source code populates or marks proxies; sessions always run proxy-less in practice. | `browser/modules/proxy/domain/service.proxy.ts:40-92` |
| Network blocking | Log processing exists; `shouldBlock()` is never used to abort requests. An independent Mongo-backed output filter is not consulted by the browser. | `browser/modules/network/domain/service.network.ts:44-110` |
| CAPTCHA | Contract + registry only; no solver implementation is registered. | `browser/modules/captcha/contract/*` |
| Scraper/search | `extractStructured` ignores selector; pagination helper unwired. Search is regex-based DuckDuckGo HTML scraping with debug `console.log`. | `browser/modules/scraper/domain/service.scraper.ts`, `.../search/domain/service.search.ts` |
| Auth node (remaining gap) | Real login runs via `AuthFlowService` in a run-scoped session reused by later steps; no CAPTCHA solver is registered, so challenges end in `waiting_for_user`. | `ai/modules/agent/modules/nodes/auth.node.ts`, `automation/domain/service.auth.ts` |
| Notification channels (remaining gaps) | Dashboard inbox + signed webhooks are wired; email/push and webhook secret rotation are not implemented. The legacy `notify` graph node still only logs. | `notifications/**`, `ai/modules/agent/modules/nodes/notify.node.ts` |
| Verified-memory coverage | Only completed+verified Runs teach the planner; site compatibility, selector observations and failure patterns are not yet captured. | `knowledge/memory/verified/**`, `planner/domain/service.planner.ts` |
| Queue HTTP API | Routers/controllers are empty; no endpoint for queue/job config. | `services/queue/modules/{queues,jobs}/api/*` |
| Phase 2 verification depth | `verifyOutcome()` checks result/steps/evidence, but the graph still synthesizes its result via an LLM; no independent business-rule verifier. Screenshots and challenge detection are wired; `waiting_for_user` is produced by `ACCESS_CHALLENGE`/`LOGIN_VERIFICATION_FAILED`. | `automation/domain/service.runner.ts`, `ai/modules/analyser/**` |
| Cron scheduling | Seeded `log` job's `repeat` pattern is inert under BullMQ 6.3.9 (`queue.add()` ignores it; numeric job IDs fail the `upsertJob()` regex). No cron actually runs; job `configs.frequencies` is dead data. | `base.queue.ts:79-115`, `seeds/queue.seed.ts:37-42`, `bullmq/dist/cjs/classes/queue.js:152` |
| Provider seed | Stub — logs "skipped" despite providers existing. | `src/seeds/provider.seed.ts:2-8` |
| Legacy knowledge services | `VerifiedMemoryService` now backs planner reuse; legacy `TaskMemory`, bypass-memory and output-filter services have no callers. `updateSuccessRate()` unused; memory failures are logged and treated as misses. | `ai/modules/knowledge/domain/service.knowledge.ts`, `.../task/domain/service.taskmemory.ts` |
| Graph selection | `AgentService.resolveGraphName()` implemented but unused; `runTask()` hardcodes `browserAutomation`. | `ai/modules/agent/domain/service.agent.ts:31-52` |
| Task cancellation | `cancel()` does no existence check; running graphs can overwrite `cancelled`. `bullJobId`/`lastRunAt` are never written. | `.../tasks/domain/service.tasks.ts:75-82`, `.../agent/domain/service.agent.ts:45-79` |
| Sign-in without active org | P1-03 resolves the oldest active membership in an active org; users whose backfill produced no active org (e.g. created after seed) cannot sign in until P1-10 membership creation or a later seed run. | `auth/domain/service.auth.ts`, `seeds/tenant.seed.ts` |
| Global roles | Removed in P1-11; the deprecated role module files are no-op markers, not wired into bootstrap or auth. | `seeds/role.seed.ts`, `auth/modules/roles/domain/*` |
| Graceful shutdown (remaining gaps) | Run/schedule workers and browser sessions are closed and DB disconnect is awaited; legacy DB-driven queues and Redis clients are still not closed. | `src/index.ts` |
| Build output | `dist/` is a stale, untracked local artifact with two overlapping trees, lacking current routes/providers. | `dist/index.js`, `dist/api.js`, `backend/.gitignore:4` |
| Dashboard depth | Tabbed cards client with formatted run detail; no rich graph view, knowledge map, monitoring view or settings UI. | `services/dashboard/api/page.dashboard.ts` |
| Cyclic-dependency check | `npm run check:cycles` crashes inside `madge`/`typescript-estree` before reporting anything (installed TypeScript incompatibility); see [testing.md](./testing.md). | `package.json`, `docs/testing.md` |

## Planned / aspirational (not implemented)

From `backend/docs/ai-automations/overview/` and `/architecture/`, plus `.kiro/specs/`:

- Live graph view, knowledge map, settings UI beyond the minimal dashboard.
- npm SDK distribution (`createAgent(...).router()/.dashboard()`).
- Prometheus `/metrics` and component-specific `/health/*` endpoints.
- Canary/anomaly detection beyond the basic condition operators.
- Community bypass profiles with signing/validation.
- KMS-backed key rotation, credential revocation terminating active sessions.
- Email/push notification channels and webhook secret rotation.
- Pluggable search providers, full stealth fingerprint injection (WebGL/canvas/audio/WebRTC/TLS), CAPTCHA solvers.
- Property-based testing with `fast-check` (dependency absent).

## Documentation contradictions (source wins)

1. `POST /api/agent/tasks` creates only; execution requires `POST /tasks/:id/run` — older docs say create-and-run and accept `mode`/`condition`/`interval`.
2. `createInitialState(taskId, userId, prompt, orgId?, loginConfig?)` has no `mode`; older design docs expect a 4th `mode` arg.
3. Routing lives in `graphs/shared/routing.graph.ts` (`routeAfterAnalysis`, `routeFromRouter`) used by both graphs; `done → router`, not `__end__`. No `__FAIL__` terminal.
4. Docs describe one `graph.agent.ts` and a `scheduler.node.ts`; actual code uses `modules/graphs/` + `modules/nodes/` registry pattern, no scheduler.
5. Env names `QDRANT_URL`/`QDRANT_COLLECTION` in older architecture doc; actual `DEFAULT_VECTOR_STORE_URL`/`DEFAULT_VECTOR_STORE_COLLECTION`.
6. `@langchain/openai` cited in older docs; absent from `package.json`; OpenRouter uses axios.
7. Root README quick start references nonexistent `backend/.env.example`.
8. Queue docs claim mount-level auth on `/api/agent`; actual guard is per route. Docs claim `/api/agent/dashboard`; absent.
9. `.kiro/specs/**/tasks.md` mark everything `[x]` and claim 55/55 tests passing; current code contradicts both.
10. `/admin/bull` is unauthenticated; sign-in no longer returns the password hash (fixed in P1-03).
11. Hardcoded Qdrant Cloud URL/key in an integration test — values intentionally omitted here.
12. Long-form vision docs contain internal duplication and `[Project Name TBD]` placeholders.

## Maintenance rule

Follow `docs/governance.md` for every code change. When a task changes behavior, update only the affected files in `docs/` plus this status table. Mark partial features accurately — do not upgrade a status unless source confirms it. Include the updated doc list (or an explicit "none needed" justification) in the task summary.
