# Tasks: AI Web Agent Platform

## Phase 1: Shared Infrastructure

- [x] 1.1 Extend `env.config.ts` Zod schema with all new env vars (`BROWSER_ENGINE`, `BROWSER_POOL_SIZE`, `CREDENTIAL_ENCRYPTION_KEY`, `DEFAULT_LLM_PROVIDER`, `DEFAULT_LLM_API_KEY`, `DEFAULT_LLM_MODEL`, `DEFAULT_EMBEDDINGS_PROVIDER`, `DEFAULT_EMBEDDINGS_MODEL`, `DEFAULT_EMBEDDINGS_URL`, `DEFAULT_VECTOR_STORE_PROVIDER`, `DEFAULT_VECTOR_STORE_URL`, `DEFAULT_VECTOR_STORE_COLLECTION`, `AGENT_MAX_RETRIES`, `AGENT_MAX_REPLANS`), extend `SERVICE_NAME` enum, and add typed namespace exports (`envConfig.browser`, `envConfig.credentials`, `envConfig.agent`, `envConfig.providers`). `envConfig.providers.vectorStore` exposes `{ provider, url, collection }` in provider-agnostic naming — each vector store implementation reads from these shared fields.
  - Requirements: 1.1.1, 1.1.2, 1.1.3, 1.1.4, 1.1.5, 1.1.6, 1.2.1, 1.2.2, 1.2.3, 1.2.4

## Phase 2: AI Providers

- [x] 2.1 Create `src/services/ai/modules/providers/llm/interface.llm.ts` — define `ILLMProvider` interface with `generate()` and `generateStructured<T>()` methods
  - Requirements: 2.1.1

- [x] 2.2 Create `src/services/ai/modules/providers/llm/registry.llm.ts` — `LLMRegistry` class with `register()` and `resolve()` methods; `resolve()` throws on unknown provider name
  - Requirements: 2.1.2, 2.1.3

- [x] 2.3 Create `src/services/ai/modules/providers/llm/implementations/openrouter.llm.ts` — `OpenRouterLLM` implements `ILLMProvider`; `generateStructured()` validates response against Zod schema; auto-registered under `'openrouter'`
  - Requirements: 2.1.4, 2.1.5, 2.1.6

- [x] 2.4 Create `src/services/ai/modules/providers/embeddings/interface.embeddings.ts` and `registry.embeddings.ts` — `IEmbeddingsProvider` interface + `EmbeddingsRegistry`
  - Requirements: 2.2.1, 2.2.2

- [x] 2.5 Create `src/services/ai/modules/providers/embeddings/implementations/ollama.embeddings.ts` — `OllamaEmbeddings` implements `IEmbeddingsProvider`; configured from `DEFAULT_EMBEDDINGS_URL` + `DEFAULT_EMBEDDINGS_MODEL`; auto-registered under `'ollama'`
  - Requirements: 2.2.3, 2.2.4, 2.2.5

- [x] 2.6 Create `src/services/ai/modules/providers/vectorstore/types.vectorstore.ts`, `base.vectorstore.ts`, and `registry.vectorstore.ts` — `BaseVectorStoreProvider` abstract class + `VectorStoreRegistry`
  - Requirements: 2.3.1, 2.3.2

- [x] 2.7 Create `src/services/ai/modules/providers/vectorstore/implementations/qdrant.vectorstore.ts` — `QdrantVectorStore` extends `BaseVectorStoreProvider`; constructs its own `QdrantClient` internally using `envConfig.providers.vectorStore.url` and `envConfig.providers.vectorStore.collection` (no shared singleton); connection errors on init log a warning but do not crash non-AI services; wraps all Qdrant errors as `VectorStoreError`; auto-registered under `'qdrant'`
  - Requirements: 1.2.3, 1.2.4, 2.3.3, 2.3.4, 2.3.5, 2.3.6

- [x] 2.8 Create `src/services/ai/shared/types/types.ai.ts` — all shared AI types: `AgentState`, `TaskPlan`, `PlanStep`, `NetworkRequest`, `SearchResult`, `VectorSearchResult`, `LLMOptions`
  - (supports all subsequent phases)

