# Requirements: AI Web Agent Platform

## 1. Shared Infrastructure

### 1.1 Environment Configuration

**User Story**: As a developer, I want all new environment variables validated at startup so the app fails fast with a clear message if any required config is missing.

**Acceptance Criteria**:
- 1.1.1 `env.config.ts` Zod schema includes all new variables: `BROWSER_ENGINE`, `BROWSER_POOL_SIZE`, `CREDENTIAL_ENCRYPTION_KEY`, `DEFAULT_LLM_PROVIDER`, `DEFAULT_LLM_API_KEY`, `DEFAULT_LLM_MODEL`, `DEFAULT_LLM_URL`, `DEFAULT_EMBEDDINGS_PROVIDER`, `DEFAULT_EMBEDDINGS_API_KEY`, `DEFAULT_EMBEDDINGS_MODEL`, `DEFAULT_EMBEDDINGS_URL`, `DEFAULT_VECTOR_STORE_PROVIDER`, `DEFAULT_VECTOR_STORE_URL`, `DEFAULT_VECTOR_STORE_COLLECTION`, `AGENT_MAX_RETRIES`, `AGENT_MAX_REPLANS`
- 1.1.2 `SERVICE_NAME` enum extended to include `'ai'`, `'browser'`, `'credentials'` alongside existing values
- 1.1.3 `CREDENTIAL_ENCRYPTION_KEY` validated as non-empty string (minimum 64 hex chars = 32 bytes)
- 1.1.4 `BROWSER_ENGINE` validated as enum `'firefox' | 'chromium'`
- 1.1.5 App throws at startup with a descriptive error listing all missing/invalid vars if validation fails
- 1.1.6 `envConfig` object exported with all new vars accessible under typed namespaces (`envConfig.browser`, `envConfig.credentials`, `envConfig.agent`, `envConfig.providers`) where `envConfig.providers.vectorStore` holds `{ provider, url, collection }` — provider-agnostic naming

### 1.2 Vector Store Environment Variables

**User Story**: As a developer, I want vector store connection details expressed in provider-agnostic terms so swapping from Qdrant to any other store requires only changing env vars and the provider implementation — no config file changes.

**Acceptance Criteria**:
- 1.2.1 `DEFAULT_VECTOR_STORE_URL` and `DEFAULT_VECTOR_STORE_COLLECTION` are included in the `env.config.ts` Zod schema and accessible under `envConfig.providers.vectorStore`
- 1.2.2 `DEFAULT_VECTOR_STORE_PROVIDER` selects the active implementation (e.g. `'qdrant'`) at runtime — same pattern as `DEFAULT_LLM_PROVIDER` and `DEFAULT_EMBEDDINGS_PROVIDER`
- 1.2.3 No provider-specific config singleton exists — each vector store implementation (Qdrant, Pinecone, etc.) reads the shared `envConfig.providers.vectorStore.url` and `envConfig.providers.vectorStore.collection` and constructs its own client internally
- 1.2.4 Any future vector store provider (Pinecone, Weaviate, ChromaDB, pgvector) can be added by implementing `IVectorStoreProvider` and registering it — no changes to `src/configs/` required

---

## 2. AI Providers

### 2.1 LLM Provider System

**User Story**: As a developer, I want a pluggable LLM registry so any provider (OpenRouter, OpenAI, Gemini, Ollama) can be added by implementing one interface and registering it — without touching agent logic.

**Acceptance Criteria**:
- 2.1.1 `ILLMProvider` interface defined with `generate(prompt, options?)` and `generateStructured<T>(prompt, schema)` methods
- 2.1.2 `LLMRegistry` class with `register(name, provider)` and `resolve(name): ILLMProvider` methods
- 2.1.3 `resolve()` throws a clear error if the requested provider name is not registered
- 2.1.4 `OpenRouterLLM` implements `ILLMProvider`, configured from `DEFAULT_LLM_API_KEY` and `DEFAULT_LLM_MODEL`
- 2.1.5 `OpenRouterLLM.generateStructured()` parses LLM response against the provided Zod schema and throws on validation failure
- 2.1.6 `OpenRouterLLM` is registered in `LLMRegistry` under the name `'openrouter'` at module init

