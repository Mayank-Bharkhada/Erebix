# [Project Name TBD] — Overview (Hindi)

## Yeh Kya Hai

Ek web agent server. Users natural language mein tasks submit karte hain, aur agent unhe ek real browser ke through plan aur execute karta hai — phir results return karta hai ya background mein tab tak chalta rehta hai jab tak koi condition poori na ho.

Agent ek fixed pipeline nahi hai. Yeh ek dynamic, self-routing system hai jo LangGraph se powered hai. Har task ko ek LLM plan karta hai, sahi execution steps se route kiya jaata hai, aur output ko close karne se pehle analyse kiya jaata hai. Samay ke saath yeh seekhta hai ki kaunsa approach kaunsi site ke liye best kaam karta hai aur usi knowledge ko reuse karta hai.

**Current scope: sirf web browser.** Doosre automation types (desktop, mobile, APIs) alag future projects hain.

---

## Execution Modes

### On-Demand
User ek task submit karta hai, agent execute karke result return karta hai.

Examples:
- "Mere Instagram mein login karo aur is account ke last 5 posts like karo"
- "600 dollar se kam best cheap laptops research karo aur top 10 do"
- "Abhi ke sabse popular Broadway shows dhundo aur 150 dollar se kam best seat dilao"

### Persistent / Monitoring
User ek task submit karta hai with ek condition. Agent schedule pe chalta hai aur condition poori hone pe notify karta hai.

Examples:
- "Is product ko monitor karo aur mujhe batao jab price 300 dollar se neeche aaye"
- "Broadway ticket listings dekho aur batao kab khareedna sabse sasta hoga"
- "Is job listing page ko track karo aur notify karo jab mere criteria ka koi naya role aaye"

---

## Yeh Kaise Kaam Karta Hai

### 1. Planner
User ka prompt ek LLM ke paas jaata hai jo ise ek structured plan mein todta hai — kya steps chahiye, kis order mein, kaunsa mode (on-demand ya persistent).

Scratch se plan karne se pehle, yeh Knowledge Store check karta hai. Agar pehle koi similar task kiya gaya ho, toh known path load karta hai aur replanning skip karta hai.

### 2. Router (LangGraph)
Plan ek LangGraph state graph mein map hota hai. Nodes execution capabilities hain. Edges conditional hain — path branch, retry, ya replan ho sakta hai based on har step ke result ke.

### 3. Execution Nodes
Agent ke core capabilities jo use kar sakta hai:

- **Browser** — ek real Chromium browser control karta hai, navigate, click, forms fill, logins handle karta hai
- **Scraper** — loaded pages se structured data extract karta hai (prices, listings, tables, text)
- **Search** — research tasks ke liye web search APIs query karta hai, results ko deeper extraction ke liye browser mein feed karta hai
- **Auth** — har user har platform ke liye stored credentials aur sessions manage karta hai
- **Scheduler** — persistent tasks ko job queue (BullMQ) mein interval aur condition ke saath register karta hai
- **Notify** — user ko result ya alert deliver karta hai (webhook, email — pluggable)

### 4. Analyser
Har execution sequence ke baad, Analyser output evaluate karta hai:
- **Done** — result acha hai, Knowledge Store mein save karo, user ko return karo
- **Retry** — same path, chota adjustment (different selector, proxy swap, timing change)
- **Replan** — poori failure, Planner ke paas wapas jaao with context about kya galat hua

### 5. Knowledge Store
Teen layers ki memory jo agent ko samay ke saath smarter banati hai:

**Task memory** — successful task execution paths ko reusable templates ke roop mein dynamic variable slots ke saath store karta hai. Agali baar similar task aane par, known path directly new values substitute karke run karta hai.

**Bypass memory** — store karta hai ki specific domains par bot detection, CAPTCHAs, aur anti-scraping defenses ko bypass karne ke liye kaunsi techniques kaam aayi. Har technique ki success rate har run par update hoti hai. Best known technique hamesha pehle try ki jaati hai.

