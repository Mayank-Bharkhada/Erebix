# [Project Name TBD] — Architecture (Hindi)

## Language & Runtime

| Decision | Choice | Reason |
|----------|--------|--------|
| Language | TypeScript (strict mode) | LangGraph state, pluggable interfaces aur node contracts ke liye type safety |
| Runtime | Node.js | LangGraph JS, Playwright, BullMQ sab Node ke native hain |
| Module system | CommonJS | Existing project se consistent |
| Target | ES2022 | Modern async features |

---

## Existing Project Mein Kaise Fits Karta Hai

Yeh alag project nahi hai. Existing `src/services/` mein naye services add ho rahe hain — same patterns follow karte hue jaise `auth` aur `queue` karte hain.

**Reuse hoga — koi changes nahi:**
- `src/services/queue/` — BullMQ, scheduler node sirf ek naya job type register karta hai
- `src/services/auth/` — JWT middleware agent routes par reuse hoga
- `src/shared/` — ResponseHandler, RequestHandler, error middleware, logger
- `src/configs/` — Redis config reuse, Qdrant config add hoga
- `src/api.ts` — agent router yahan existing routes ke saath mount hoga

**Naye services:**
```
src/services/
├── ai/           — top-level AI service
│   └── modules/
│       ├── agent/      — general purpose agent (planner, graph, analyser, tasks)
│       ├── knowledge/  — memory layer (task, bypass, output filter)
│       └── providers/  — LLM, embeddings, vector store (agent + knowledge dono use karte hain)
├── browser/      — web execution tool (future tools mein se pehla)
└── credentials/  — standalone user credential vault (future scope)
```

Agent general purpose hai — plan karta hai, route karta hai, analyse karta hai. `browser/` sirf pehla tool hai jo register hua hai. Future tools (desktop, filesystem, APIs) bina agent ko touch kiye slot in ho sakte hain.

---

## Service Breakdown

### `ai/` — Top-Level AI Service

#### `ai/modules/providers/` — Shared AI Infrastructure
`agent` aur `knowledge` dono use karte hain. Koi bhi inhe own nahi karta.

- LLM — pluggable interface + implementations (OpenRouter, etc.)
- Embeddings — pluggable interface + implementations (OpenRouter, Ollama)
- Vector store — pluggable interface + implementations (Qdrant default)

#### `ai/modules/knowledge/` — Memory Layer
Providers (embeddings + vector store) use karta hai. Sab future AI modules ke saath shared.

- `memory/task/` — har task type ke liye seekhe hue execution paths + dynamic variable slots
- `memory/bypass/` — har domain/tool ke liye seekhi hui defense techniques, success rate tracked
- `filters/output/` — har tool/context ke liye seekhe hue noise patterns
  - Browser: useless network requests block karo
  - API: irrelevant response fields ignore karo
  - Desktop: redundant UI elements skip karo

#### `ai/modules/agent/` — General Purpose Agent
Providers (LLM) + knowledge use karta hai. Zero web-specific logic — jo bhi tools registered hain unhe route karta hai.

- Planner — LLM prompt ko structured task plan mein todta hai
- Graph — LangGraph definition, sab nodes + edges ek jagah
- Analyser — done / retry / replan decisions
- Tasks — task model + lifecycle management

### `browser/` — Web Execution Tool
Agent ke saath registered pehla tool. Fully independent — agent ko browser internals ki koi knowledge nahi.

#### Browser Engines (User Select Karta Hai)
Do engines available hain — same interface, same capabilities, user choose karta hai:

**Firefox Engine (Camoufox)**
- Firefox + Juggler protocol (CDP nahi — kam detectable)
- C++ level fingerprint spoofing — completely native dikhta hai, koi JS traces nahi
- Playwright code sandboxed — page ko invisible
- BrowserForge statistical fingerprint distribution — real-world traffic patterns se match
- ~200MB footprint — zyaada parallel sessions run kar sakte hain
- Node ke saath Python runtime chahiye

**Chromium Engine**
- Playwright Chromium + stealth plugin
- JS patches se fingerprint spoofing — Firefox engine capabilities se match karne ke liye workaround
- CDP protocol — industry standard, wider site compatibility
- Chrome-only site features supported
- Koi Python dependency nahi

Dono engines identical interface expose karte hain — baaki system ko kabhi pata nahi kaunsa engine chal raha hai. Config se engine select hota hai, per task override possible.

#### Capabilities (Dono Engines)
- Browser instance pool management
- Fingerprint spoofing (canvas, WebGL, audio, navigator, TLS/JA3, HTTP/2, TCP/IP)
- Proxy rotation, failure tracking, residential vs datacenter selection
- Network interception — request/response logging, smart blocking
- Scraping — DOM extraction, pagination, infinite scroll
- Search — web search API queries
- CAPTCHA solving — pluggable solver interface
- Session warm-up, isolation, full cleanup:
  cookies, cache, localStorage, sessionStorage, IndexedDB, service workers sab wipe

