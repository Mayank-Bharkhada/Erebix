# Design Document: AI Web Agent Platform

## Overview

**Erebix** is an autonomous web agent platform built on top of the existing Express/BullMQ/MongoDB stack. Users submit natural language tasks; a LangGraph-powered agent plans and executes them through a real browser, returning results immediately (on-demand) or running persistently on a schedule until a condition is met (monitoring). The platform adds three new services — `ai`, `browser`, and `credentials` — to the existing `src/services/` directory, reusing all existing infrastructure (auth middleware, ResponseHandler, RequestHandler, BullMQ queues, Redis configs) without modification.

The design is fully pluggable at every external boundary: LLM providers, embedding providers, vector stores, browser engines, CAPTCHA solvers, and notification channels all follow the same abstract base class + registry pattern already established in the project. Swapping or adding any provider requires only extending the base class and registering it — no changes to core logic.

---

## Architecture

### High-Level Service Map

```mermaid
graph TD
    Client["Client (API / Dashboard)"]
    AuthMW["authMiddleware (existing)"]
    AgentRouter["AgentRouter /api/agent"]
    CredRouter["CredentialsRouter /api/credentials"]

    subgraph AI["src/services/ai"]
        AgentSvc["AgentService"]
        Graph["graph.agent.ts (LangGraph)"]
        Planner["PlannerNode"]
        Router["RouterNode (conditional edges)"]
        ExecNodes["ExecutionNodes (browser/scraper/search/auth)"]
        Analyser["AnalyserNode"]
        TaskModel["TaskModel (MongoDB)"]
        KnowledgeSvc["KnowledgeService"]
        TaskMem["TaskMemory"]
        BypassMem["BypassMemory"]
        OutputFilter["OutputFilterMemory"]
    end

    subgraph Providers["src/services/ai/modules/providers"]
        LLMReg["LLMRegistry"]
        EmbReg["EmbeddingsRegistry"]
        VSReg["VectorStoreRegistry"]
        OpenRouter["OpenRouterLLM"]
        OllamaEmb["OllamaEmbeddings"]
        QdrantVS["QdrantVectorStore"]
    end

    subgraph Browser["src/services/browser"]
        BrowserSvc["BrowserService"]
        EngineBase["BaseBrowserEngine"]
        FirefoxEng["FirefoxEngine (Camoufox)"]
        ChromiumEng["ChromiumEngine (playwright-extra stealth)"]
        Pool["BrowserPool"]
        Session["SessionManager"]
        Fingerprint["FingerprintService"]
        Proxy["ProxyRotator"]
        Network["NetworkInterceptor"]
        Scraper["ScraperService"]
        Search["SearchService"]
        Captcha["BaseCaptchaSolver"]
    end

    subgraph Credentials["src/services/credentials"]
        CredSvc["CredentialsService"]
        Vault["VaultModule (AES-256)"]
        AuditLog["AuditLog"]
    end

    subgraph Infra["Existing Infrastructure"]
        BullMQ["BullMQ / QueueRegistry"]
        Redis["Redis (queue)"]
        MongoDB["MongoDB"]
        Qdrant["Qdrant"]
    end

    Client --> AuthMW
    AuthMW --> AgentRouter
    AuthMW --> CredRouter
    AgentRouter --> AgentSvc
    CredRouter --> CredSvc
    AgentSvc --> Graph
    Graph --> Planner
    Graph --> Router
    Graph --> ExecNodes
    Graph --> Analyser
    Planner --> LLMReg
    Planner --> KnowledgeSvc
    KnowledgeSvc --> TaskMem
    KnowledgeSvc --> BypassMem
    KnowledgeSvc --> OutputFilter
    KnowledgeSvc --> EmbReg
    KnowledgeSvc --> VSReg
    ExecNodes --> BrowserSvc
    ExecNodes --> CredSvc
    AgentSvc --> BullMQ
    AgentSvc --> TaskModel
    LLMReg --> OpenRouter
    EmbReg --> OllamaEmb
    VSReg --> QdrantVS
    BrowserSvc --> Pool
    Pool --> FirefoxEng
    Pool --> ChromiumEng
    FirefoxEng --> EngineBase
    ChromiumEng --> EngineBase
    Pool --> Session
    Session --> Fingerprint
    Session --> Proxy
    Session --> Network
    BrowserSvc --> Scraper
    BrowserSvc --> Search
    BrowserSvc --> Captcha
    CredSvc --> Vault
    CredSvc --> AuditLog
    QdrantVS --> Qdrant
    TaskModel --> MongoDB
    BullMQ --> Redis
```

### On-Demand Task Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant AG as AgentController
    participant AS as AgentService
    participant G as LangGraph
    participant P as PlannerNode
    participant K as KnowledgeService
    participant E as ExecutionNode
    participant B as BrowserService
    participant AN as AnalyserNode
    participant T as TaskModel

    C->>AG: POST /api/agent/tasks { prompt, mode: 'on-demand' }
    AG->>T: create task (status: planning)
    AG->>AS: runTask(taskId, prompt)
    AS->>G: invoke(AgentState)
    G->>P: plan(prompt)
    P->>K: lookupSimilarTask(prompt)
    K-->>P: cachedPlan | null
    P-->>G: TaskPlan
    G->>E: execute(plan.steps)
    E->>B: navigate / scrape / search
    B-->>E: result
    E-->>G: executionResult
    G->>AN: analyse(result)
    AN-->>G: done | retry | replan
    G->>K: saveExecution(taskId, path, result)
    G->>T: update(status: completed, result)
    AS-->>AG: finalResult
    AG-->>C: 200 { task, result }