### 2.2 Embeddings Provider System

**User Story**: As a developer, I want a pluggable embeddings registry so any embeddings provider (Ollama, OpenAI, etc.) can be swapped without changing knowledge service logic.

**Acceptance Criteria**:
- 2.2.1 `IEmbeddingsProvider` interface defined with `embed(text): Promise<number[]>` and `embedBatch(texts): Promise<number[][]>` methods
- 2.2.2 `EmbeddingsRegistry` class with `register(name, provider)` and `resolve(name)` methods
- 2.2.3 `OllamaEmbeddings` implements `IEmbeddingsProvider`, configured from `DEFAULT_EMBEDDINGS_URL` and `DEFAULT_EMBEDDINGS_MODEL`
- 2.2.4 `OllamaEmbeddings` is registered under the name `'ollama'` at module init
- 2.2.5 Provider resolved from `DEFAULT_EMBEDDINGS_PROVIDER` env var at runtime

### 2.3 Vector Store Provider System

**User Story**: As a developer, I want a pluggable vector store registry so Qdrant (or any future store) can be swapped without changing knowledge service logic.

**Acceptance Criteria**:
- 2.3.1 `IVectorStoreProvider` interface defined with `upsert()`, `search()`, and `delete()` methods matching the design spec
- 2.3.2 `VectorStoreRegistry` with `register()` and `resolve()` methods
- 2.3.3 `QdrantVectorStore` implements `IVectorStoreProvider` and constructs its own internal `QdrantClient` using `envConfig.providers.vectorStore.url` and `envConfig.providers.vectorStore.collection` — no external singleton or shared config file
- 2.3.4 `search()` accepts a `topK` param and optional filter object; returns `VectorSearchResult[]`
- 2.3.5 All Qdrant errors caught and re-thrown as typed `VectorStoreError` — never expose raw Qdrant errors to callers
- 2.3.6 `QdrantVectorStore` registered under `'qdrant'` at module init

---

## 3. Credentials Service

### 3.1 Vault Encryption

**User Story**: As a user, I want my stored credentials encrypted at rest so that even if the database is compromised, raw credential values cannot be extracted.

**Acceptance Criteria**:
- 3.1.1 `VaultModule` encrypts plaintext using AES-256-GCM with a random 96-bit IV per encryption operation
- 3.1.2 `VaultModule.encrypt()` returns `{ encryptedValue, iv, authTag }` — all hex-encoded
- 3.1.3 `VaultModule.decrypt()` verifies the auth tag before returning plaintext — throws `CredentialDecryptionError` if tampered
- 3.1.4 Encryption key loaded from `CREDENTIAL_ENCRYPTION_KEY` env var — never hardcoded
- 3.1.5 Raw plaintext is never written to any log, DB field, or error message inside `VaultModule`

### 3.2 Credential Model and Storage

**User Story**: As a user, I want to store, retrieve, update, and revoke per-platform credentials scoped to my account.

**Acceptance Criteria**:
- 3.2.1 `ICredential` Mongoose model with fields: `userId`, `platform`, `label`, `encryptedValue`, `iv`, `authTag`, `createdAt`, `updatedAt`, `revokedAt`
- 3.2.2 All DB queries for credentials include `{ userId }` filter — cross-user access not possible at query level
- 3.2.3 Credential create: accepts `{ platform, label, value }`, encrypts value, stores ciphertext — never stores plaintext
- 3.2.4 Credential read: decrypts in-memory, returns plaintext only to the immediate caller — not serialised to HTTP response
- 3.2.5 Credential update: re-encrypts new value with a new random IV
- 3.2.6 Credential revoke: sets `revokedAt` timestamp — does not delete record (audit trail preserved)
- 3.2.7 Revoked credentials rejected on `getCredential()` with `CredentialRevokedError`

