# [Project Name TBD] — Overview

## What Is This

A web agent server. Users submit natural language tasks, and the agent plans and executes them through a real browser — then returns results or keeps running in the background until a condition is met.

The agent is not a fixed pipeline. It is a dynamic, self-routing system powered by LangGraph. Every task is planned by an LLM, routed through the right execution steps, and the output is analysed before closing. Over time it learns which approaches work best per site and reuses that knowledge.

**Current scope: web browser only.** Other automation types (desktop, mobile, APIs) are separate future projects.

---

## Execution Modes

### On-Demand
User submits a task, agent executes and returns the result.

Examples:
- "Login to my Instagram and like the last 5 posts from this account"
- "Research the best cheap laptops under $600 and give me the top 10"
- "Find the most popular Broadway shows and get me the best seat under $150"

### Persistent / Monitoring
User submits a task with a condition. Agent runs on a schedule and notifies when the condition is met.

Examples:
- "Monitor this product and alert me when the price drops below $300"
- "Watch Broadway ticket listings and tell me the best time to buy"
- "Track this job listing page and notify me when a new matching role is posted"

---

## How It Works

### 1. Planner
The user prompt goes to an LLM which breaks it into a structured plan — what steps are needed, what order, what mode (on-demand vs persistent).

Before planning from scratch, it checks the Knowledge Store. If a similar task was done before, it loads the known path and skips replanning.

### 2. Router (LangGraph)
The plan maps to a LangGraph state graph. Nodes are execution capabilities. Edges are conditional — the path can branch, retry, or replan based on what each step returns.

### 3. Execution Nodes
The core capabilities the agent can use:

- **Browser** — controls a real Chromium browser, navigates, clicks, fills forms, handles logins
- **Scraper** — extracts structured data from loaded pages (prices, listings, tables, text)
- **Search** — queries web search APIs for research tasks, feeds results into browser for deeper extraction
- **Auth** — manages stored credentials and sessions per user per platform
- **Scheduler** — registers persistent tasks into the job queue (BullMQ) with interval and condition
- **Notify** — delivers result or alert to the user (webhook, email — pluggable)

### 4. Analyser
After every execution sequence, the Analyser evaluates the output:
- **Done** — result is good, save to Knowledge Store, return to user
- **Retry** — same path, small adjustment (different selector, proxy swap, timing change)
- **Replan** — full failure, back to Planner with context about what went wrong

### 5. Knowledge Store
Three layers of memory that make the agent smarter over time:

**Task memory** — stores successful task execution paths as reusable templates with dynamic variable slots. Next time a similar task arrives, the known path runs directly with new values substituted in.

**Bypass memory** — stores which techniques worked to get past bot detection, CAPTCHAs, and anti-scraping defenses on specific domains. Each technique has a success rate updated on every run. Best known technique is always tried first.

**Request filter memory** — tracks every network request made on a domain across all runs. Requests that never contributed useful data are flagged as auto-block candidates, reducing proxy usage, speeding up page loads, and keeping the network profile cleaner for stealth.

**Request filter memory** — stores per-domain block lists of network requests that are never useful. Ads, tracking pixels, analytics scripts, social widgets — identified automatically over multiple runs and blocked on future runs to reduce proxy bandwidth usage.

---

## Browser Capabilities

Since everything runs through the browser, its capabilities are central:

- Full page interaction — navigation, clicks, forms, scroll, login flows
- Screenshot capture for debugging and verification

### Bypass & Stealth
The goal is to never trigger detection in the first place. CAPTCHA solving is the last resort, not the first line of defense. The agent works in layers:

**Layer 1 — Never Trigger Detection**

Fingerprint spoofing — every session presents a unique, consistent, realistic browser fingerprint:

| Signal | What Gets Spoofed |
|--------|------------------|
| Canvas | Pixel-level noise injected so every session renders uniquely |
| WebGL | GPU vendor, renderer string, shader precision randomised |
| Audio | AudioContext output buffer subtly altered per session |
| Fonts | Font enumeration masked to a realistic subset |
| Navigator | `webdriver` flag removed, plugins, language, platform, hardwareConcurrency, deviceMemory all patched |
| Screen | Viewport, resolution, color depth, pixel ratio randomised within realistic ranges |
| Timezone | Always matches the proxy IP's geographic location |
| WebRTC | Disabled or masked — cannot leak real IP through proxy |
| Battery API | Randomised realistic battery level and charging state |
| Permissions | Realistic permission states — not all denied like a headless browser |
| Connection | navigator.connection type and speed set to realistic values |
| CSS media | Pointer type, color scheme, screen size all consistent with spoofed profile |
| TLS / JA3 | TLS handshake fingerprint patched to match real Chrome, not headless Chrome |
| HTTP/2 | Header order and priority frames match real browser patterns |
| TCP/IP | Handled at proxy level — OS-level network stack signature matches proxy origin |

Human behaviour simulation:
- Curved, natural mouse movement paths — not straight lines
- Randomised delays between every action — no fixed intervals
- Realistic typing speed with keystroke timing variation
- Natural scroll depth and speed variation
- Micro-pauses between page interactions

Proxy strategy:
- Residential proxies by default — datacenter IPs flagged instantly on most sites
- Proxy geolocation, timezone, and browser locale always kept consistent
- Failed or blocked proxies marked and avoided automatically
- Proxy pool is pluggable — bring your own provider

Session warm-up:
- Visit homepage first, don't jump cold to the target page
- Simulate natural browsing behaviour before hitting the target
- Referrer headers set realistically

**Layer 2 — Browser-Level Bypass**
Some protections can be bypassed without solving anything:
- Cloudflare Turnstile — often passable with correct TLS fingerprint + stealth alone
- reCAPTCHA v3 — score-based, no challenge shown if behaviour score is high enough
- hCaptcha — some instances passable with correct fingerprint alone

**Layer 3 — Request Pacing & Queue Logic**
Smart throttling to avoid triggering rate limits and soft blocks:
- Natural spacing between requests — no fixed intervals, randomised like a human
- Per-domain request budgets — learned from bypass memory (how many requests before throttling kicks in)
- Intelligent back-off on soft blocks — slow down and rotate session instead of retrying immediately
- Session rotation across requests on the same domain
- Concurrency limits per domain respected automatically

**Layer 4 — CAPTCHA Solving (last resort)**
When a CAPTCHA actually appears despite the above:
- Pluggable solver interface — CapSolver and 2Captcha supported by default
- Supported types: reCAPTCHA v2/v3, hCaptcha, Cloudflare Turnstile, image CAPTCHAs
- Best solver per domain selected from bypass memory (success rate tracked per site)
- On solver failure: retry with alternate solver, result recorded in bypass memory

### Network Interception & Inspection

Every network request made by the browser is intercepted and logged. This gives full visibility into what the browser is doing at the network level and enables smart optimizations over time.

**What gets captured per request:**
- URL, method, status code, response time, payload size
- Response body (JSON auto pretty-printed)
- Which proxy routed the request — confirms no IP leak
- Whether the response contained data that any node actually used
- Failed requests with failure reason

**Dashboard network log** shows all of this per task — operators can inspect exactly what happened at the network level for any execution.

### Smart Request Blocking

Every network request is tracked across runs per domain. Requests that consistently return no useful data are flagged and eventually blocked automatically — saving proxy bandwidth, speeding up page loads, and reducing network noise that can trigger bot detection.

**How it works:**
- First run: all requests allowed, everything logged
- Each request tagged — did any node use this response? Did it contain useful data?
- After N runs, URL patterns that were consistently unused become auto-block candidates
- Operator reviews and confirms via dashboard before blocking is applied
- Once confirmed: blocked on all future sessions for that domain automatically

**What typically gets blocked:**
- Analytics and tracking (Google Analytics, Facebook Pixel, Mixpanel, etc.)
- Ad networks (DoubleClick, criteo, etc.)
- CDN assets irrelevant to the task (fonts, icons, marketing scripts)
- Third-party chat widgets, heatmap tools, A/B testing scripts