```

### Persistent Task Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant AG as AgentController
    participant T as TaskModel
    participant BQ as BullMQ
    participant W as BullMQ Worker
    participant G as LangGraph
    participant AN as AnalyserNode

    C->>AG: POST /api/agent/tasks { mode: 'persistent', condition, interval }
    AG->>T: create task (status: monitoring)
    AG->>BQ: add repeatable job (taskId, interval)
    AG-->>C: 202 { taskId, status: monitoring }

    loop every interval
        BQ->>W: process AgentJob
        W->>G: invoke(AgentState)
        G->>AN: analyse result
        alt condition not met
            AN-->>G: retry
            G->>T: update(lastRun, nextRun)
        else condition met
            AN-->>G: done
            G->>BQ: remove repeatable job
            G->>T: update(status: condition_met)
        end
    end
```

### Credentials Access Flow

```mermaid
sequenceDiagram
    participant E as ExecutionNode (Auth)
    participant CS as CredentialsService
    participant V as VaultModule
    participant AL as AuditLog

    E->>CS: getCredential(credentialId, userId)
    CS->>AL: logAccess(credentialId, userId, taskId)
    CS->>V: decrypt(encryptedValue)
    V-->>CS: plaintext credential
    CS-->>E: credential (in-memory only, never persisted to state)
    E->>E: use credential, then discard
```

---

## Project Structure (New Files)

```
src/
├── configs/
│   └── env.config.ts                        (UPDATED — new vars + SERVICE_NAME enum)
│
└── services/
    ├── ai/
    │   ├── shared/types/types.ai.ts
    │   └── modules/
    │       ├── providers/
    │       │   ├── llm/
    │       │   │   ├── contract/
    │       │   │   │   ├── types.llm.ts
    │       │   │   │   ├── base.llm.ts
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
    │       │           └── qdrant.vectorstore.ts
    │       │
    │       ├── knowledge/
    │       │   ├── domain/
    │       │   │   └── service.knowledge.ts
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
    │       │
    │       └── agent/
    │           ├── api/
    │           │   ├── router.agent.ts
    │           │   ├── controller.agent.ts
    │           │   └── schema.agent.ts
    │           ├── domain/
    │           │   ├── service.agent.ts
    │           │   ├── graph.agent.ts
    │           │   ├── state.agent.ts
    │           │   └── job.agent.ts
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
    │   │   └── service.browser.ts
    │   ├── shared/types/types.browser.ts
    │   └── modules/
    │       ├── engines/
    │       │   ├── contract/
    │       │   │   ├── types.engine.ts
    │       │   │   ├── base.engine.ts
    │       │   │   └── factory.engine.ts
    │       │   └── implementations/
    │       │       ├── firefox.engine.ts
    │       │       └── chromium.engine.ts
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
                └── service.vault.ts
```

---

## Components and Types

### 1. Shared AI Types (`types.ai.ts`)

```typescript
type AgentState = {
  taskId: string
  userId: string
  prompt: string
  plan: TaskPlan | null
  mode: 'on-demand' | 'persistent'
  currentNode: string
  executionPath: string[]
  browserSessionId: string | null
  networkLog: NetworkRequest[]
  scrapedData: any[]
  searchResults: SearchResult[]
  analysisResult: 'done' | 'retry' | 'replan' | null
  retryCount: number
  replanCount: number
  error: string | null
  result: any
}

type TaskPlan = {
  steps: PlanStep[]
  estimatedMode: 'on-demand' | 'persistent'
  condition?: string
  interval?: number
}

type PlanStep = {
  node: 'browser' | 'scraper' | 'search' | 'auth' | 'notify'
  action: string
  params: Record<string, any>
}

type NetworkRequest = {
  url: string
  method: string
  status: number
  responseTimeMs: number
  payloadSizeBytes: number
  usedByNode: boolean
  proxyUsed: string
  blocked: boolean
}

type SearchResult = {
  url: string
  title: string
  snippet: string
}
```

### 2. Provider Types

```typescript
// LLM — types.llm.ts
type LLMOptions = {
  model?: string
  temperature?: number
  maxTokens?: number
  systemPrompt?: string
}

// base.llm.ts
abstract class BaseLLMProvider {
  abstract generate(prompt: string, options?: LLMOptions): Promise<string>
  abstract generateStructured<T>(prompt: string, schema: ZodSchema<T>, options?: LLMOptions): Promise<T>
}

// Embeddings — types.embeddings.ts / base.embeddings.ts
abstract class BaseEmbeddingsProvider {
  abstract embed(text: string): Promise<number[]>
  abstract embedBatch(texts: string[]): Promise<number[][]>
}

// Vector Store — types.vectorstore.ts
type VectorSearchResult = {
  id: string
  score: number
  payload: object
}

// base.vectorstore.ts
abstract class BaseVectorStoreProvider {
  abstract upsert(collection: string, id: string, vector: number[], payload: object): Promise<void>
  abstract search(collection: string, vector: number[], topK: number, filter?: object): Promise<VectorSearchResult[]>
  abstract delete(collection: string, id: string): Promise<void>
}
```

### 3. Browser Engine Types