### 3.3 Credential API Routes

**User Story**: As a user, I want REST API endpoints to manage my credentials via the dashboard or programmatically.

**Acceptance Criteria**:
- 3.3.1 `POST /api/credentials` — create credential; accepts `{ platform, label, value }`; returns `{ credentialId, platform, label }` — no value in response
- 3.3.2 `GET /api/credentials` — list all non-revoked credentials for the authenticated user; returns `{ credentialId, platform, label, createdAt }` array — no values
- 3.3.3 `PUT /api/credentials/:id` — update credential value; same validation as create
- 3.3.4 `DELETE /api/credentials/:id` — revoke credential (soft delete); returns 200 on success
- 3.3.5 All routes protected by `authMiddleware('user')`
- 3.3.6 All route handlers wrapped with `RequestHandler.wrap()`
- 3.3.7 All responses use `ResponseHandler` methods

### 3.4 Credential Audit Log

**User Story**: As an operator, I want every credential access event logged so I can audit who accessed what and when.

**Acceptance Criteria**:
- 3.4.1 Every call to `CredentialsService.getCredential()` writes an audit entry: `{ credentialId, userId, taskId, accessedAt, action: 'read' }`
- 3.4.2 Create, update, revoke operations also write audit entries with appropriate `action` values
- 3.4.3 Audit entries never contain the credential value or any partial plaintext
- 3.4.4 Audit log stored in MongoDB (separate collection `credential_audit_logs`)

---

## 4. Browser Service

### 4.1 Browser Engine Interface and Engines

**User Story**: As a developer, I want both browser engines to expose an identical interface so the rest of the system never needs to know which engine is running.

**Acceptance Criteria**:
- 4.1.1 `IBrowserEngine` interface defined with `launch(options)` and `close()` methods
- 4.1.2 `IBrowserContext` interface defined with `navigate()`, `click()`, `fill()`, `evaluate()`, `screenshot()`, `getNetworkLog()`, `close()` methods
- 4.1.3 `FirefoxEngine` implements `IBrowserEngine` using `camoufox-js`; applies fingerprint at engine level (C++ layer, not JS patches)
- 4.1.4 `ChromiumEngine` implements `IBrowserEngine` using `playwright-extra` + `puppeteer-extra-plugin-stealth`
- 4.1.5 Both engines accept and apply the same `EngineOptions` shape (fingerprint, proxy, headless)
- 4.1.6 Active engine selected from `BROWSER_ENGINE` env var (`'firefox'` | `'chromium'`); overridable per-task via plan params
- 4.1.7 `FirefoxEngine` wraps any Python runtime errors from `camoufox-js` as `BrowserEngineError` — never propagates Python-specific errors

### 4.2 Browser Pool Manager

**User Story**: As a system operator, I want browser instances managed in a pool to control memory usage and limit concurrent sessions.

**Acceptance Criteria**:
- 4.2.1 `BrowserPoolService` maintains a pool of browser instances up to `BROWSER_POOL_SIZE`
- 4.2.2 `acquireSession(domain, userId)` returns an `IBrowserContext` or throws `PoolExhaustedError` if pool is full
- 4.2.3 `releaseSession(sessionId)` closes the context, clears all browser storage (cookies, cache, localStorage, sessionStorage, IndexedDB, service workers), and decrements pool count
- 4.2.4 Pool count never goes below 0 or above `BROWSER_POOL_SIZE`
- 4.2.5 Domain-level concurrency enforced: no more than `MAX_CONCURRENT_PER_DOMAIN` (configurable, default 2) simultaneous sessions against the same domain

### 4.3 Session Manager

**User Story**: As a system operator, I want each browser session isolated per user and task so no state leaks between users.