## Phase 3: Credentials Service

- [ ] 3.1 Create `src/services/credentials/modules/vault/service.vault.ts` — `VaultModule` with AES-256-GCM `encrypt()` and `decrypt()`; key from `envConfig.credentials.encryptionKey`; plaintext never logged
  - Requirements: 3.1.1, 3.1.2, 3.1.3, 3.1.4, 3.1.5

- [ ] 3.2 Create `src/services/credentials/shared/types/types.credentials.ts` and Mongoose model `src/services/credentials/modules/vault/model.credential.ts` — `ICredential` schema with all fields; all queries enforce `{ userId }` filter
  - Requirements: 3.2.1, 3.2.2

- [ ] 3.3 Create `src/services/credentials/service.credentials.ts` — CRUD operations: `create()` encrypts value, `getCredential()` decrypts in-memory only, `update()` re-encrypts with new IV, `revoke()` sets `revokedAt`, `list()` returns metadata only (no values)
  - Requirements: 3.2.3, 3.2.4, 3.2.5, 3.2.6, 3.2.7

- [ ] 3.4 Create credential audit log model (`model.auditlog.ts`) and wire audit writes into `CredentialsService` for all access events (create/read/update/revoke)
  - Requirements: 3.4.1, 3.4.2, 3.4.3, 3.4.4

- [ ] 3.5 Create `router.credentials.ts`, `controller.credentials.ts`, `schema.credentials.ts` — all four REST endpoints (POST/GET/PUT/DELETE), `authMiddleware('user')`, `RequestHandler.wrap()`, `ResponseHandler` responses
  - Requirements: 3.3.1, 3.3.2, 3.3.3, 3.3.4, 3.3.5, 3.3.6, 3.3.7

## Phase 4: Browser Service

- [ ] 4.1 Create `src/services/browser/modules/engines/interface.engine.ts` — `IBrowserEngine` and `IBrowserContext` interfaces with all required methods
  - Requirements: 4.1.1, 4.1.2

- [ ] 4.2 Create `src/services/browser/modules/engines/firefox.engine.ts` — `FirefoxEngine` implements `IBrowserEngine` using `camoufox-js`; applies fingerprint at C++ level; wraps Python errors as `BrowserEngineError`
  - Requirements: 4.1.3, 4.1.7

- [ ] 4.3 Create `src/services/browser/modules/engines/chromium.engine.ts` — `ChromiumEngine` implements `IBrowserEngine` using `playwright-extra` + `puppeteer-extra-plugin-stealth`
  - Requirements: 4.1.4

- [ ] 4.4 Create engine factory that reads `envConfig.browser.engine` and returns the correct `IBrowserEngine` implementation; ensure both engines accept identical `EngineOptions`
  - Requirements: 4.1.5, 4.1.6

- [ ] 4.5 Create `src/services/browser/modules/fingerprint/service.fingerprint.ts` — `FingerprintService.generate(domain)` returns full `BrowserFingerprint`; timezone matches proxy geo; canvas noise random per session; webgl from realistic distribution
  - Requirements: 4.4.1, 4.4.2, 4.4.3, 4.4.4, 4.4.5

- [ ] 4.6 Create `src/services/browser/modules/proxy/service.proxy.ts` — `ProxyRotator` with `selectForDomain()`, `markFailed()`, failure-aware selection, geo-consistent with fingerprint; throws `NoProxyAvailableError` if empty
  - Requirements: 4.5.1, 4.5.2, 4.5.3, 4.5.4, 4.5.5

- [ ] 4.7 Create `src/services/browser/modules/network/service.network.ts` — `NetworkInterceptor` attaches to every context; logs all requests with full metadata; aborts confirmed block-list patterns; marks `usedByNode`; default block list hardcoded
  - Requirements: 4.6.1, 4.6.2, 4.6.3, 4.6.4, 4.6.5, 4.6.6