```typescript
// types.engine.ts
type EngineOptions = {
  fingerprint: BrowserFingerprint
  proxy?: ProxyConfig
  headless: boolean
}

type BrowserFingerprint = {
  userAgent: string
  viewport: { width: number; height: number }
  locale: string
  timezone: string
  platform: string
  canvasNoise: number
  webglVendor: string
  webglRenderer: string
  audioContextSeed: number
}

// base.engine.ts
abstract class BaseBrowserEngine {
  abstract launch(options: EngineOptions): Promise<BaseBrowserContext>
  abstract close(): Promise<void>
}

abstract class BaseBrowserContext {
  abstract navigate(url: string): Promise<void>
  abstract click(selector: string): Promise<void>
  abstract fill(selector: string, value: string): Promise<void>
  abstract evaluate<T>(fn: () => T): Promise<T>
  abstract screenshot(): Promise<Buffer>
  abstract getNetworkLog(): NetworkRequest[]
  abstract close(): Promise<void>
}
```

### 4. CAPTCHA Solver Types

```typescript
// types.captcha.ts
type CaptchaChallenge = {
  type: 'recaptcha_v2' | 'recaptcha_v3' | 'hcaptcha' | 'turnstile' | 'image'
  siteKey?: string
  pageUrl: string
  imageBase64?: string
}

// base.captcha.ts
abstract class BaseCaptchaSolver {
  abstract solve(challenge: CaptchaChallenge): Promise<string>
  abstract reportSuccess(challengeId: string): Promise<void>
  abstract reportFailure(challengeId: string): Promise<void>
}
```

### 5. Credentials Types

```typescript
// types.credentials.ts
type ICredential = {
  _id: ObjectId
  userId: string
  platform: string
  label: string
  encryptedValue: string   // AES-256-GCM, stored only
  iv: string
  authTag: string
  createdAt: Date
  updatedAt: Date
  revokedAt?: Date
}

type CredentialInput = {
  platform: string
  label: string
  value: string            // plaintext, accepted only on write, never returned
}
```

---

## Data Models

### Task Model (`model.tasks.ts`)

```typescript
type ITask = {
  _id: ObjectId
  userId: string
  prompt: string
  mode: 'on-demand' | 'persistent'
  status: 'planning' | 'executing' | 'completed' | 'failed' | 'monitoring' | 'condition_met' | 'cancelled'
  plan: TaskPlan | null
  executionPath: string[]
  result: any
  error: string | null
  retryCount: number
  replanCount: number
  condition?: string
  interval?: number
  bullJobId?: string
  lastRunAt?: Date
  nextRunAt?: Date
  networkLog: NetworkRequest[]
  createdAt: Date
  updatedAt: Date
}
```

### Task Memory Model (`model.taskmemory.ts`)

```typescript
type ITaskMemory = {
  _id: ObjectId
  userId: string
  promptEmbedding: number[]   // stored in Qdrant, referenced here by qdrantId
  qdrantId: string
  canonicalPrompt: string
  executionPath: string[]
  successRate: number
  runCount: number
  lastUsedAt: Date
  createdAt: Date
}
```

### Bypass Memory Model (`model.bypassmemory.ts`)

```typescript
type IBypassMemory = {
  _id: ObjectId
  userId: string
  domain: string
  technique: string           // e.g. 'camoufox_default', 'capsolver_hcaptcha'
  successRate: number
  runCount: number
  successCount: number
  lastRunAt: Date
  trendDirection: 'improving' | 'degrading' | 'stable'
  notes: string[]
  createdAt: Date
}
```

### Credential Audit Log

```typescript
// types.credentials.ts
type ICredentialAuditEntry = {
  credentialId: string
  userId: string
  taskId: string
  accessedAt: Date
  action: 'read' | 'created' | 'updated' | 'revoked'
  // never stores credential value
}
```

---

## Algorithmic Pseudocode

### LangGraph Node Routing

```pascal
ALGORITHM routeAfterAnalysis(state: AgentState)
INPUT: state containing analysisResult, retryCount, replanCount
OUTPUT: nextNode: string

BEGIN
  IF state.analysisResult = 'done' THEN
    RETURN 'END'
  END IF

  IF state.analysisResult = 'retry' THEN
    IF state.retryCount >= MAX_RETRIES THEN
      RETURN 'analyser'   // escalate to replan
    END IF
    RETURN state.currentNode  // back to same execution node
  END IF

  IF state.analysisResult = 'replan' THEN
    IF state.replanCount >= MAX_REPLANS THEN
      RETURN 'FAIL'
    END IF
    RETURN 'planner'  // back to start with failure context
  END IF

  RETURN 'FAIL'
END
```

### Planner Node Algorithm

```pascal
ALGORITHM plannerNode(state: AgentState)
INPUT: state with prompt, userId, optional prior error
OUTPUT: updated state with plan

BEGIN
  // Check knowledge cache first
  embedding ← embeddingsProvider.embed(state.prompt)
  similar ← knowledgeService.searchTaskMemory(embedding, userId, threshold: 0.92)

  IF similar EXISTS AND similar.successRate > 0.7 THEN
    state.plan ← similar.executionPath as plan
    RETURN state
  END IF

  // Build LLM prompt with context
  context ← buildPlannerPrompt(state.prompt, state.error, state.executionPath)
  raw ← llmProvider.generateStructured(context, TaskPlanSchema)

  state.plan ← raw
  state.executionPath ← []
  state.analysisResult ← null

  RETURN state
END
```

### Bypass Technique Selection