**Result:** less proxy usage, faster execution, cleaner fingerprint, lower bot detection risk — all improving automatically over time without manual configuration.

These blocked URL patterns are also included in community bypass profiles — so the community collectively builds a shared block list per domain.
- Every task gets a completely isolated, fresh browser context — no fingerprint or data reuse
- Persistent sessions for monitoring tasks stored encrypted via Auth — not left in raw browser state
- Full cleanup after every task: cookies, cache, localStorage, sessionStorage, IndexedDB, service workers all wiped

### Network Interception
Every network request made by the browser during a task is intercepted, logged, and analysed. This gives full visibility into what the site is doing internally — and allows the agent to optimise proxy usage over time.

**What gets captured per request:**
- URL, method, request headers, request body
- Response status code, response headers, response body
- Response time, payload size
- Which proxy routed it
- Whether the response contained useful data (used by any node) or was noise

**Smart request blocking — proxy usage optimisation:**
- Every request on a domain is tracked across runs
- Requests that are never useful (ads, tracking pixels, analytics, CDN fonts, social widgets) are identified automatically after N runs
- Auto-block candidates are flagged in the dashboard for operator review — one click to confirm block
- Confirmed blocked patterns stored in bypass memory as a per-domain request filter
- On future runs: blocked patterns are intercepted and aborted before they consume proxy bandwidth
- Common defaults ship with the SDK — known useless domains like `google-analytics.com`, `doubleclick.net`, `facebook.com/tr`, `hotjar.com` blocked out of the box

**Benefits:**
- Proxy bandwidth reduced significantly on repeat runs
- Pages load faster — fewer requests means less wait time
- Cleaner network profile — less noise for bot detection to analyse
- Community profiles can include block lists — shared across deployments

**Dashboard — Network Inspector:**
- Full request/response log per task run
- Request timeline — waterfall view of all network activity
- Response body preview — JSON auto pretty-printed, HTML/text displayed inline
- Proxy routing confirmed per request — which proxy, no IP leak indicator
- Blocked requests listed separately with reason
- Failed requests with error reason
- Per-domain block list management — add, remove, review auto-candidates

---

## Concurrency & Scale

Running many persistent monitoring tasks simultaneously requires careful resource management:

- Each browser session runs in an isolated Playwright browser context — not a full browser instance per task
- A browser instance pool is maintained — contexts are created and destroyed within shared instances to minimise memory overhead
- Concurrency limits configurable per deployment — max concurrent sessions, max per domain
- BullMQ handles job scheduling — persistent tasks are queued jobs, not long-running processes
- Tasks run on their scheduled interval, execute, then release all resources — no idle browser sessions sitting open
- Domain-level concurrency enforced — never more than N simultaneous sessions against the same domain

---

## Cold Start & Bootstrap

Bypass memory is empty on day one. The agent handles this gracefully:

- A curated set of default bypass configurations ships with the SDK — covering the most common defense patterns (Cloudflare, reCAPTCHA, hCaptcha, common retail/social/ticketing sites)
- These defaults act as the starting point before any real experience is accumulated
- On every execution — success or failure — the memory is updated immediately, so it starts learning from the very first run
- Community-contributed bypass profiles can be imported — shared knowledge from other deployments optionally merged in
- The agent never fails silently on an unknown domain — it falls back to a safe default profile and records what it learns

---

## Proactive Defense Degradation Detection

The bypass memory tracks success rates on a rolling window — but the agent also proactively monitors for degradation before failures accumulate:

- **Anomaly detection** — if a technique's success rate drops beyond a configurable threshold within a short window, an alert is raised before it reaches zero
- **Canary runs** — for high-frequency monitoring tasks, a lightweight canary check runs before the full task to validate the bypass technique is still working
- **Dashboard alerts** — degrading domain techniques shown with a warning indicator before they start causing failures
- **Auto-fallback** — when degradation is detected, the next best technique is pre-loaded so the first real failure immediately switches rather than retrying the broken technique repeatedly

---

## Security Model

This agent holds sensitive user credentials — social media logins, retail accounts, ticketing accounts. Security is non-negotiable.