**Request filter memory** — domain par har run mein ki gayi har network request track karta hai. Jo requests kabhi useful data nahi layi unhe auto-block candidates ke roop mein flag kiya jaata hai — proxy usage kam hota hai, page load fast hota hai, aur stealth ke liye network profile cleaner rehti hai.

---

## Browser Capabilities

Kyunki sab kuch browser ke through chalta hai, iski capabilities central hain:

- Full page interaction — navigation, clicks, forms, scroll, login flows
- Debugging aur verification ke liye screenshot capture

### Network Interception & Inspection

Browser dwara ki gayi har network request intercept aur log hoti hai. Yeh browser ke network level par kya kar raha hai iski full visibility deta hai aur samay ke saath smart optimizations enable karta hai.

**Har request ke liye kya capture hota hai:**
- URL, method, status code, response time, payload size
- Response body (JSON auto pretty-print)
- Kaunse proxy ne request route ki — confirm karta hai koi IP leak nahi
- Kya response ka koi bhi node ne actually use kiya
- Failed requests failure reason ke saath

**Dashboard network log** har task ke liye yeh sab dikhata hai — operators kisi bhi execution ke liye network level par exactly kya hua inspect kar sakte hain.

### Smart Request Blocking

Har network request domain per runs mein track ki jaati hai. Jo requests consistently koi useful data nahi return karti unhe flag karke automatically block kar diya jaata hai — proxy bandwidth bachti hai, page load fast hota hai, aur network noise kam hoti hai jo bot detection trigger kar sakti hai.

**Kaise kaam karta hai:**
- Pehla run: sab requests allow, sab kuch log
- Har request tagged — kya kisi node ne yeh response use kiya? Kya isme useful data tha?
- N runs ke baad, jo URL patterns consistently unused rahe woh auto-block candidates ban jaate hain
- Operator dashboard se review karke confirm karta hai blocking apply hone se pehle
- Confirm hone par: us domain ke liye sab future sessions mein automatically block

**Kya typically block hota hai:**
- Analytics aur tracking (Google Analytics, Facebook Pixel, Mixpanel, etc.)
- Ad networks (DoubleClick, Criteo, etc.)
- Task se irrelevant CDN assets (fonts, icons, marketing scripts)
- Third-party chat widgets, heatmap tools, A/B testing scripts

**Result:** kam proxy usage, faster execution, cleaner fingerprint, lower bot detection risk — sab kuch automatically samay ke saath improve hota hai bina manual configuration ke.

Yeh blocked URL patterns community bypass profiles mein bhi include hoti hain — taaki community collectively per-domain shared block list build kare.

### Bypass & Stealth
Goal yeh hai ki detection kabhi trigger hi na ho. CAPTCHA solving last resort hai, pehli line of defense nahi. Agent layers mein kaam karta hai:

**Layer 1 — Detection Kabhi Trigger Mat Karo**

Fingerprint spoofing — har session ek unique, consistent, realistic browser fingerprint present karta hai:

| Signal | Kya Spoof Hota Hai |
|--------|------------------|
| Canvas | Pixel-level noise inject ki jaati hai taaki har session uniquely render ho |
| WebGL | GPU vendor, renderer string, shader precision randomise hoti hai |
| Audio | AudioContext output buffer har session mein subtly alter hota hai |
| Fonts | Font enumeration realistic subset tak mask ki jaati hai |
| Navigator | `webdriver` flag remove, plugins, language, platform, hardwareConcurrency, deviceMemory patch |
| Screen | Viewport, resolution, color depth, pixel ratio realistic ranges mein randomise |
| Timezone | Hamesha proxy IP ke geographic location se match karta hai |
| WebRTC | Disable ya mask — proxy ke through real IP leak nahi ho sakti |
| Battery API | Realistic battery level aur charging state randomise |
| Permissions | Realistic permission states — headless browser ki tarah sab denied nahi |
| Connection | navigator.connection type aur speed realistic values pe set |
| CSS media | Pointer type, color scheme, screen size sab spoofed profile se consistent |
| TLS / JA3 | TLS handshake fingerprint real Chrome se match karne ke liye patch, headless nahi |
| HTTP/2 | Header order aur priority frames real browser patterns se match |
| TCP/IP | Proxy level par handle — OS-level network stack signature proxy origin se match |