```pascal
ALGORITHM selectBypassTechnique(domain: string, userId: string)
INPUT: domain string, userId
OUTPUT: technique: string

BEGIN
  techniques ← bypassMemory.getForDomain(domain, userId)

  IF techniques IS EMPTY THEN
    RETURN DEFAULT_BYPASS_TECHNIQUE
  END IF

  // Sort by success rate descending, filter out degrading techniques below threshold
  viable ← techniques
    .filter(t => NOT (t.trendDirection = 'degrading' AND t.successRate < 0.3))
    .sortBy(t => t.successRate DESC)

  IF viable IS EMPTY THEN
    RETURN DEFAULT_BYPASS_TECHNIQUE
  END IF

  RETURN viable[0].technique
END
```

### AES-256 Vault Encrypt/Decrypt

```pascal
ALGORITHM encrypt(plaintext: string, key: Buffer)
INPUT: plaintext string, 32-byte AES key
OUTPUT: { encryptedValue, iv, authTag }

BEGIN
  iv ← crypto.randomBytes(12)   // 96-bit IV for GCM
  cipher ← crypto.createCipheriv('aes-256-gcm', key, iv)
  encrypted ← cipher.update(plaintext, 'utf8', 'hex') + cipher.final('hex')
  authTag ← cipher.getAuthTag().toString('hex')
  RETURN { encryptedValue: encrypted, iv: iv.toString('hex'), authTag }
END

ALGORITHM decrypt(encryptedValue, iv, authTag, key)
INPUT: encrypted hex string, iv hex, authTag hex, 32-byte AES key
OUTPUT: plaintext string

BEGIN
  decipher ← crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'))
  decipher.setAuthTag(Buffer.from(authTag, 'hex'))
  plain ← decipher.update(encryptedValue, 'hex', 'utf8') + decipher.final('utf8')
  RETURN plain
END
```

### Browser Pool Session Lifecycle

```pascal
ALGORITHM acquireSession(domain: string, userId: string)
INPUT: domain, userId
OUTPUT: browserContext or error

BEGIN
  // Check if pool has idle instance
  instance ← pool.getIdleInstance()

  IF instance IS NULL THEN
    IF pool.activeCount >= MAX_POOL_SIZE THEN
      THROW PoolExhaustedError
    END IF
    instance ← engineFactory.launch(config.browserEngine)
    pool.add(instance)
  END IF

  fingerprint ← fingerprintService.generate(domain)
  proxy ← proxyRotator.selectForDomain(domain)
  context ← instance.newContext({ fingerprint, proxy })
  session ← sessionManager.register(context, userId, domain)

  RETURN session
END

ALGORITHM releaseSession(sessionId: string)
INPUT: sessionId
OUTPUT: void

BEGIN
  session ← sessionManager.get(sessionId)
  networkLog ← session.context.getNetworkLog()
  networkInterceptor.processLog(networkLog)  // update bypass/filter memory
  session.context.close()
  sessionManager.unregister(sessionId)
  // Full cleanup: cookies, cache, localStorage, sessionStorage, IndexedDB, SW all wiped
END
```

---

## Key Functions with Formal Specifications

### `AgentService.runTask()`

**Preconditions:**
- `taskId` exists in DB, owned by `userId`
- `task.status` is `'planning'`
- LLM provider is reachable (validated at startup)

**Postconditions:**
- `task.status` is `'completed'` or `'failed'` (never left in `'executing'`)
- If completed: `task.result` is non-null
- If failed: `task.error` contains human-readable failure reason
- `task.executionPath` reflects every node visited

**Loop Invariants (LangGraph cycle):**
- `state.retryCount` monotonically increases, bounded by `MAX_RETRIES`
- `state.replanCount` monotonically increases, bounded by `MAX_REPLANS`
- `state.executionPath` only grows — never shrinks mid-execution

### `CredentialsService.getCredential()`

**Preconditions:**
- `credentialId` exists in DB
- `credential.userId === requestingUserId` (enforced at query level)
- `credential.revokedAt` is null

**Postconditions:**
- Returns plaintext value only within the calling function scope
- Plaintext never written to DB, logs, or AgentState
- Audit log entry created with timestamp, taskId, userId — no credential value

### `BrowserService.acquireSession()`

**Preconditions:**
- `pool.activeCount < MAX_POOL_SIZE`
- A valid proxy exists for the requested domain (or default proxy applies)

**Postconditions:**
- Returns a fully configured `BaseBrowserContext` with fingerprint applied
- Session registered in SessionManager with userId scope
- `pool.activeCount` incremented by 1

**Loop Invariants:**
- N/A (no loops — single acquire operation)

### `KnowledgeService.searchTaskMemory()`

**Preconditions:**
- `embedding` is a valid float vector of the expected dimensionality
- Qdrant connection is healthy

**Postconditions:**
- Returns top matching `ITaskMemory` if similarity score ≥ threshold
- Returns `null` if no match above threshold — caller falls back to LLM planning
- Never throws on Qdrant timeout — catches and returns `null` (graceful degradation)

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Env var validation rejects invalid key formats

*For any* string provided as `CREDENTIAL_ENCRYPTION_KEY`, the Zod schema should accept it if and only if it is a non-empty hex string of at least 64 characters; all other strings should be rejected with a validation error.

**Validates: Requirements 1.1.3**

### Property 2: Env var validation rejects unknown engine names

*For any* string provided as `BROWSER_ENGINE`, the Zod schema should accept only `'firefox'` and `'chromium'`; all other values should fail validation.

**Validates: Requirements 1.1.4**

### Property 3: Registry resolve throws on unknown provider names

*For any* registry (LLMRegistry, EmbeddingsRegistry, VectorStoreRegistry) and any string that was not previously registered, calling `resolve(name)` must throw a descriptive error — it must never return `undefined` or `null`.