- [ ] 4.8 Create `src/services/browser/modules/session/service.session.ts` — `SessionManager` with register/get/unregister; `userId` ownership validation; persistent session serialisation and restore
  - Requirements: 4.3.1, 4.3.2, 4.3.3, 4.3.4

- [ ] 4.9 Create `src/services/browser/modules/pool/service.pool.ts` — `BrowserPoolService` with `acquireSession()` / `releaseSession()`; pool size from `BROWSER_POOL_SIZE`; full browser storage cleanup on release; domain concurrency limit
  - Requirements: 4.2.1, 4.2.2, 4.2.3, 4.2.4, 4.2.5

- [ ] 4.10 Create `src/services/browser/modules/scraper/service.scraper.ts` — `ScraperService` with `extractText()`, `extractLinks()`, `extractStructured()`, `handlePagination()`; accepts `IBrowserContext` only
  - Requirements: 4.7.1, 4.7.2, 4.7.3, 4.7.4, 4.7.5

- [ ] 4.11 Create `src/services/browser/modules/search/service.search.ts` — `SearchService.query()` returns `SearchResult[]`; provider pluggable via config; independent HTTP call (no browser engine dependency)
  - Requirements: 4.8.1, 4.8.2, 4.8.3

- [ ] 4.12 Create `src/services/browser/modules/captcha/interface.captcha.ts` and `registry.captcha.ts` — `ICaptchaSolver` interface + `CaptchaSolverRegistry`; `ChallengeType` union type; solver failure records in `BypassMemory`
  - Requirements: 4.9.1, 4.9.2, 4.9.3, 4.9.4

- [ ] 4.13 Create `src/services/browser/service.browser.ts` and `src/services/browser/shared/types/types.browser.ts` — `BrowserService` facade exposing pool acquire/release, scrape, search, and captcha; types file with all browser-specific types
  - (ties 4.1–4.12 together into one entry point)

## Phase 5: Knowledge Service

- [ ] 5.1 Create `src/services/ai/modules/knowledge/memory/task/model.taskmemory.ts` and `service.taskmemory.ts` — `ITaskMemory` Mongoose model; `save()` embeds prompt + upserts to Qdrant + MongoDB; `search()` filters by `userId`, returns `null` on Qdrant failure; `successRate` updated on each execution
  - Requirements: 5.1.1, 5.1.2, 5.1.3, 5.1.4, 5.1.5

- [ ] 5.2 Create `src/services/ai/modules/knowledge/memory/bypass/model.bypassmemory.ts` and `service.bypassmemory.ts` — `IBypassMemory` Mongoose model; `getForDomain()`, `recordResult()`, `trendDirection` calculation, `selectBestTechnique()` with DEFAULT fallback; degrading technique exclusion
  - Requirements: 5.2.1, 5.2.2, 5.2.3, 5.2.4, 5.2.5

- [ ] 5.3 Create `src/services/ai/modules/knowledge/filters/output/model.outputfilter.ts` and `service.outputfilter.ts` — `OutputFilterService` with `processNetworkLog()` pattern detection (≥ N runs unused), `getBlockList()`, `confirmBlock()`; pending vs confirmed states; default block list always active
  - Requirements: 5.3.1, 5.3.2, 5.3.3, 5.3.4, 5.3.5

- [ ] 5.4 Create `src/services/ai/modules/knowledge/service.knowledge.ts` — `KnowledgeService` singleton facade exposing `searchTaskMemory()`, `saveTaskMemory()`, `selectBypassTechnique()`, `recordBypassResult()`, `getNetworkBlockList()`
  - Requirements: 5.4.1, 5.4.2, 5.4.3

## Phase 6: Agent Service

- [ ] 6.1 Create `src/services/ai/modules/agent/state.agent.ts` — `AgentState` interface and LangGraph `StateAnnotation` with correct reducers (append for arrays, replace for scalars); `createInitialState()` factory function
  - Requirements: 6.1.1, 6.1.2, 6.1.3, 6.1.4