### Credential Storage
- Credentials encrypted at rest using AES-256
- Encryption key never stored alongside the data — managed separately (env variable or external KMS)
- Only a `credentialId` travels through the agent graph — raw credentials never appear in task state, logs, or the dashboard
- Credentials scoped per user — no cross-user access possible at the data layer

### Key Management
- Encryption key loaded from environment on startup — never hardcoded
- KMS integration supported (AWS KMS, HashiCorp Vault) for production deployments
- Key rotation supported — re-encryption of stored credentials on key change without downtime

### Credential Rotation
- Users can update or revoke credentials at any time via dashboard or API
- On revocation: all active sessions using that credential are terminated immediately
- Expired or invalidated sessions detected automatically and re-auth triggered

### Audit & Exposure
- All credential access events logged with timestamp, task ID, user ID — never the credential value
- Dashboard never displays raw credential values — masked always
- Logs scrubbed — credential values never appear in error messages or stack traces

---

## Multi-Tenancy & Isolation

When multiple users share one deployment:

- **Task isolation** — each task runs in its own LangGraph execution context, no shared state between users
- **Browser isolation** — each session is a fresh Playwright browser context, destroyed after use
- **Credential isolation** — credentials scoped to `userId` at the database level, query-level enforcement prevents cross-user access
- **Vector store isolation** — task patterns and bypass memory namespaced per user
- **Queue isolation** — BullMQ jobs tagged with `userId`, workers validate ownership before execution
- **Dashboard isolation** — each user only sees their own tasks, results, credentials, and knowledge map

---

## Failure Handling & User Communication

### Failure Levels

| Level | What Happened | Agent Action |
|-------|--------------|-------------|
| Soft block | Site slowed or rate limited | Back off, rotate proxy, retry automatically |
| CAPTCHA | Challenge appeared | Attempt solver, retry with alternate on failure |
| Selector miss | Page structure changed | Replan with updated context |
| Auth failure | Session expired or credentials wrong | Re-auth if possible, notify user if action needed |
| Permanent failure | All retries and replans exhausted | Mark failed, full debug report generated |

### What the User Sees on Failure
- Clear failure reason in plain language — not a stack trace
- Which step failed and why — failed node highlighted in graph view
- What was attempted — retries, replans, techniques tried
- Suggested action — "Your Instagram session expired, update credentials" or "This site changed its structure, the agent will relearn on next run"
- Screenshot captured at the point of failure for debugging

---

## System Observability

The agent monitors itself. Operators get full visibility into the health of their deployment.

### Metrics
Every layer emits metrics:
- **Agent** — tasks submitted, completed, failed, retried, replanned per time window
- **Browser pool** — active sessions, idle contexts, peak concurrency, session creation/destruction rate
- **Bypass** — success rate per domain per technique, CAPTCHA solve rate, proxy block rate
- **Queue** — BullMQ job counts, wait time, processing time, failed jobs
- **Knowledge store** — pattern match rate, vector search latency
- **Infrastructure** — Redis, Qdrant, and LLM provider latency and error rates

All metrics exposed via a `/metrics` endpoint (Prometheus-compatible).

### Health Checks
- `/health` — overall system health
- `/health/browser` — browser pool status
- `/health/queue` — Redis/BullMQ connectivity
- `/health/vectorstore` — Qdrant connectivity
- `/health/llm` — LLM provider reachability

### Alerts
Configurable alert conditions:
- Browser pool exhausted
- Queue depth exceeds threshold
- LLM provider error rate spike
- Qdrant or Redis unreachable
- Domain bypass success rate below threshold

Alert delivery via the same pluggable notify interface used for task alerts.

### Structured Logging
- Every agent action logged with `taskId`, `userId`, `nodeType`, `domain`, `durationMs`, `status`
- Sensitive values never appear in logs — scrubbed at the logger level
- JSON structured — compatible with any log aggregation stack (ELK, Loki, CloudWatch, etc.)

---

## Community Bypass Profiles