**Validates: Requirements 2.1.3, 2.2.2, 2.3.2**

### Property 4: generateStructured throws on schema mismatch

*For any* LLM response that does not conform to the provided Zod schema, `generateStructured()` must throw — it must never return a value that violates the schema.

**Validates: Requirements 2.1.5**

### Property 5: Vector store errors always re-thrown as VectorStoreError

*For any* error thrown internally by the Qdrant client, the `QdrantVectorStore` wrapper must catch it and re-throw it as a typed `VectorStoreError` — raw Qdrant errors must never propagate to callers.

**Validates: Requirements 2.3.5**

### Property 6: Vault encrypt/decrypt round-trip

*For any* plaintext string and valid 32-byte key, encrypting then decrypting must return the original plaintext: `decrypt(encrypt(plaintext, key), key) === plaintext`. Additionally, encrypting the same plaintext twice must produce two different IVs.

**Validates: Requirements 3.1.1, 3.1.2, 3.2.3, 3.2.5**

### Property 7: Auth-tag tamper detection

*For any* valid `{ encryptedValue, iv, authTag }` tuple, mutating the `authTag` before calling `decrypt()` must always throw `CredentialDecryptionError` — tampered ciphertext is never silently decrypted.

**Validates: Requirements 3.1.3**

### Property 8: Revoked credentials always rejected

*For any* credential that has been revoked (has a non-null `revokedAt`), calling `getCredential()` must always throw `CredentialRevokedError` — never return the credential value.

**Validates: Requirements 3.2.7**

### Property 9: Credential list API response never contains plaintext values

*For any* number of stored credentials belonging to a user, the `GET /api/credentials` response array must never contain a field named `value` or any plaintext credential data — only metadata (`credentialId`, `platform`, `label`, `createdAt`).

**Validates: Requirements 3.3.2**

### Property 10: Authenticated routes always reject unauthenticated requests

*For any* request to `/api/agent/*` or `/api/credentials/*` without a valid auth token, the response must be a 401 — no data is ever returned to unauthenticated callers.

**Validates: Requirements 3.3.5, 6.7.5**

### Property 11: Every credential operation writes an audit entry

*For any* call to `create`, `getCredential`, `update`, or `revoke` on `CredentialsService`, exactly one audit entry must be written — and that entry must never contain the credential plaintext value.

**Validates: Requirements 3.4.1, 3.4.2, 3.4.3**

### Property 12: Browser pool count stays within bounds

*For any* sequence of `acquireSession` and `releaseSession` calls, the pool's active session count must always remain in `[0, BROWSER_POOL_SIZE]`. Any `acquireSession` call when the count equals `BROWSER_POOL_SIZE` must throw `PoolExhaustedError`.

**Validates: Requirements 4.2.1, 4.2.2, 4.2.4**

### Property 13: Domain concurrency limit enforced

*For any* domain, the number of simultaneously active sessions for that domain must never exceed `MAX_CONCURRENT_PER_DOMAIN`.

**Validates: Requirements 4.2.5**

### Property 14: Session ownership enforced on every access

*For any* session accessed with a `userId` that does not match the session's registered owner, `getSession()` must always throw `SessionOwnershipError` — never return the session.

**Validates: Requirements 4.3.2**

### Property 15: Fingerprint completeness for any domain

*For any* domain string passed to `FingerprintService.generate()`, the returned `BrowserFingerprint` must contain all required fields (`userAgent`, `viewport`, `locale`, `timezone`, `platform`, `canvasNoise`, `webglVendor`, `webglRenderer`, `audioContextSeed`) with valid types, and `canvasNoise` must be within its valid float range.

**Validates: Requirements 4.4.1, 4.4.3, 4.4.4**

### Property 16: Fingerprints are unique per session for the same domain

*For any* domain, two consecutive calls to `FingerprintService.generate()` must return fingerprints that differ in at least one field — the same fingerprint must never be reused across sessions.

**Validates: Requirements 4.4.5**

### Property 17: Failed proxy deprioritised after marking

*For any* proxy P in the pool, after `markFailed(P.id, domain)` is called, a subsequent `selectForDomain(domain)` must not return P when any unfailed proxy is available.

**Validates: Requirements 4.5.2**

### Property 18: Empty proxy pool throws NoProxyAvailableError

*For any* call to `selectForDomain` when the proxy pool is empty, the result must always be a thrown `NoProxyAvailableError` — never a silent fallback to a direct connection.

**Validates: Requirements 4.5.4**

### Property 19: Network log entries always contain all required fields

*For any* HTTP request made through an intercepted `IBrowserContext`, the corresponding log entry must contain all required fields: `url`, `method`, `status`, `responseTimeMs`, `payloadSizeBytes`, `proxyUsed`, `blocked`, and `usedByNode` (defaulting to `false`).

**Validates: Requirements 4.6.2, 4.6.3**

### Property 20: Confirmed block-list patterns abort matching requests

*For any* URL that matches a confirmed block-list pattern for the current domain, the `NetworkInterceptor` must abort the request before it reaches the network — the request must never complete.

**Validates: Requirements 4.6.4**

### Property 21: Search results always contain required fields

*For any* search query, every `SearchResult` returned by `SearchService.query()` must contain non-empty `url`, `title`, and `snippet` fields.

**Validates: Requirements 4.8.1**

### Property 22: CAPTCHA solver failure recorded in BypassMemory

*For any* solver failure event for a given domain and technique, `BypassMemory` must contain an updated record for that domain/technique pair with the failure reflected in `successRate` and `runCount`.