**Acceptance Criteria**:
- 4.3.1 `SessionManager` registers each session with `{ sessionId, userId, domain, context, createdAt }`
- 4.3.2 `getSession(sessionId)` validates `userId` matches — throws `SessionOwnershipError` if not
- 4.3.3 Persistent task sessions stored as serialised cookies+localStorage blobs, encrypted before persistence
- 4.3.4 Session data for persistent tasks restored on next scheduled run by `SessionManager.restore()`

### 4.4 Fingerprint Service

**User Story**: As a system operator, I want each browser session to present a unique, statistically realistic fingerprint so detection is avoided.

**Acceptance Criteria**:
- 4.4.1 `FingerprintService.generate(domain)` returns a `BrowserFingerprint` with all required fields: `userAgent`, `viewport`, `locale`, `timezone`, `platform`, `canvasNoise`, `webglVendor`, `webglRenderer`, `audioContextSeed`
- 4.4.2 Timezone always matches the proxy IP's geographic region
- 4.4.3 `canvasNoise` is a random float in a range that produces imperceptible visual change but unique fingerprint
- 4.4.4 `webglVendor` and `webglRenderer` drawn from a realistic distribution of real GPU strings
- 4.4.5 Same domain always gets different fingerprint on each new session (no reuse)

### 4.5 Proxy Rotation

**User Story**: As a system operator, I want proxies rotated per session with automatic failure tracking so blocked proxies are avoided.

**Acceptance Criteria**:
- 4.5.1 `ProxyRotator.selectForDomain(domain)` returns the best available proxy for the domain (residential preferred)
- 4.5.2 `ProxyRotator.markFailed(proxyId, domain)` records the failure; failed proxies deprioritised for that domain
- 4.5.3 Proxy selection consistent with session fingerprint timezone/locale (no timezone mismatch)
- 4.5.4 If no proxies available, throws `NoProxyAvailableError` — does not fall back to direct connection silently
- 4.5.5 Proxy configs loaded from env/config at startup; pool is pluggable (replacing config replaces proxy provider)

### 4.6 Network Interceptor

**User Story**: As a system operator, I want every network request logged per session so I can inspect execution and build smart block lists.

**Acceptance Criteria**:
- 4.6.1 `NetworkInterceptor` attaches to every `IBrowserContext` on creation
- 4.6.2 Every request logged with: `url`, `method`, `status`, `responseTimeMs`, `payloadSizeBytes`, `proxyUsed`, `blocked`
- 4.6.3 `usedByNode` field set to `true` when a node explicitly reads from the response — default `false`
- 4.6.4 Requests matching confirmed block-list patterns for the domain are intercepted and aborted before making network call
- 4.6.5 Default block list includes known tracking/ad domains (`google-analytics.com`, `doubleclick.net`, `facebook.com/tr`, `hotjar.com`)
- 4.6.6 `processLog(networkLog)` called on session release to update `OutputFilterMemory` with unused request patterns

### 4.7 Scraper Service

**User Story**: As an agent execution node, I want a scraper that extracts structured data from loaded pages.

**Acceptance Criteria**:
- 4.7.1 `ScraperService.extractText(context, selector?)` returns visible text content from the page or selector
- 4.7.2 `ScraperService.extractLinks(context)` returns all `<a href>` values on the page
- 4.7.3 `ScraperService.extractStructured(context, schema)` uses LLM to extract structured data matching a Zod schema from page content
- 4.7.4 `ScraperService.handlePagination(context, nextSelector)` clicks next-page and returns collected data across pages
- 4.7.5 All scraper methods accept an `IBrowserContext` — no dependency on a specific engine implementation

### 4.8 Search Service

**User Story**: As an agent execution node, I want a search service that queries web search APIs to support research tasks.

**Acceptance Criteria**:
- 4.8.1 `SearchService.query(query, options?)` returns `SearchResult[]` with `url`, `title`, `snippet`
- 4.8.2 Search provider pluggable (configured via env); default implementation uses a configurable search API endpoint
- 4.8.3 `SearchService` does not depend on browser engine — it's an independent HTTP call

### 4.9 CAPTCHA Solver Interface