### How Sharing Works
- Profiles are exported as signed, versioned JSON documents
- Each profile covers one domain: technique list, success rates, known defenses, recommended proxy type
- Profiles are imported explicitly by the operator — never auto-applied

### Integrity & Trust
- Every profile is cryptographically signed by its author
- Imported profiles start with a low trust weight — they influence technique selection but don't override locally learned data until proven through real executions
- If an imported profile consistently underperforms against local data, it is automatically downweighted and flagged
- Operators can pin, block, or remove any imported profile at any time

### Poisoning Prevention
- Profiles are data only — no executable content, just structured configuration
- Local bypass memory always takes precedence over imported profiles once sufficient local data exists (configurable threshold)

---

## Distribution — SDK (npm package)

The agent is distributed as an npm package. Developers install it, plug in their own provider keys, and mount it into their existing Express app — similar to how BullMQ + Bull Board works.

```ts
import { createAgent } from 'package-name'

const agent = createAgent({
  llm:           { provider: 'openrouter', apiKey: '...' },
  embeddings:    { provider: 'ollama', model: 'nomic-embed-text' },
  vectorStore:   { provider: 'qdrant', url: 'http://localhost:6333' },
  proxies:       { ... },
  captchaSolver: { provider: 'capsolver', apiKey: '...' },
})

// mounts API routes
app.use('/agent', agent.router())

// mounts dashboard UI
app.use('/agent/dashboard', agent.dashboard())
```

Everything is self-hosted. No external dependency on our infrastructure.

### Target Users
Both are first-class:
- **Developers** — interact via API, submit tasks programmatically, inspect execution graphs, integrate into their own products
- **End users** — open the dashboard, submit tasks in natural language, monitor persistent tasks, view live execution

---

## Dashboard

Bundled with the SDK. Mounted at a configurable route. No separate setup needed.

### Task View
- All submitted tasks with status, mode, and timestamps
- Drill into any task to see full execution detail

### Live Graph View
The core of the dashboard — shows the LangGraph execution as an interactive node graph:
- Each node shown as a block — Browser, Scraper, Search, Auth, Analyser, etc.
- Active node highlighted in real time during execution
- Edges show the path taken — including branches, retries, and replans
- Each node expandable — shows what it received, what it did, what it returned
- Failed paths in red, successful in green, retried in amber
- Full execution timeline at the bottom

### Knowledge Map
Visual representation of what the agent has learned:
- Task pattern clusters — grouped by similarity, usage count, success rate
- Domain bypass map — per-domain technique cards with success rates and trend (improving / degrading)
- Clicking any pattern or domain shows the full stored data and recent execution history

### Monitoring View
- All persistent tasks with current status
- Last run result, next scheduled run, condition state
- One-click pause, resume, or cancel
- Alert history — every time a condition was triggered

### Settings
- Provider configuration — LLM, embeddings, vector store keys and endpoints
- Proxy pool management
- CAPTCHA solver configuration
- Concurrency limits

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Agent framework | LangGraph (LangChain JS) |
| LLM | Pluggable — user provides provider + API key. Default: OpenRouter |
| Embeddings | Pluggable — user provides provider + API key. Default: OpenRouter or Ollama locally |
| Vector store | Pluggable — default: Qdrant (self-hosted via Docker) |
| Browser engine | Pluggable — Firefox engine (Camoufox) or Chromium engine (Playwright + stealth). User selects via config |
| CAPTCHA solving | Pluggable — default: CapSolver / 2Captcha (last resort layer only) |
| Job queue | BullMQ + Redis |
| API server | Express 5, TypeScript |

---

## Design Principles

- **LLM and embedding provider is pluggable from day one** — OpenRouter, OpenAI, Anthropic, Ollama, or anything else. No hardcoded provider anywhere in the codebase
- **Vector store is pluggable** — Qdrant by default, any provider can be swapped in
- **CAPTCHA solvers are pluggable** — swap or add solvers without touching core logic
- **Notifications are pluggable** — webhook, email, or any future channel
- **Proxy pool is pluggable** — bring your own proxy provider

---

## Out of Scope (For Now)

- Mobile app automation
- Desktop app automation
- Voice input