**Validates: Requirements 4.9.4**

### Property 23: Task memory save/search round-trip

*For any* userId, prompt, and execution path saved via `TaskMemoryService.save()`, a subsequent `search()` with the same embedding and a threshold below the similarity score must return that saved entry — the system must be able to retrieve what it stored.

**Validates: Requirements 5.1.1, 5.1.2**

### Property 24: successRate always bounded in [0, 1]

*For any* sequence of success/failure calls to `recordResult`, the resulting `successRate` for any task memory entry must always remain within the closed interval `[0.0, 1.0]`.

**Validates: Requirements 5.1.3**

### Property 25: Knowledge search respects userId isolation

*For any* userId, `TaskMemoryService.search()` must never return entries belonging to a different userId — all results must belong to the querying user.

**Validates: Requirements 5.1.4**

### Property 26: Qdrant unavailability never crashes the planner

*For any* knowledge operation where the underlying Qdrant call throws (timeout, connection error, etc.), the operation must return `null` or a safe default — it must never propagate the exception to the caller.

**Validates: Requirements 5.1.5**

### Property 27: Bypass technique selection respects ranking and exclusions

*For any* domain with multiple technique records, `selectBestTechnique()` must return the technique with the highest `successRate` among those not excluded by the degrading+low-success filter. Techniques where `successRate < 0.3` and `trendDirection === 'degrading'` must never be selected when any viable alternative exists.

**Validates: Requirements 5.2.1, 5.2.5**

### Property 28: Output filter pending/confirmed state machine

*For any* URL pattern that transitions from `'pending'` to `'confirmed'` via `confirmBlock()`, subsequent calls to `getBlockList(domain)` must include that pattern — and patterns that have not been explicitly confirmed must never appear in `getBlockList()`.

**Validates: Requirements 5.3.2, 5.3.4**

### Property 29: Agent state array fields only grow (append semantics)

*For any* state update applied by an execution node, the `executionPath`, `networkLog`, `scrapedData`, and `searchResults` arrays must be strictly longer or equal in length after the update — existing entries must never be removed or overwritten.

**Validates: Requirements 6.1.3, 6.4.1, 6.4.2, 6.4.3, 6.4.6**

### Property 30: createInitialState produces fully initialised state

*For any* valid `(taskId, userId, prompt, mode)` input tuple, `createInitialState()` must return an `AgentState` where every field is non-undefined: arrays are `[]`, nullables are `null`, and counters are `0`.

**Validates: Requirements 6.1.4**

### Property 31: Planner cache hit/miss routing is correct

*For any* state where the knowledge cache returns a match with similarity ≥ 0.92 and `successRate ≥ 0.7`, the planner must use the cached plan without calling the LLM. *For any* state where no such match exists, the LLM must be called.

**Validates: Requirements 6.2.1, 6.2.2**

### Property 32: LLM error sets state.error and stops progression

*For any* LLM failure during planning, the returned state must have `state.error` set to a non-null value and `state.analysisResult` set to trigger the FAIL route — the planner must never return a state where `plan` is null and `error` is also null.

**Validates: Requirements 6.2.4**

### Property 33: analyser routing is exhaustive and correct

*For any* `analysisResult` value in `{ 'done', 'retry', 'replan' }`, the conditional edge function must return one of `{ 'END', currentExecutionNode, 'planner', '__FAIL__' }` — it must never return an unrecognised node name or undefined.

**Validates: Requirements 6.3.2, 6.3.3**

### Property 34: Auth execution node never persists credentials in state

*For any* call to `authExecutionNode`, the returned `AgentState` must not contain any field that holds a plaintext credential value — credentials are used in-memory only and must not be written to the state object.

**Validates: Requirements 6.4.4**

### Property 35: Execution nodes always return state, never throw

*For any* error condition encountered inside an execution node (browser failure, network error, etc.), the node must return an updated `AgentState` with `state.error` set — it must never throw an exception that propagates out of the node.

**Validates: Requirements 6.4.5**

### Property 36: Retry escalates to replan at MAX_RETRIES

*For any* state where `retryCount >= MAX_RETRIES` and the analyser would return `'retry'`, the analyser must escalate to `'replan'` instead — the retry limit must be strictly enforced.

**Validates: Requirements 6.5.3**

### Property 37: Replan escalates to FAIL at MAX_REPLANS

*For any* state where `replanCount >= MAX_REPLANS` and the analyser would return `'replan'`, the analyser must set `state.error` and return `'done'` (triggering the FAIL terminal) — infinite replan loops are impossible.

**Validates: Requirements 6.5.4**

### Property 38: Tasks are always scoped to requesting userId

*For any* `TaskService.getByUser(userId)` call, every returned task must have `task.userId === userId` — cross-user task data must never be returned.

**Validates: Requirements 6.6.4**

### Property 39: New tasks always start in 'planning' status

*For any* valid call to `TaskService.create()`, the returned task document must have `status === 'planning'` — no other initial status is valid.

**Validates: Requirements 6.6.2**

### Property 40: Invalid request bodies always return validation errors

*For any* request body that fails the route's Zod schema validation, the response must be a validation error — no partial processing or data mutation must occur for invalid inputs.

**Validates: Requirements 6.7.7**

---

## Error Handling

### Error Scenario 1: LLM Provider Unavailable

**Condition**: OpenRouter (or configured provider) returns 5xx or times out during planning.  
**Response**: `PlannerNode` catches error, sets `state.error = 'LLM provider unavailable'`, routes to `FAIL`.  
**Recovery**: Task marked `failed` with human-readable message. Retry is user-initiated.