- [ ] 6.2 Create `src/services/ai/modules/agent/modules/tasks/model.tasks.ts` and `service.tasks.ts` — `ITask` Mongoose model; `create()`, `updateStatus()`, `getByUser()` with pagination, `cancel()` with BullMQ job removal
  - Requirements: 6.6.1, 6.6.2, 6.6.3, 6.6.4, 6.6.5

- [ ] 6.3 Create `src/services/ai/modules/agent/modules/planner/service.planner.ts` — `plannerNode()` function: knowledge cache check first (threshold 0.92 / successRate 0.7), falls back to LLM structured generation; handles errors by setting `state.error`; includes prior error in replan prompts
  - Requirements: 6.2.1, 6.2.2, 6.2.3, 6.2.4, 6.2.5

- [ ] 6.4 Create `src/services/ai/modules/agent/modules/analyser/service.analyser.ts` — `analyserNode()`: LLM-based done/retry/replan decision; retry escalation to replan at `MAX_RETRIES`; replan escalation to FAIL at `MAX_REPLANS`; saves task memory on `'done'`
  - Requirements: 6.5.1, 6.5.2, 6.5.3, 6.5.4, 6.5.5

- [ ] 6.5 Create execution node functions (can be co-located in `service.agent.ts` or split per node): `browserExecutionNode`, `scraperExecutionNode`, `searchExecutionNode`, `authExecutionNode` — each appends to `state.executionPath`; all errors set `state.error` (never throw); `authExecutionNode` never persists credential in state
  - Requirements: 6.4.1, 6.4.2, 6.4.3, 6.4.4, 6.4.5, 6.4.6

- [ ] 6.6 Create `src/services/ai/modules/agent/graph.agent.ts` — full `StateGraph` compiled singleton: all nodes registered, conditional edges from analyser, router node, `MAX_RETRIES`/`MAX_REPLANS` from `envConfig.agent`
  - Requirements: 6.3.1, 6.3.2, 6.3.3, 6.3.4, 6.3.5

- [ ] 6.7 Create `src/services/ai/modules/agent/service.agent.ts` — `AgentService` with `runTask()` (on-demand: awaits graph, updates task), `scheduleTask()` (persistent: registers BullMQ repeatable job), `cancelTask()`
  - Requirements: 6.6.1–6.6.5 (service layer)

- [ ] 6.8 Add `'agent-task'` to `JobName` union in `src/services/queue/shared/types/types.ts`; add `'agent'` to `QueueName` union in the same file; create `src/services/ai/modules/agent/job.agent.ts` — `AgentJob` extends `BaseJob`, implements `process(configs)`; register in `JobRegistry` switch under `'agent-task'`
  - Requirements: 6.8.1, 6.8.2, 6.8.3

- [ ] 6.9 Create `src/services/ai/modules/agent/schema.agent.ts`, `controller.agent.ts`, `router.agent.ts` — all four REST endpoints; Zod validation; `authMiddleware('user')`; `RequestHandler.wrap()`; `ResponseHandler` responses
  - Requirements: 6.7.1, 6.7.2, 6.7.3, 6.7.4, 6.7.5, 6.7.6, 6.7.7

- [ ] 6.10 Wire BullMQ job scheduling in `AgentService`: on persistent task create call `QueueRegistry.addJob()` with `repeat` options; on condition met or cancel call `queue.removeRepeatableByKey()`
  - Requirements: 6.8.4, 6.8.5, 6.8.6

## Phase 7: Wire-Up

- [ ] 7.1 Mount `agentRouter` at `/agent` and `credentialsRouter` at `/credentials` in `src/api.ts`; keep existing routes unchanged
  - Requirements: 7.1.1, 7.1.2, 7.1.3

- [ ] 7.2 Create provider and service initialization module (or inline in `app.ts` / `index.ts`): register all providers, init `KnowledgeService` singleton, init `BrowserPoolService`, register `AgentJob` in `JobRegistry`; exit process on blocking init failure
  - Requirements: 7.2.1, 7.2.2, 7.2.3, 7.2.4, 7.2.5
