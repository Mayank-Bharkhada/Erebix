# Workflows and business logic (as implemented)

## Agent task lifecycle

1. `POST /api/agent/tasks` creates an `AgentTask` with status `planning` (`ai/modules/agent/api/controller.agent.ts:30-40`).
2. `POST /api/agent/tasks/:id/run` verifies ownership and calls `AgentService.runTask()` without awaiting (`controller.agent.ts:43-57`).
3. `runTask()` sets `executing`, resolves the `browserAutomation` graph, invokes it, and persists status (`completed`/`failed`) plus plan, result, execution path, network log, and counters (`ai/modules/agent/domain/service.agent.ts:45-79`). On an `error` in the final state, only the error/result/status fields are written; plan and network log are persisted only on the success path. It does **not** invoke the `research` graph — `AgentService.resolveGraphName()` exists (`service.agent.ts:31-41`) but has no callers. Concurrent `/run` calls for one task are not locked and can overwrite each other's final status.
4. Results are read back through `GET /api/agent/tasks/:id`. The `notify` node only writes a server log (`ai/modules/agent/modules/nodes/notify.node.ts:19-28`) — no email/webhook/push delivery exists.

## Durable automation lifecycle (Phase 2)

`POST /api/automations/:id/runs` creates a `Run` pinned to an immutable `AutomationVersion`. `POST /api/automations/runs/:id/start` admits it against the org quota (fail-closed on Redis errors) and enqueues `runs/execute-run` with `jobId = runId`; the worker calls `RunRunner.execute()` (`services/automation/domain/service.runner.ts`).

1. Guarded transitions `queued → planning → executing` (each a filtered `findOneAndUpdate`); a second worker cannot re-claim the run.
2. One `RunAttempt` is opened with retry-safe numbering; a 60 s quota heartbeat keeps the lease alive.
3. The single `browserAutomation` graph is invoked with the immutable version's `instructions` as its prompt.
4. Steps are derived from the graph plan/path and persisted, then evidence from `scrapedData`, `searchResults` and `networkLog` is persisted.
5. `verifyOutcome()` decides `verified | partial | unverified`: no error + non-empty result + at least one completed step + evidence yields `verified`; missing evidence yields `partial`; no result/steps or any error yields `unverified`. Explicit `verification` fields in the result are honoured. If the graph ends without an LLM-synthesized result but scraped/search data exist, the runner stores that data as an explicit `partial` result so useful work is not reported as a failed empty run.
6. A `Result` is stored and the run transitions to `completed | partial | failed`. A run is never completed merely because the graph ended.
7. The quota lease is released in `finally`. Cancellation is guarded: a terminal `cancelled` run cannot be overwritten by the runner's final transition.

The legacy `/api/agent/tasks` flow in the next section is unchanged and remains an earlier execution path; new work should use Automations/Runs. Startup runs `RunRunner.reconcileAfterRestart()` to release leases for terminal runs and recover runs that were in-flight before a crash.

## Graphs and routing

Two graphs registered by `GraphRegistry` (`ai/modules/agent/modules/graphs/contract/registry.graph.ts:21-35`):

| Graph | Nodes | Source |
|---|---|---|
| `browserAutomation` | planner, router, browser, scraper, auth, search, notify, analyser | `.../implementations/browserAutomation.graph.ts:59-87` |
| `research` | planner, router, search, scraper, notify, analyser | `.../implementations/research.graph.ts:57-82` |

Flow: `START → planner → router → (execution node | END)`; each execution node goes to `analyser`, which conditionally returns to router, planner, or END. Routing is shared in pure functions `routeAfterAnalysis()` / `routeFromRouter()` (`graphs/shared/routing.graph.ts`) used by both graphs. `done` from analyser routes to `router` (not directly to END); router ends when no steps remain or `currentNode === "__end__"`.