### Error Scenario 2: Browser Pool Exhausted

**Condition**: `pool.activeCount >= MAX_POOL_SIZE` on `acquireSession()`.  
**Response**: Execution node throws `PoolExhaustedError`, BullMQ job retries with backoff.  
**Recovery**: Job re-queued automatically; retries up to `MAX_RETRIES` before marking failed.

### Error Scenario 3: Credential Decryption Failure

**Condition**: `CREDENTIAL_ENCRYPTION_KEY` rotated without re-encryption, or corrupted ciphertext.  
**Response**: `VaultModule.decrypt()` throws; `CredentialsService` catches and throws `CredentialDecryptionError` without leaking partial plaintext.  
**Recovery**: Task fails with `'Credential access error — contact support'`. No credential data in error payload.

### Error Scenario 4: CAPTCHA Solver Failure

**Condition**: All registered solvers fail for a challenge.  
**Response**: Execution node records failure in `BypassMemory` for the domain. `AnalyserNode` receives failure, routes to `replan` if `replanCount < MAX_REPLANS`, else `FAIL`.  
**Recovery**: Next replan attempt tries alternate proxy/fingerprint before re-attempting bypass. Solver failure statistics updated for future technique selection.

### Error Scenario 5: Qdrant Unavailable

**Condition**: Qdrant connection times out during `KnowledgeService` operations.  
**Response**: All knowledge operations catch and return safe defaults (`null` for lookups, no-op for writes).  
**Recovery**: Agent continues without knowledge — falls back to fresh LLM planning. Qdrant unavailability never crashes the agent.

### Error Scenario 6: Persistent Task Condition Check Failure

**Condition**: BullMQ worker fails on a persistent task run (exception thrown).  
**Response**: BullMQ retries automatically per job options. `task.error` updated on each failure.  
**Recovery**: After exhausting retries, task marked `failed`. User notified via pluggable notify interface if configured.

---

## Testing Strategy

### Unit Testing Approach

Test each service and node in isolation using mocked dependencies. Focus on specific examples, edge cases, and error conditions — not general coverage (property tests handle that):

- `PlannerNode` — mock LLM provider, mock KnowledgeService; verify plan shape for various prompt types; verify cache hit/miss routing (Properties 31, 32)
- `AnalyserNode` — test all routing branches (done/retry/replan) with mock state; verify escalation at MAX_RETRIES and MAX_REPLANS (Properties 36, 37)
- `VaultModule` — test encrypt/decrypt round-trip; test auth-tag tamper detection (Properties 6, 7)
- `ProxyRotator` — test failure marking and empty-pool error (Properties 17, 18)
- `FingerprintService` — assert all required fields present and within valid ranges (Property 15)
- `TaskMemoryService` — save/search round-trip with mock Qdrant; verify null return on unavailability (Properties 23, 26)
- `BypassMemoryService` — verify selection ranking and exclusion logic (Property 27)

### Property-Based Testing Approach

**Property Test Library**: `fast-check`

Each property test must run a minimum of **100 iterations** and include a comment tag in the format:

```
// Feature: ai-web-agent-platform, Property N: <property_text>
```

Properties to implement as fast-check property tests:

| Property | Test description |
|----------|-----------------|
| 1 | Generate arbitrary strings → only valid 64+ hex chars pass `CREDENTIAL_ENCRYPTION_KEY` validation |
| 2 | Generate arbitrary strings → only `'firefox'` and `'chromium'` pass `BROWSER_ENGINE` validation |
| 3 | Generate arbitrary unregistered names → all three registries throw on `resolve()` |
| 4 | Generate responses not matching schema → `generateStructured()` always throws |
| 5 | Generate arbitrary Qdrant errors → `QdrantVectorStore` always re-throws as `VectorStoreError` |
| 6 | Generate arbitrary plaintexts → `decrypt(encrypt(x)) === x`; two encryptions produce different IVs |
| 7 | Generate valid ciphertexts, mutate authTag → `decrypt()` always throws `CredentialDecryptionError` |
| 8 | Generate revoked credentials → `getCredential()` always throws `CredentialRevokedError` |
| 9 | Generate any number of credentials → list API response never contains a `value` field |
| 10 | Generate requests without auth tokens → all protected routes return 401 |
| 11 | Generate any credential operation → exactly one audit entry written, never containing plaintext |
| 12 | Generate acquire/release sequences → pool count always stays in `[0, BROWSER_POOL_SIZE]` |
| 13 | Generate concurrent sessions per domain → count never exceeds `MAX_CONCURRENT_PER_DOMAIN` |
| 14 | Generate sessions accessed with wrong userId → always throws `SessionOwnershipError` |
| 15 | Generate arbitrary domain strings → fingerprint always has all required fields with valid types |
| 16 | Generate same domain twice → two consecutive fingerprints always differ |
| 17 | Generate proxy pools with failures → failed proxies never selected when alternatives exist |
| 18 | Generate empty proxy pool → `selectForDomain` always throws `NoProxyAvailableError` |
| 19 | Generate arbitrary requests → log entries always have all required fields |
| 20 | Generate URLs matching block patterns → requests always aborted |
| 21 | Generate arbitrary queries → all `SearchResult` items have non-empty `url`, `title`, `snippet` |
| 22 | Generate solver failures → `BypassMemory` updated with correct domain/technique entry |
| 23 | Generate userId + prompt + path → save then search returns the saved entry |
| 24 | Generate success/failure sequences → `successRate` always in `[0.0, 1.0]` |
| 25 | Generate multi-user memory → search never returns other user's entries |
| 26 | Generate Qdrant errors → knowledge operations return `null`, never throw |
| 27 | Generate technique records with mixed rates → selection respects ranking and exclusions |
| 28 | Generate pending patterns → only confirmed patterns appear in `getBlockList()` |
| 29 | Generate state updates → array fields only grow, never shrink |
| 30 | Generate (taskId, userId, prompt, mode) tuples → `createInitialState` always returns fully initialised state |
| 31 | Generate cache hits/misses → planner routes to LLM or cache correctly based on thresholds |
| 32 | Generate LLM failures → returned state always has `error` set and never has a non-null plan |
| 33 | Generate analysisResult values → routing function always returns a valid known node name |
| 34 | Generate auth execution runs → returned state never contains a plaintext credential field |
| 35 | Generate execution node errors → nodes always return state, never throw |
| 36 | Generate states at MAX_RETRIES + 'retry' result → analyser always escalates to 'replan' |
| 37 | Generate states at MAX_REPLANS + 'replan' result → analyser always sets error and returns 'done' |
| 38 | Generate userId + task queries → all results always have matching userId |
| 39 | Generate task creation inputs → created tasks always have status 'planning' |
| 40 | Generate invalid request bodies → all routes always return validation error |

