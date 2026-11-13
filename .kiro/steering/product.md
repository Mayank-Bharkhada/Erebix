# Product

**Phantom** is an autonomous web agent platform. Users submit natural language tasks; the agent plans and executes them through a real browser, returning results immediately (on-demand) or running persistently on a schedule until a condition is met (monitoring).

## Core Capabilities

- **On-demand tasks** — user submits a prompt, agent plans and executes it, returns result synchronously
- **Persistent/monitoring tasks** — agent runs on a user-defined interval via BullMQ until a condition is met
- **Anti-detection browsing** — two pluggable browser engines (Firefox/Camoufox, Chromium/Playwright-stealth) with full fingerprint spoofing, proxy rotation, and CAPTCHA solving
- **AI memory layer** — knowledge store for learned execution paths (task memory), bypass techniques (bypass memory), and network noise reduction (output filter memory)
- **Pluggable AI providers** — LLM, embeddings, and vector store all follow the same interface + registry pattern; swap any provider without touching agent logic
- **Credential vault** — AES-256-GCM encrypted per-user credential storage; plaintext never leaves the service or enters agent state
- **Job queue dashboard** — Bull Board UI at `/admin/bull` for monitoring BullMQ jobs

## Services

- `auth` — JWT-based authentication, roles, token management *(existing)*
- `queue` — BullMQ job scheduling with Redis, DB-driven job config *(existing)*
- `ai` — LangGraph agent, pluggable providers (LLM, embeddings, vector store), knowledge memory layer
- `browser` — web execution tool, dual engine pool, session/fingerprint/proxy/network/scraper/search/captcha
- `credentials` — standalone AES-256-GCM vault with audit log; any service can call it

## API Routes

- `POST /api/agent/tasks` — submit a task (on-demand or persistent)
- `GET /api/agent/tasks` — list user's tasks (paginated)
- `GET /api/agent/tasks/:id` — get task detail with execution path, network log, result
- `DELETE /api/agent/tasks/:id` — cancel task and remove BullMQ job if active
- `POST /api/credentials` — store a credential (encrypted)
- `GET /api/credentials` — list credentials (metadata only, no values)
- `PUT /api/credentials/:id` — update credential value (re-encrypts with new IV)
- `DELETE /api/credentials/:id` — revoke credential (soft delete, audit trail preserved)