**User Story**: As a system operator, I want CAPTCHA solving pluggable so I can swap providers (CapSolver, 2Captcha) without touching agent logic.

**Acceptance Criteria**:
- 4.9.1 `ICaptchaSolver` interface defined with `solve(challenge)`, `reportSuccess(id)`, `reportFailure(id)` methods
- 4.9.2 `CaptchaSolverRegistry` with `register()` and `resolve()` methods — same pattern as LLM/embeddings registries
- 4.9.3 `ChallengeType` union covers `'recaptcha_v2' | 'recaptcha_v3' | 'hcaptcha' | 'turnstile' | 'image'`
- 4.9.4 Solver failure recorded in `BypassMemory` with domain, solver name, and challenge type

---

## 5. Knowledge Service

### 5.1 Task Memory

**User Story**: As the agent planner, I want to reuse successful execution paths from similar past tasks so I don't re-plan from scratch every time.

**Acceptance Criteria**:
- 5.1.1 `TaskMemoryService.save(userId, prompt, executionPath, result)` embeds the prompt and upserts to Qdrant + MongoDB
- 5.1.2 `TaskMemoryService.search(userId, promptEmbedding, threshold)` returns the best matching `ITaskMemory` if score ≥ threshold, else `null`
- 5.1.3 `successRate` updated on every execution: incremented on success, decremented on failure, bounded [0, 1]
- 5.1.4 All Qdrant queries filter by `userId` payload field — no cross-user memory access
- 5.1.5 Qdrant unavailability causes graceful `null` return — never crashes the planner

### 5.2 Bypass Memory

**User Story**: As the agent execution layer, I want bypass technique selection guided by historical success rates so the most effective technique is always tried first.

**Acceptance Criteria**:
- 5.2.1 `BypassMemoryService.getForDomain(domain, userId)` returns all technique records for that domain sorted by `successRate DESC`
- 5.2.2 `BypassMemoryService.recordResult(domain, userId, technique, success)` updates `successRate`, `runCount`, `successCount`, `lastRunAt`
- 5.2.3 `trendDirection` recalculated after every update: compare last-5-run rolling average to prior-5-run average
- 5.2.4 `selectBestTechnique(domain, userId)` returns `DEFAULT_BYPASS_TECHNIQUE` constant when no history exists
- 5.2.5 Techniques with `successRate < 0.3` and `trendDirection === 'degrading'` excluded from selection

### 5.3 Output Filter Memory

**User Story**: As the network interceptor, I want a learned per-domain block list so unnecessary requests are blocked on future sessions to save proxy bandwidth.

**Acceptance Criteria**:
- 5.3.1 `OutputFilterService.processNetworkLog(domain, networkLog)` identifies URL patterns in the log where `usedByNode === false` across ≥ N runs (configurable, default 5)
- 5.3.2 `OutputFilterService.getBlockList(domain)` returns confirmed block patterns for a domain
- 5.3.3 Block candidates flagged as `'pending'` until confirmed — never auto-applied without confirmation
- 5.3.4 `OutputFilterService.confirmBlock(pattern, domain)` moves pattern from `'pending'` to `'confirmed'`
- 5.3.5 Default block list (known ad/tracking domains) always active regardless of learned state

### 5.4 Knowledge Service Facade

**User Story**: As the agent graph, I want a single `KnowledgeService` entry point so nodes don't import from individual memory modules.

**Acceptance Criteria**:
- 5.4.1 `KnowledgeService` exposes: `searchTaskMemory()`, `saveTaskMemory()`, `selectBypassTechnique()`, `recordBypassResult()`, `getNetworkBlockList()`
- 5.4.2 All methods delegate to the appropriate sub-service
- 5.4.3 `KnowledgeService` instantiated as a singleton — not re-created per request

---

## 6. Agent Service

### 6.1 Agent State

**User Story**: As the LangGraph graph, I need a well-defined shared state object passed between all nodes so the execution context is always complete and type-safe.