### `credentials/` — Standalone Credential Vault (Future Scope)
Independent. Koi bhi service ise call kar sakti hai.

Credentials general hain — platform aur type se define hote hain:
```ts
{
  userId: 'user_123',
  platform: 'instagram',      // ya 'amazon', 'openai', kuch bhi
  type: 'username-password',  // ya 'api-key', 'oauth-token'
  data: { ... }               // encrypted, platform-specific
}
```

- AES-256 encryption at rest
- Store, update, revoke credentials per user per platform
- Sirf `credentialId` externally expose hota hai — raw values service se kabhi nahi nikalte
- Har access par audit log
- Key rotation support

---

## Project Structure (Naye Additions)

```
src/
├── configs/
│   ├── qdrant.config.ts             — (NEW) Qdrant connection
│   └── env.config.ts                — (UPDATED) naye env vars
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
    │   │   ├── knowledge/           — memory layer (providers use karta hai)
    │   │   │   ├── domain/
    │   │   │   │   └── service.knowledge.ts
    │   │   │   ├── memory/
    │   │   │   │   ├── task/domain/   — har task type ke liye seekhe hue execution paths
    │   │   │   │   └── bypass/domain/ — har domain/tool ke liye seekhi hui defense techniques
    │   │   │   └── filters/
    │   │   │       └── output/domain/ — har tool/context ke liye seekhe hue noise patterns
    │   │   │
    │   │   └── agent/               — general purpose agent (providers + knowledge use karta hai)
    │   │       ├── api/
    │   │       │   ├── router.agent.ts
    │   │       │   ├── controller.agent.ts
    │   │       │   └── schema.agent.ts
    │   │       ├── domain/
    │   │       │   ├── service.agent.ts
    │   │       │   ├── graph.agent.ts   — poora LangGraph definition, sab nodes + edges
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
    │   │   ├── engines/             — pluggable browser engines (user select karta hai)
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
    └── credentials/                 — standalone credential vault (future scope)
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

---

## Agent State

Sab LangGraph nodes ke beech shared state object:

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

Har external provider same interface + registry pattern follow karta hai:

```ts
interface LLMProvider {
  generate(prompt: string, options?: LLMOptions): Promise<string>
}

class OpenRouterLLM implements LLMProvider { ... }

LLMRegistry.register('openrouter', OpenRouterLLM)

// Config se resolve karo — core logic mein koi changes nahi
const llm = LLMRegistry.resolve(config.llm.provider)
```

Same pattern embeddings, vector store, CAPTCHA solvers ke liye. Naya provider add karna = interface implement karo + registry mein ek line.

---

## Queue Integration (Existing BullMQ Reuse)

`scheduler` agent jobs ko existing BullMQ service mein register karta hai:

```ts
import { QueueRegistry } from '@/services/queue/shared/base/registry.queue'

const agentQueue = QueueRegistry.get('agent')
await agentQueue.add('persistent-task', { taskId, plan }, { repeat: { every: interval } })
```

Naya job type register hota hai — baaki sab (worker, Redis, monitoring) already handled hai.

---

## Data Flow

### On-Demand Task
```
POST /api/agent/tasks
    │
    ▼
Controller → Zod validation → Task create (status: planning)
    │
    ▼
Graph directly run hota hai
    ├── Planner Node — knowledge store check → task plan
    ├── Router — LangGraph conditional edges nodes pick karte hain
    ├── Execution Nodes — browser / scraper / search / auth
    └── Analyser Node — done / retry / replan
    │
    ▼
Task update (status: completed / failed) → response return
```

### Persistent / Monitoring Task
```
POST /api/agent/tasks (mode: persistent)
    │
    ▼
Task create (status: monitoring)
    │
    ▼
Scheduler → existing BullMQ queue mein repeatable job register
    │
    [har interval par — existing worker job pick karta hai]
    ▼
Poora graph run → Analyser condition check karta hai
    ├── nahi mili → job active rehti hai, next run schedule
    └── mil gayi → job cancel → task: condition_met
```

---

## API Routes

```ts
// src/api.ts
app.use('/api/agent', authMiddleware('user'), agentRouter)
app.use('/api/agent/dashboard', authMiddleware('user'), agentDashboard)
```

---

## Naye Environment Variables

```env
# Browser engine (firefox | chromium)
BROWSER_ENGINE=firefox

# Qdrant
QDRANT_URL=http://localhost:6333
QDRANT_COLLECTION=agent_knowledge

# Credential encryption
CREDENTIAL_ENCRYPTION_KEY=

# Default providers (per user override ho sakta hai)
DEFAULT_LLM_PROVIDER=openrouter
DEFAULT_LLM_API_KEY=
DEFAULT_EMBEDDINGS_PROVIDER=ollama
DEFAULT_EMBEDDINGS_MODEL=nomic-embed-text
DEFAULT_EMBEDDINGS_URL=http://localhost:11434
```
