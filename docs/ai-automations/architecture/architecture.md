# [Project Name TBD] — Architecture

## Language & Runtime

| Decision | Choice | Reason |
|----------|--------|--------|
| Language | TypeScript (strict mode) | Type safety for LangGraph state, pluggable interfaces, node contracts |
| Runtime | Node.js | LangGraph JS, Playwright, BullMQ all native to Node |
| Module system | CommonJS | Consistent with existing project |
| Target | ES2022 | Modern async features |

---

## How It Slots Into The Existing Project

Not a separate project. New services added to existing `src/services/` following the same patterns as `auth` and `queue`.

**Reused — no changes needed:**
- `src/services/queue/` — BullMQ, scheduler node just registers a new job type
- `src/services/auth/` — JWT middleware reused on agent routes
- `src/shared/` — ResponseHandler, RequestHandler, error middleware, logger
- `src/configs/` — Redis config reused, Qdrant config added
- `src/api.ts` — agent router mounted here alongside existing routes

**New services:**
```
src/services/
├── ai/           — top-level AI service
│   └── modules/
│       ├── agent/      — general purpose agent (planner, graph, analyser, tasks)
│       ├── knowledge/  — memory layer (task, bypass, request-filter)
│       └── providers/  — LLM, embeddings, vector store (shared by agent + knowledge)
├── browser/      — web execution tool (one of many future tools)
└── credentials/  — standalone user credential vault
```

The agent is general purpose — it plans, routes, and analyses. `browser/` is just the first tool registered to it. Future tools (desktop, filesystem, APIs) slot in without touching the agent.

One `graph.ts` at `src/services/agent/graph.ts` defines the full LangGraph — all nodes, edges, conditions in one place.

---

## Service Breakdown

### `ai/` — Top-Level AI Service

#### `ai/modules/providers/` — Shared AI Infrastructure
Used by both `agent` and `knowledge`. Neither owns it.

- LLM — pluggable interface + implementations (OpenRouter, etc.)
- Embeddings — pluggable interface + implementations (OpenRouter, Ollama)
- Vector store — pluggable interface + implementations (Qdrant default)

#### `ai/modules/knowledge/` — Memory Layer
Uses providers (embeddings + vector store). Shared across all future AI modules.

- `memory/task/` — learned execution paths + dynamic variable slots per task type
- `memory/bypass/` — learned defense techniques per domain/tool, success rate tracked
- `filters/output/` — learned noise patterns per tool/context (browser: block useless requests, API: ignore irrelevant fields, etc.)

#### `ai/modules/agent/` — General Purpose Agent
Uses providers (LLM) + knowledge. Zero web-specific logic — routes to whatever tools are registered.

- Planner — LLM turns prompt into structured task plan
- Graph — LangGraph definition, all nodes + edges in one place
- Analyser — done / retry / replan decisions
- Tasks — task model + lifecycle management

### `browser/` — Web Execution Tool
The first tool registered to the agent. Fully independent — the agent has no knowledge of browser internals.

#### Browser Engines (User Selects)
Two engines available — same interface, same capabilities, user picks which to use:

**Firefox Engine (Camoufox)**
- Firefox + Juggler protocol (not CDP — less detectable)
- Fingerprint spoofing at C++ level — appears completely native, no JS traces
- Playwright code sandboxed — invisible to the page
- BrowserForge statistical fingerprint distribution — matches real-world traffic patterns
- ~200MB footprint — run more parallel sessions
- Requires Python runtime alongside Node

**Chromium Engine**
- Playwright Chromium + stealth plugin
- Fingerprint spoofing via JS patches — worked around to match Firefox engine capabilities
- CDP protocol — industry standard, wider site compatibility
- Chrome-only site features supported
- No Python dependency

Both engines expose an identical interface — the rest of the system never knows which is running. Engine selected via config, overridable per task.

#### Capabilities (Both Engines)
- Browser instance pool management
- Fingerprint spoofing (canvas, WebGL, audio, navigator, TLS/JA3, HTTP/2, TCP/IP)
- Proxy rotation, failure tracking, residential vs datacenter selection
- Network interception — request/response logging, smart blocking
- Scraping — DOM extraction, pagination, infinite scroll
- Search — web search API queries
- CAPTCHA solving — pluggable solver interface
- Session warm-up, isolation, full cleanup:
  cookies, cache, localStorage, sessionStorage, IndexedDB, service workers all wiped

### `credentials/` — Standalone Credential Vault
Independent. Not owned by any service — any service can call it.

- AES-256 encryption at rest
- Store, update, revoke credentials per user per platform
- Only `credentialId` exposed externally — raw values never leave the service
- Audit log on every access
- Key rotation support

---

## Project Structure (New Additions)