**Acceptance Criteria**:
- 6.1.1 `AgentState` TypeScript interface defined in `state.agent.ts` with all fields from the design spec
- 6.1.2 LangGraph `StateAnnotation` defined from `AgentState` with correct reducers (array fields use append reducer, scalar fields use replace reducer)
- 6.1.3 `executionPath` and `networkLog` and `scrapedData` and `searchResults` use append semantics (never overwrite, only grow)
- 6.1.4 Initial state factory function `createInitialState(taskId, userId, prompt, mode)` returns a valid `AgentState` with all fields initialised

### 6.2 Planner Node

**User Story**: As the agent, I want a planner that converts a natural language prompt into a structured execution plan, checking cached knowledge before calling the LLM.

**Acceptance Criteria**:
- 6.2.1 `plannerNode(state)` calls `KnowledgeService.searchTaskMemory()` first; uses cached plan if similarity ≥ 0.92 and successRate ≥ 0.7
- 6.2.2 On cache miss, calls `LLMRegistry.resolve(DEFAULT_LLM_PROVIDER).generateStructured(prompt, TaskPlanSchema)`
- 6.2.3 Returns updated `AgentState` with `plan` set and `executionPath` reset to `[]`
- 6.2.4 On LLM error, sets `state.error` and returns state with `analysisResult = 'done'` and `status` triggering FAIL route
- 6.2.5 If `state.error` is set (replan scenario), includes prior error context in LLM prompt

### 6.3 LangGraph Definition

**User Story**: As the agent system, I want the complete LangGraph — all nodes, edges, and conditional routing — defined in one file so the execution topology is easy to understand and modify.

**Acceptance Criteria**:
- 6.3.1 `graph.agent.ts` defines the full `StateGraph` with all nodes: `planner`, `router`, `browserExecution`, `scraperExecution`, `searchExecution`, `authExecution`, `analyser`
- 6.3.2 Conditional edge from `analyser` routes to: `END` (done), same execution node (retry), `planner` (replan), or `__FAIL__` terminal (exhausted)
- 6.3.3 `routerNode` reads `state.plan.steps` and routes to the correct execution node for the current step
- 6.3.4 Graph compiled and exported as singleton — not recompiled per request
- 6.3.5 `MAX_RETRIES` and `MAX_REPLANS` read from `envConfig.agent` — not hardcoded in graph

### 6.4 Execution Nodes

**User Story**: As the graph, I need execution nodes that perform browser, scraper, search, and auth operations and update state with results.

**Acceptance Criteria**:
- 6.4.1 `browserExecutionNode(state)` acquires a browser session, navigates to the plan step's target URL, appends network log to `state.networkLog`
- 6.4.2 `scraperExecutionNode(state)` calls `ScraperService.extractStructured()` on the current context, appends results to `state.scrapedData`
- 6.4.3 `searchExecutionNode(state)` calls `SearchService.query()`, appends results to `state.searchResults`
- 6.4.4 `authExecutionNode(state)` calls `CredentialsService.getCredential(state.credentialId, state.userId)`, performs login, releases credential from memory — never stores in state
- 6.4.5 All execution nodes catch errors and set `state.error` rather than throwing — the graph never crashes from an execution node error
- 6.4.6 All execution nodes append their node name to `state.executionPath` on entry

### 6.5 Analyser Node

**User Story**: As the graph, I need an analyser that evaluates execution results and decides the next action: done, retry, or replan.

**Acceptance Criteria**:
- 6.5.1 `analyserNode(state)` calls LLM with the result, execution path, and any error to determine `'done' | 'retry' | 'replan'`
- 6.5.2 Returns updated state with `state.analysisResult` set
- 6.5.3 If `state.retryCount >= MAX_RETRIES` and current result is `'retry'`, escalates to `'replan'`
- 6.5.4 If `state.replanCount >= MAX_REPLANS` and current result is `'replan'`, sets `state.error` and returns `'done'` (triggers FAIL terminal)
- 6.5.5 On `'done'` result, calls `KnowledgeService.saveTaskMemory()` to persist the successful path