Human behaviour simulation:
- Curved, natural mouse movement paths — straight lines nahi
- Har action ke beech randomised delays — fixed intervals nahi
- Keystroke timing variation ke saath realistic typing speed
- Natural scroll depth aur speed variation
- Page interactions ke beech micro-pauses

Proxy strategy:
- Residential proxies by default — datacenter IPs zyaadatar sites par instantly flag ho jaate hain
- Proxy geolocation, timezone, aur browser locale hamesha consistent rakhe jaate hain
- Failed ya blocked proxies automatically mark aur avoid kiye jaate hain
- Proxy pool pluggable hai — apna khud ka provider laao

Session warm-up:
- Pehle homepage visit karo, seedha target page par cold jump mat karo
- Target hit karne se pehle natural browsing behaviour simulate karo
- Referrer headers realistically set kiye jaate hain

**Layer 2 — Browser-Level Bypass**
Kuch protections bina kuch solve kiye bypass ki ja sakti hain:
- Cloudflare Turnstile — aksar sirf correct TLS fingerprint + stealth se passable
- reCAPTCHA v3 — score-based, behaviour score high hone par koi challenge nahi dikhta
- hCaptcha — kuch instances sirf correct fingerprint se passable

**Layer 3 — Request Pacing & Queue Logic**
Rate limits aur soft blocks trigger hone se bachne ke liye smart throttling:
- Requests ke beech natural spacing — fixed intervals nahi, human ki tarah randomised
- Per-domain request budgets — bypass memory se seekha (kitne requests ke baad throttling shuru hoti hai)
- Soft blocks par intelligent back-off — immediately retry karne ki jagah slow down aur session rotate karo
- Same domain par requests ke across session rotation
- Per-domain concurrency limits automatically respected

**Layer 4 — CAPTCHA Solving (last resort)**
Jab upar ke baad bhi CAPTCHA appear ho:
- Pluggable solver interface — default mein CapSolver aur 2Captcha supported
- Supported types: reCAPTCHA v2/v3, hCaptcha, Cloudflare Turnstile, image CAPTCHAs
- Bypass memory se per-domain best solver select hota hai (success rate per site track hoti hai)
- Solver failure par: alternate solver se retry, result bypass memory mein record

### Session Management
- Har task ko completely isolated, fresh browser context milta hai — koi fingerprint ya data reuse nahi
- Monitoring tasks ke liye persistent sessions Auth ke zariye encrypted store hoti hain — raw browser state mein nahi rakhi jaati
- Har task ke baad full cleanup: cookies, cache, localStorage, sessionStorage, IndexedDB, service workers sab wipe

---

## Concurrency & Scale

Ek saath kaafi saare persistent monitoring tasks chalane ke liye careful resource management chahiye:

- Har browser session ek isolated Playwright browser context mein chalta hai — task ke per full browser instance nahi
- Ek browser instance pool maintain hota hai — memory overhead minimize karne ke liye shared instances ke andar contexts create aur destroy hote hain
- Concurrency limits per deployment configurable — max concurrent sessions, max per domain
- BullMQ job scheduling handle karta hai — persistent tasks queued jobs hain, long-running processes nahi
- Tasks apne scheduled interval par run karte hain, execute karte hain, phir sab resources release karte hain — koi idle browser sessions open nahi rehte
- Domain-level concurrency enforce hoti hai — same domain ke against kabhi bhi N se zyaada simultaneous sessions nahi

---

## Cold Start & Bootstrap

Pehle din bypass memory empty hoti hai. Agent ise gracefully handle karta hai:

- SDK ke saath default bypass configurations ka ek curated set ship hota hai — sabse common defense patterns cover karte hue (Cloudflare, reCAPTCHA, hCaptcha, common retail/social/ticketing sites)
- Yeh defaults real experience accumulate hone se pehle starting point ke roop mein kaam karte hain
- Har execution par — success ya failure — memory immediately update hoti hai, to pehle run se hi seekhna shuru ho jaata hai
- Community-contributed bypass profiles import kiye ja sakte hain — doosre deployments se shared knowledge optionally merge ki ja sakti hai
- Agent kabhi bhi unknown domain par silently fail nahi hota — safe default profile par fallback karta hai aur jo seekhta hai record karta hai

---

## Proactive Defense Degradation Detection

Bypass memory rolling window par success rates track karti hai — lekin agent failures accumulate hone se pehle degradation ke liye bhi proactively monitor karta hai:

- **Anomaly detection** — agar kisi technique ki success rate ek short window mein configurable threshold se zyaada drop kare, toh zero reach karne se pehle alert raise hota hai
- **Canary runs** — high-frequency monitoring tasks ke liye, full task se pehle ek lightweight canary check run hota hai validate karne ke liye ki bypass technique abhi bhi kaam kar rahi hai
- **Dashboard alerts** — degrading domain techniques failures shuru hone se pehle warning indicator ke saath dikhte hain
- **Auto-fallback** — degradation detect hone par, next best technique pre-load hoti hai taaki pehli real failure immediately switch kare instead of broken technique ko repeatedly retry karne ke

---

## Security Model

Yeh agent sensitive user credentials hold karta hai — social media logins, retail accounts, ticketing accounts. Security non-negotiable hai.

### Credential Storage
- Credentials at rest AES-256 se encrypted
- Encryption key data ke saath kabhi store nahi — alag manage ki jaati hai (env variable ya external KMS)
- Sirf ek `credentialId` agent graph se travel karta hai — raw credentials kabhi task state, logs, ya dashboard mein appear nahi hote
- Credentials per user scoped — data layer par cross-user access possible nahi

### Key Management
- Encryption key startup par environment se load hoti hai — hardcoded kabhi nahi
- KMS integration supported (AWS KMS, HashiCorp Vault) production deployments ke liye
- Key rotation supported — downtime ke bina key change par stored credentials ki re-encryption

### Credential Rotation
- Users kabhi bhi dashboard ya API ke zariye credentials update ya revoke kar sakte hain
- Revocation par: us credential use karne wale sab active sessions immediately terminate
- Expired ya invalidated sessions automatically detect hoti hain aur re-auth trigger hota hai

### Audit & Exposure
- Sab credential access events timestamp, task ID, user ID ke saath log — kabhi credential value nahi
- Dashboard kabhi raw credential values display nahi karta — hamesha masked
- Logs scrubbed — credential values kabhi error messages ya stack traces mein appear nahi hoti

---

## Multi-Tenancy & Isolation

Jab multiple users ek deployment share karte hain:

- **Task isolation** — har task apne LangGraph execution context mein run karta hai, users ke beech koi shared state nahi
- **Browser isolation** — har session ek fresh Playwright browser context hai, use ke baad destroy — koi fingerprint, cookie, ya session data users ke beech share nahi
- **Credential isolation** — credentials database level par `userId` se scoped, query-level enforcement cross-user access prevent karti hai
- **Vector store isolation** — task patterns aur bypass memory per user namespaced
- **Queue isolation** — BullMQ jobs `userId` se tagged, workers execution se pehle ownership validate karte hain
- **Dashboard isolation** — har user sirf apne tasks, results, credentials, aur knowledge map dekhta hai

---

## Failure Handling & User Communication

### Failure Levels