```
src/
├── configs/
│   ├── qdrant.config.ts             — (NEW) Qdrant connection
│   └── env.config.ts                — (UPDATED) new env vars
│
└── services/
    │
    ├── ai/
    │   ├── modules/
    │   │   ├── providers/           — shared AI infrastructure
    │   │   │   ├── llm/             — LLM interface + implementations
    │   │   │   ├── embeddings/      — embeddings interface + implementations
    │   │   │   └── vectorstore/     — vector store interface + implementations
    │   │   │
    │   │   ├── knowledge/           — memory layer (uses providers)
    │   │   │   ├── domain/
    │   │   │   │   └── service.knowledge.ts
    │   │   │   ├── memory/
    │   │   │   │   ├── task/domain/   — learned execution paths per task type
    │   │   │   │   └── bypass/domain/ — learned defense techniques per domain/tool
    │   │   │   └── filters/
    │   │   │       └── output/domain/ — learned noise patterns per tool/context
    │   │   │
    │   │   └── agent/               — general purpose agent (uses providers + knowledge)
    │   │       ├── api/
    │   │       │   ├── router.agent.ts
    │   │       │   ├── controller.agent.ts
    │   │       │   └── schema.agent.ts
    │   │       ├── domain/
    │   │       │   ├── service.agent.ts
    │   │       │   ├── graph.agent.ts   — full LangGraph definition, all nodes + edges
    │   │       │   ├── state.agent.ts   — AgentState type
    │   │       │   └── job.agent.ts
    │   │       └── modules/
    │   │           ├── planner/domain/
    │   │           ├── analyser/domain/
    │   │           └── tasks/domain/
    │   └── shared/
    │       └── types/types.ai.ts
    │
    ├── browser/                     — web execution tool
    │   ├── domain/
    │   │   └── service.browser.ts
    │   ├── modules/
    │   │   ├── engines/             — pluggable browser engines (user selects)
    │   │   │   ├── contract/
    │   │   │   │   ├── types.engine.ts       — engine/context contract types
    │   │   │   │   ├── base.engine.ts        — BaseBrowserEngine abstract class
    │   │   │   │   └── factory.engine.ts     — resolves engine from envConfig.browser.engine
    │   │   │   └── implementations/
    │   │   │       ├── firefox.engine.ts     — Camoufox (Firefox + Juggler, C++ spoofing)
    │   │   │       └── chromium.engine.ts    — Playwright Chromium + stealth plugin
    │   │   ├── captcha/
    │   │   │   └── contract/
    │   │   │       ├── types.captcha.ts
    │   │   │       ├── base.captcha.ts
    │   │   │       └── registry.captcha.ts
    │   │   ├── pool/domain/
    │   │   ├── session/domain/
    │   │   ├── fingerprint/domain/
    │   │   ├── proxy/domain/
    │   │   ├── network/domain/
    │   │   ├── scraper/domain/
    │   │   └── search/domain/
    │   └── shared/
    │       └── types/types.browser.ts
    │
    └── credentials/                 — standalone credential vault
        ├── api/
        │   ├── router.credentials.ts
        │   ├── controller.credentials.ts
        │   └── schema.credentials.ts
        ├── domain/
        │   └── service.credentials.ts
        ├── modules/
        │   └── vault/domain/
        └── shared/
            └── types/types.credentials.ts
```
```

---

## Agent State

Shared state object passed between all LangGraph nodes:

```ts
interface AgentState {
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
```

---

## Pluggable Provider Pattern

Every external provider follows the same interface + registry pattern:

```ts
interface LLMProvider {
  generate(prompt: string, options?: LLMOptions): Promise<string>
}

class OpenRouterLLM implements LLMProvider { ... }

LLMRegistry.register('openrouter', OpenRouterLLM)

// Resolve from config — no core logic changes needed
const llm = LLMRegistry.resolve(config.llm.provider)
```

Same pattern for embeddings, vector store, CAPTCHA solvers. Adding a new provider = implement the interface + one line in the registry.

---

## Queue Integration (Reusing Existing BullMQ)

`scheduler.node.ts` registers agent jobs into the existing BullMQ service:

```ts
import { QueueRegistry } from '@/services/queue/shared/base/registry.queue'

const agentQueue = QueueRegistry.get('agent')
await agentQueue.add('persistent-task', { taskId, plan }, { repeat: { every: interval } })
```

New job type registered — everything else (worker, Redis, monitoring) already handled.

---

## Data Flow

### On-Demand Task
```
POST /api/agent/tasks
    │
    ▼
Controller → Zod validation → Task created (status: planning)
    │
    ▼
Graph runs directly
    ├── Planner Node — knowledge store check → task plan
    ├── Router — LangGraph conditional edges pick nodes
    ├── Execution Nodes — browser / scraper / search / auth
    └── Analyser Node — done / retry / replan
    │
    ▼
Task updated (status: completed / failed) → response returned
```

### Persistent / Monitoring Task
```
POST /api/agent/tasks (mode: persistent)
    │
    ▼
Task created (status: monitoring)
    │
    ▼
Scheduler Node → registers repeatable job in existing BullMQ queue
    │
    [each interval — existing worker picks up job]
    ▼
Full graph runs → Analyser checks condition
    ├── not met → job stays active, next run scheduled
    └── met → job cancelled → task: condition_met
```

---

## API Routes

```ts
// src/api.ts
app.use('/api/agent', authMiddleware('user'), agentRouter)
app.use('/api/agent/dashboard', authMiddleware('user'), agentDashboard)
```

---

## New Environment Variables

```env
# Browser engine (firefox | chromium)
BROWSER_ENGINE=firefox

# Qdrant
QDRANT_URL=http://localhost:6333
QDRANT_COLLECTION=agent_knowledge

# Credential encryption
CREDENTIAL_ENCRYPTION_KEY=

# Default providers (overridable per user)
DEFAULT_LLM_PROVIDER=openrouter
DEFAULT_LLM_API_KEY=
DEFAULT_EMBEDDINGS_PROVIDER=ollama
DEFAULT_EMBEDDINGS_MODEL=nomic-embed-text
DEFAULT_EMBEDDINGS_URL=http://localhost:11434
```