### 6.6 Task Model and Lifecycle

**User Story**: As a user, I want task status tracked in MongoDB so I can query my task history and current state.

**Acceptance Criteria**:
- 6.6.1 `ITask` Mongoose model with all fields from the design spec
- 6.6.2 `TaskService.create(userId, prompt, mode, options?)` creates task with `status: 'planning'` and returns the task document
- 6.6.3 `TaskService.updateStatus(taskId, status, extras?)` updates status and any provided extra fields (result, error, etc.)
- 6.6.4 `TaskService.getByUser(userId, filters?)` returns paginated task list for the user — no cross-user data
- 6.6.5 `TaskService.cancel(taskId, userId)` sets `status: 'cancelled'`, removes BullMQ job if persistent

### 6.7 Agent API Routes (On-Demand)

**User Story**: As a user, I want to submit tasks and check their status via REST API.

**Acceptance Criteria**:
- 6.7.1 `POST /api/agent/tasks` — create and run task; body: `{ prompt, mode?, condition?, interval? }`; returns `{ taskId, status, result? }` (on-demand waits for completion, persistent returns immediately with `status: 'monitoring'`)
- 6.7.2 `GET /api/agent/tasks` — list authenticated user's tasks with pagination
- 6.7.3 `GET /api/agent/tasks/:id` — get single task with full `executionPath`, `networkLog`, `result`
- 6.7.4 `DELETE /api/agent/tasks/:id` — cancel task (stops persistent job if active)
- 6.7.5 All routes protected by `authMiddleware('user')`
- 6.7.6 All handlers wrapped with `RequestHandler.wrap()`
- 6.7.7 Zod schema validates all request bodies — invalid requests return `ResponseHandler.validationError()`

### 6.8 Persistent Task Scheduling

**User Story**: As a user, I want persistent tasks scheduled in BullMQ so the agent runs on my defined interval without manual intervention.

**Acceptance Criteria**:
- 6.8.1 `AgentJob` extends `BaseJob`, implements `process(configs)` to invoke the LangGraph with the task's stored state
- 6.8.2 `AgentJob` registered in `JobRegistry` switch statement under the string `'agent-task'`
- 6.8.3 `'agent-task'` added to `JobName` union type in `src/services/queue/shared/types/types.ts`; `'agent'` added to `QueueName` union in the same file
- 6.8.4 On persistent task creation, `AgentService` calls `QueueRegistry.addJob()` with `repeat: { every: interval }` options
- 6.8.5 On condition met, graph removes the repeatable job via `QueueRegistry.getQueue('agent').queue.removeRepeatableByKey(key)`
- 6.8.6 On task cancel, same job removal performed immediately

---

## 7. Wire-Up

### 7.1 API Router Mounting

**User Story**: As a developer, I want the new service routers mounted in `api.ts` so the new endpoints are live alongside existing auth and queue endpoints.

**Acceptance Criteria**:
- 7.1.1 `agentRouter` mounted at `/agent` with `authMiddleware('user')` in `src/api.ts`
- 7.1.2 `credentialsRouter` mounted at `/credentials` with `authMiddleware('user')` in `src/api.ts`
- 7.1.3 Existing routes (`/auth`, `/tokens`) unchanged

### 7.2 Service Initialization

**User Story**: As a developer, I want all new services initialized in the correct dependency order at startup.

**Acceptance Criteria**:
- 7.2.1 Providers registered (LLMRegistry, EmbeddingsRegistry, VectorStoreRegistry) before any service that uses them
- 7.2.2 `KnowledgeService` singleton initialized after providers
- 7.2.3 `BrowserPoolService` singleton initialized with configured engine and pool size
- 7.2.4 `AgentJob` registered in `JobRegistry` before any persistent task can be queued
- 7.2.5 Initialization failures log clearly and exit process if they are blocking dependencies (e.g. missing `CREDENTIAL_ENCRYPTION_KEY`)