| Level | Kya Hua | Agent Action |
|-------|---------|-------------|
| Soft block | Site slow ya rate limited | Back off, proxy rotate, automatically retry |
| CAPTCHA | Challenge appear hua | Solver try karo, failure par alternate se retry |
| Selector miss | Page structure change ho gayi | Updated context ke saath replan |
| Auth failure | Session expire ya credentials wrong | Ho sake to re-auth, action needed ho to user ko notify |
| Permanent failure | Sab retries aur replans exhaust | Failed mark karo, full debug report generate |

### Failure Par User Kya Dekhta Hai
- Plain language mein clear failure reason — stack trace nahi
- Kaunsa step fail hua aur kyun — graph view mein failed node highlighted
- Kya try kiya gaya — retries, replans, techniques tried
- Suggested action — "Aapka Instagram session expire ho gaya, credentials update karo" ya "Is site ki structure change ho gayi, agent next run par relearn karega"
- Debugging ke liye failure point par screenshot capture

---

## System Observability

Agent khud ko monitor karta hai. Operators apni deployment ki health ki full visibility paate hain.

### Metrics
Har layer metrics emit karti hai:
- **Agent** — tasks submitted, completed, failed, retried, replanned per time window
- **Browser pool** — active sessions, idle contexts, peak concurrency, session creation/destruction rate
- **Bypass** — success rate per domain per technique, CAPTCHA solve rate, proxy block rate
- **Queue** — BullMQ job counts, wait time, processing time, failed jobs
- **Knowledge store** — pattern match rate, vector search latency
- **Infrastructure** — Redis, Qdrant, aur LLM provider latency aur error rates

Sab metrics ek `/metrics` endpoint ke zariye expose (Prometheus-compatible).

### Health Checks
- `/health` — overall system health
- `/health/browser` — browser pool status
- `/health/queue` — Redis/BullMQ connectivity
- `/health/vectorstore` — Qdrant connectivity
- `/health/llm` — LLM provider reachability

### Alerts
Configurable alert conditions:
- Browser pool exhausted
- Queue depth threshold exceed
- LLM provider error rate spike
- Qdrant ya Redis unreachable
- Domain bypass success rate threshold se neeche

Alert delivery task alerts ke liye use hone wale same pluggable notify interface se.

### Structured Logging
- Har agent action `taskId`, `userId`, `nodeType`, `domain`, `durationMs`, `status` ke saath log
- Sensitive values kabhi logs mein appear nahi — logger level par scrubbed
- JSON structured — kisi bhi log aggregation stack se compatible (ELK, Loki, CloudWatch, etc.)

---

## Community Bypass Profiles

### Sharing Kaise Kaam Karta Hai
- Profiles signed, versioned JSON documents ke roop mein export hoti hain
- Har profile ek domain cover karti hai: technique list, success rates, known defenses, recommended proxy type, confirmed block list
- Profiles operator dwara explicitly import ki jaati hain — kabhi auto-apply nahi

### Integrity & Trust
- Har profile cryptographically signed hai apne author dwara
- Imported profiles low trust weight se start hoti hain — yeh technique selection influence karti hain lekin real executions se prove hone tak locally learned data override nahi karti
- Agar imported profile local data ke against consistently underperform kare, toh automatically downweight aur flag hoti hai
- Operators kabhi bhi koi bhi imported profile pin, block, ya remove kar sakte hain

### Poisoning Prevention
- Profiles sirf data hain — koi executable content nahi, sirf structured configuration
- Local bypass memory hamesha imported profiles par precedence leti hai jab sufficient local data exist kare (configurable threshold)

---

## Distribution — SDK (npm package)

Agent ek npm package ke roop mein distribute hota hai. Developers ise install karte hain, apni provider keys plug in karte hain, aur ise apni existing Express app mein mount karte hain — BullMQ + Bull Board ki tarah.

```ts
import { createAgent } from 'package-name'

const agent = createAgent({
  llm:           { provider: 'openrouter', apiKey: '...' },
  embeddings:    { provider: 'ollama', model: 'nomic-embed-text' },
  vectorStore:   { provider: 'qdrant', url: 'http://localhost:6333' },
  proxies:       { ... },
  captchaSolver: { provider: 'capsolver', apiKey: '...' },
})

// API routes mount karo
app.use('/agent', agent.router())

// Dashboard UI mount karo
app.use('/agent/dashboard', agent.dashboard())
```