Execution nodes (`ai/modules/agent/modules/nodes/`): `browser` (navigate/click/fill; `open` is accepted as an alias for `navigate` because LLM plans commonly emit it; a failed `click` retries with simple `a`/`button`/`a, button` fallbacks when a plan invents a class selector such as `a.learn-more`; session acquired/released in `finally`; defaults to hostname `example.com` when a step has no `url` and silently does nothing for unsupported actions, still recording the step), `scraper` (inline body text/links via `context.evaluate`; also defaults to `example.com`), `search` (query from step params or prompt), `auth` (Phase 4: runs user-configured login via `AuthFlowService`), `notify` (writes the entire serialized result to a server log).

### Authenticated automation (Phase 4)

`AutomationVersion.loginConfig` holds only selectors and a `credentialRef`. `RunRunner` passes that redacted config into `AgentState.loginConfig`; the LLM never sees credential values. The `auth` node acquires a run-scoped browser context for the login domain and calls `AuthFlowService.login()`:

1. Validate that `loginUrl` is on the configured website domain (exact host or subdomain) and that username/password/submit selectors plus `credentialRef` exist.
2. Navigate, then detect access-challenge markers in the page text before and after submission.
3. Decrypt **just in time** via `CredentialsService.getCredentialForLogin()` (which writes the audited `read` entry), fill username/password and configured extra steps, submit.
4. Require a configured post-login selector and assert its presence; injection errors are scrubbed of credential values.
5. Release the browser context in `finally`.

`ACCESS_CHALLENGE` and `LOGIN_VERIFICATION_FAILED` errors map to the `waiting_for_user` Run terminal state via `isInterventionRequired()`; they are never recorded as successful logins. The legacy auth node behavior (fetch-and-discard plaintext) is gone.

## Planner and analyser

- Planner (`ai/modules/agent/modules/planner/domain/service.planner.ts`): embeds the prompt, searches task memory (similarity threshold 0.92); on a hit with success rate > 0.7, every cached path string (recorded as `node:action`, e.g. `browser:navigate`) becomes a `{node:"browser", action, params:{}}` step, and `executionPath`/`currentStepIndex` are reset while retry/replan counters and any existing `error` are carried over. Otherwise calls LLM `generateStructured` with `TaskPlanSchema` (`steps[]`, optional `condition` — persisted with the plan but never evaluated anywhere). The prompt restricts actions to those nodes implement (`browser: navigate|click|fill`, `scraper: extract`, `search: query`, `auth: login`, `notify: log`) and asks for simple selectors (`a`, `button`, `input[name=...]`) rather than invented class names. LLM failure returns `{error, analysisResult:"done"}`; because the analyser treats any `error` as immediate `done`, a failed plan ends the task rather than replanning. A memory-cache miss is indistinguishable from a Qdrant/Mongo outage: `TaskMemoryService.search` returns `null` on any failure (`service.taskmemory.ts:71-103`).
- Analyser (`.../analyser/domain/service.analyser.ts:28-104`): LLM output is lowercased and checked with `includes("replan")`, then `includes("retry")`; **anything else defaults to `done`**. Retry escalates to `replan` at `AGENT_MAX_RETRIES`; replan sets an error and `done` at `AGENT_MAX_REPLANS`. On `done` it synthesizes a result via a second LLM call, falls back to raw data if that call fails, and saves task memory with success rate fixed at `1.0`. `saveTaskMemory` catches and logs all of its own failures, so no error reaches the analyser (`service.taskmemory.ts:32-67`).

## Provider registries

AI providers (LLM, embeddings, vector store) and graphs use Map-based registries with `register`/`resolve` and self-register via side-effect imports: `backend/src/index.ts:22-25` imports the three AI providers; `ai/modules/agent/domain/service.agent.ts:10-12` imports both graphs. `resolve()` throws on unknown names. CAPTCHA has the same registry shape but no implementation is registered. Job and queue "registries" are different: `JobRegistry` is a switch in a constructor (`services/queue/modules/jobs/contract/registry.job.ts:24-37`) and `QueueRegistry` instantiates queues imperatively (`services/queue/shared/base/registry.queue.ts:30-36`). Only one implementation exists per AI provider: `openrouter`, `ollama`, `qdrant`. The `research` graph is registered but never invoked; `AgentJob` ("agent-task") is registered but never enqueued.