### Integration Testing Approach

- Agent graph end-to-end with mock browser engine: submit prompt → verify task lifecycle (planning → executing → completed)
- Credentials CRUD: create → retrieve (verify plaintext match) → revoke → retrieve (verify rejection)
- BullMQ persistent task: register job → verify repeatable job in queue → simulate condition met → verify job removed
- Provider registry: register mock provider → resolve by name → verify correct implementation called
- Vector store pluggability: register a mock `IVectorStoreProvider` → verify `KnowledgeService` uses it without modification

---

## Performance Considerations

- **Browser pool size** configurable via `BROWSER_POOL_SIZE` env var; default 5 concurrent instances
- **LangGraph invocation** is async throughout — no blocking calls in the graph
- **Vector search** uses Qdrant's HNSW index — sub-10ms at expected knowledge store scale
- **Network log processing** deferred to session release, not in the hot path of execution
- **BullMQ concurrency** set to 1 per queue by default (matches existing `BaseQueue`); agent queue can be configured separately
- **Embedding calls** batched where possible (output filter memory updates)

---

## Security Considerations

- **Credential isolation**: `userId` enforced at the MongoDB query level on all credential reads — no application-layer-only check
- **Plaintext never persisted**: `AgentState.credentialId` only; raw value fetched in-memory, used, discarded
- **AES-256-GCM**: authenticated encryption — decryption detects tampered ciphertext via auth tag
- **Key never stored with data**: `CREDENTIAL_ENCRYPTION_KEY` is an environment variable; vault collection never contains the key
- **Audit log scrubbing**: Logger utility configured to scrub known sensitive field names from all log output
- **Browser isolation**: each task gets a fresh `BrowserContext` — no state leaks between users or tasks
- **Vector store namespacing**: all Qdrant payloads include `userId` field; queries always filter by it
- **Input validation**: all API routes use Zod schemas — no raw request data reaches service layer

---

## Dependencies

### New npm Packages Required

| Package | Purpose |
|---------|---------|
| `@langchain/langgraph` | LangGraph agent framework |
| `@langchain/core` | LangChain core (LLM/embeddings interfaces) |
| `@langchain/openai` | OpenAI-compatible LLM client (used by OpenRouter) |
| `@qdrant/js-client-rest` | Qdrant vector store client |
| `camoufox-js` | Firefox stealth engine |
| `playwright` | Browser automation (Chromium engine) |
| `playwright-extra` | Playwright plugin framework |
| `puppeteer-extra-plugin-stealth` | Stealth plugin for Chromium engine |
| `axios` | HTTP client for OpenRouter API (already installed) |

### New Infrastructure

| Service | Purpose | Setup |
|---------|---------|-------|
| Qdrant | Vector store for knowledge memory | Docker: `qdrant/qdrant` |

### New Environment Variables

```env
# Service
SERVICE_NAME=ai   # added to existing enum

# Browser
BROWSER_ENGINE=firefox
BROWSER_POOL_SIZE=5

# Vector Store (provider-agnostic — read by any IVectorStoreProvider implementation)
DEFAULT_VECTOR_STORE_PROVIDER=qdrant
DEFAULT_VECTOR_STORE_URL=http://localhost:6333
DEFAULT_VECTOR_STORE_COLLECTION=agent_knowledge

# Credentials Vault
CREDENTIAL_ENCRYPTION_KEY=   # 32-byte hex key, required

# LLM Provider
DEFAULT_LLM_PROVIDER=openrouter
DEFAULT_LLM_API_KEY=
DEFAULT_LLM_MODEL=openai/gpt-4o
DEFAULT_LLM_URL=               # optional — required for self-hosted providers

# Embeddings Provider
DEFAULT_EMBEDDINGS_PROVIDER=ollama
DEFAULT_EMBEDDINGS_API_KEY=    # optional — required for cloud embeddings providers
DEFAULT_EMBEDDINGS_MODEL=nomic-embed-text
DEFAULT_EMBEDDINGS_URL=http://localhost:11434

# Agent Limits
AGENT_MAX_RETRIES=3
AGENT_MAX_REPLANS=2
```