Sab kuch self-hosted. Hamare infrastructure par koi external dependency nahi.

### Target Users
Dono first-class hain:
- **Developers** — API ke zariye interact karo, programmatically tasks submit karo, execution graphs inspect karo, apne products mein integrate karo
- **End users** — dashboard kholo, natural language mein tasks submit karo, persistent tasks monitor karo, live execution dekho

---

## Dashboard

SDK ke saath bundled. Ek configurable route par mount hota hai. Koi alag setup nahi chahiye.

### Task View
- Sab submitted tasks with status, mode, aur timestamps
- Kisi bhi task mein drill down karo full execution detail dekhne ke liye

### Live Graph View
Dashboard ka core — LangGraph execution ko ek interactive node graph ke roop mein dikhata hai:
- Har node ek block ke roop mein — Browser, Scraper, Search, Auth, Analyser, etc.
- Execution ke dauran active node real time mein highlighted
- Edges taken path dikhate hain — branches, retries, aur replans including
- Har node expandable — dikhata hai kya receive kiya, kya kiya, kya return kiya
- Failed paths red mein, successful green mein, retried amber mein
- Neeche full execution timeline

### Network Log View
Har task ke liye complete network activity:
- Har request listed — URL, method, status, response time, size
- Response body preview — JSON auto pretty-print
- Proxy routing confirmation — kaunsa proxy use hua
- Blocked requests separately listed with reason
- Failed requests highlighted with failure reason
- Filter by domain, status code, ya request type

### Knowledge Map
Agent ne kya seekha hai uski visual representation:
- Task pattern clusters — similarity se grouped, usage count, success rate
- Domain bypass map — per-domain technique cards with success rates aur trend (improving / degrading)
- Per-domain block list — confirmed blocked URL patterns aur unka proxy savings impact
- Kisi bhi pattern ya domain par click karo full stored data aur recent execution history dekhne ke liye

### Monitoring View
- Sab persistent tasks current status ke saath
- Last run result, next scheduled run, condition state
- One-click pause, resume, ya cancel
- Alert history — har baar jab condition trigger hui

### Settings
- Provider configuration — LLM, embeddings, vector store keys aur endpoints
- Proxy pool management
- CAPTCHA solver configuration
- Concurrency limits
- Request blocking thresholds — kitne runs ke baad unused requests auto-block candidates bante hain

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Agent framework | LangGraph (LangChain JS) |
| LLM | Pluggable — user provider + API key provide karta hai. Default: OpenRouter |
| Embeddings | Pluggable — user provider + API key provide karta hai. Default: OpenRouter ya Ollama locally |
| Vector store | Pluggable — default: Qdrant (self-hosted via Docker) |
| Browser engine | Pluggable — Firefox engine (Camoufox) ya Chromium engine (Playwright + stealth). User config se select karta hai |
| CAPTCHA solving | Pluggable — default: CapSolver / 2Captcha (sirf last resort layer) |
| Job queue | BullMQ + Redis |
| API server | Express 5, TypeScript |

---

## Design Principles

- **LLM aur embedding provider day one se pluggable** — OpenRouter, OpenAI, Anthropic, Ollama, ya kuch bhi. Codebase mein koi hardcoded provider nahi
- **Vector store pluggable hai** — Qdrant by default, koi bhi provider swap in kar sakte hain
- **CAPTCHA solvers pluggable hain** — core logic touch kiye bina solvers swap ya add karo
- **Notifications pluggable hain** — webhook, email, ya koi future channel
- **Proxy pool pluggable hai** — apna khud ka proxy provider laao

---

## Out of Scope (Abhi Ke Liye)

- Mobile app automation
- Desktop app automation
- Voice input