Provider specifics: OpenRouter hardcodes its base URL and reads `DEFAULT_LLM_API_KEY`/`DEFAULT_LLM_MODEL` (ignoring `DEFAULT_LLM_URL`); Ollama reads `DEFAULT_EMBEDDINGS_URL`/`API_KEY`/`MODEL` and implements batching as `Promise.all` of single embeds; Qdrant registration catches constructor errors and only logs a warning, leaving `resolve()` to throw later (`qdrant.vectorstore.ts:127-137`). `generateStructured` is prompt-based (JSON-schema hint, strip code fences, `JSON.parse`, Zod `safeParse`), not native tool calling (`openrouter.llm.ts:62-103`).

## Browser workflow

**Phase 5 state:** Chromium is the default engine. `ChromiumEngine` keeps one worker-level browser process (relaunched only on proxy change) and creates a fresh isolated context per run; Firefox retains the older per-acquire process behavior. `BrowserPoolService.acquireSession()` accepts `{runId, reuseSessionId}` and reuses a context only when org+user+run ownership matches. `SessionManager` enforces org/user ownership, 15-minute sliding TTL, `listByRun()`, `sweepExpired()` (a 60 s startup interval) and `clear()` at shutdown. `RunRunner` releases all of a run's sessions in `finally`. Fingerprints are stable per `orgId:userId:domain` identity profile, the Chromium context applies `platform`, and browser actions use jittered pacing and bounded backoff. Access challenges are detected in a shared `challenge` module and produce `ACCESS_CHALLENGE` → `waiting_for_user`; screenshots are captured as base64 step evidence.

`BrowserService` facade (`services/browser/domain/service.browser.ts`) delegates to pool, scraper, search, CAPTCHA registry (`resolveCaptchaSolver()` has no callers), and run-level session release. The pool is a singleton over **one** engine instance: it caps contexts at `BROWSER_POOL_SIZE` and enforces a hardcoded 3-sessions-per-domain limit. Remaining gaps: Firefox still launches a browser per acquire; only viewport/locale/timezone/userAgent and `platform` are applied in Chromium (`canvasNoise`, `webglVendor`, `webglRenderer`, `audioContextSeed` are generated but not injected); `ProxyRotator.selectForDomain()` has no code populating proxies or recording failures, so sessions still run proxy-less; the network block list has no aborting interceptor; no CAPTCHA solver is registered.

The proxy rotator, network block list interceptor, CAPTCHA registry, and scraper pagination helper exist but are not wired into the live agent flow — see [status.md](./status.md).

## Queue and jobs

- `initQueue()` loads active **queues** (`status:"active"`) and all their populated jobs — job status is *not* filtered here — and calls `queue.add()` for each configured job. All errors are caught and logged (`services/queue/init.queue.ts:25-56`). Workers run with concurrency 1 and a 24 h lock (`base.queue.ts:26-37`). `QueueRegistry.addQueue()` throws on duplicate queue names (`registry.queue.ts:30-36`).
- `BaseQueue.process()` re-reads the job config from MongoDB, skips jobs with `status !== "active"`, calls `upsertJob()`, then dispatches to `JobRegistry` (`base.queue.ts:40-71`). Unknown job names produce no implementation and the worker silently no-ops via `currentJobToProcess?.process(...)`. The layer uses raw `console.log`/`console.error`, not the project `Logger`.
- **Cron is effectively not established.** `upsertJob()` only calls `queue.upsertJobScheduler()` when the job ID matches `/^repeat:[a-zA-Z0-9]+:\d+$/` (`base.queue.ts:79-115`). With BullMQ 6.3.9, `queue.add()` ignores `repeat` options and creates one-off jobs with numeric IDs (`node_modules/bullmq/dist/cjs/classes/queue.js:152`, `commands/addStandardJob-9.lua:87`), so the seeded `log` job's `*/1 * * * *` pattern never becomes a scheduler. Even for valid scheduler jobs, scheduling is refreshed only after a job starts, not proactively on config changes.
- Only `agent-task` has a registered implementation (`jobs/contract/registry.job.ts:24-37`); the seeded `log` job has none. `configs.frequencies` is stored in job documents but has no consumers — `frequency.helper.ts` is unused.
- `AgentJob.process()` calls `runTask()`; its monitoring-condition block is a comment only (`ai/modules/agent/domain/job.agent.ts:30-48`). No code enqueues this job from the agent service. Cancel only sets task status `cancelled`, with no existence check and no ability to stop a running graph.

## Scheduling, monitoring and notifications (Phase 6)

`Schedule` documents in MongoDB are authoritative. On boot, `ScheduleDispatcher.syncFromMongo()` calls `upsertJobScheduler()` for every enabled schedule (interval `every` or cron `pattern`/`tz`), rebuilding BullMQ state after Redis recovery. A dispatch job:

1. Re-reads and validates the schedule (org, enabled status).
2. Enforces `overlapPolicy` by checking active Runs for the same schedule (`skip` by default).
3. Calls `claimDispatch()` — an atomic `lastRunKey` update keyed by `schedule:<id>:<scheduledFor>` rejects duplicate deliveries.
4. Creates a Run pinned to the schedule's version (`trigger:"scheduled"`, same idempotency key), admits it via org quotas (fail-closed), and enqueues it on the run queue.
5. Advances `nextRunAt` for interval schedules; cron schedules are advanced by BullMQ.

When a Run reaches a terminal state, `NotificationService.handleRunOutcome()` creates one `NotificationRecord` (`run.completed|failed|partial|waiting_for_user`), then for scheduled runs compares the result with the previous successful output of the same schedule using a `MonitoringCondition` (`changed|equals|not_equals|gt|lt|contains` on an optional dot-path field). No baseline means no `changed` alert, so first runs never produce false positives. A triggered condition creates a `condition.triggered` record; the result hash is stored on the Schedule. Delivery to org webhook endpoints is signed HMAC-SHA256 (`sha256=` over `timestamp.payload`), retried up to three times with bounded backoff, recorded in `WebhookDelivery`, and never affects the Run outcome. The dashboard inbox lists and marks records read.

## Knowledge layer

**Phase 7 (active path):** `VerifiedMemoryService` writes a `VerifiedPattern` only when `RunRunner` has a `verified` outcome; the plan (full node/action/params), provenance (run/automation/version IDs) and org/user scope are stored. Qdrant payloads and searches include `orgId` + `userId`. The planner embeds the prompt, searches verified patterns at threshold 0.92 and, on a hit, reuses the complete plan; on a miss or any memory error it falls back to LLM planning. The analyser no longer saves unverified `successRate: 1.0` memories. Failures never block a Run: memory errors are logged and treated as misses.

The legacy `KnowledgeService` facade (`ai/modules/knowledge/domain/service.knowledge.ts`) and `TaskMemoryService` have no callers now; `selectBypassTechnique`, `recordBypassResult`, `getNetworkBlockList`, `processNetworkLog`, and `confirmBlock` also have none. Bypass memory ranks techniques by success rate, excluding degrading ones below 0.3. The Mongo-backed output filter increments an unused-run counter per log entry and auto-confirms at 5, but nothing wires it. The browser has a separate in-memory network block list (7 seeded confirmed patterns): its `shouldBlock()` has no callers, so requests are never aborted. `NetworkRequest.usedByNode` and `proxyUsed` are never populated by either engine.
