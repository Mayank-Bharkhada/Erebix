# Configuration and deployment

## Environment variables (names only; no values)

All variables are parsed once at import with Zod in `backend/src/configs/env.config.ts:19-104`. Invalid configuration throws and prevents startup. Never put actual values in documentation, specs, or source-controlled files.

### Required (no default)

`PORT`, `NODE_ENV`, `CORS_ORIGIN`, `SERVICE_NAME` (`auth|queue|ai|browser|credentials`), `SERVER_TYPE` (`api|crons|webhooks`), `JWT_SECRET_KEY`, `AUTH_DATABASE_URL`, `QUEUE_DATABASE_URL`, `AWS_REGION`, `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`, `REDIS_QUEUE_HOST`, `REDIS_CLOUD_HOST`, `DEFAULT_VECTOR_STORE_URL`, `DEFAULT_VECTOR_STORE_COLLECTION`, `CREDENTIAL_ENCRYPTION_KEY` (hex, at least 64 characters).

### Optional / defaulted

- Redis: `REDIS_LOCAL_HOST`, `REDIS_LOCAL_PORT`, `REDIS_LOCAL_DB`, `REDIS_LOCAL_PASSWORD`, `REDIS_QUEUE_PORT`, `REDIS_QUEUE_DB`, `REDIS_QUEUE_PASSWORD`, `REDIS_CLOUD_PORT`, `REDIS_CLOUD_DB`, `REDIS_CLOUD_PASSWORD`.
- Default organization (P1-02): `DEFAULT_ORG_SLUG` (default `default`), `DEFAULT_ORG_NAME` (default `Default Organization`).
- Browser/agent: `BROWSER_ENGINE` (`firefox|chromium`, default **chromium** since Phase 5), `BROWSER_POOL_SIZE` (default 5), `AGENT_MAX_RETRIES` (default 3), `AGENT_MAX_REPLANS` (default 2).
- LLM: `DEFAULT_LLM_PROVIDER`, `DEFAULT_LLM_API_KEY`, `DEFAULT_LLM_MODEL`, `DEFAULT_LLM_URL` (defined but unused by the OpenRouter implementation).
- Embeddings: `DEFAULT_EMBEDDINGS_PROVIDER`, `DEFAULT_EMBEDDINGS_API_KEY`, `DEFAULT_EMBEDDINGS_MODEL`, `DEFAULT_EMBEDDINGS_URL`.
- Vector store: `DEFAULT_VECTOR_STORE_PROVIDER`, `DEFAULT_VECTOR_STORE_API_KEY`.

Namespaces exported to code as `envConfig`: `app`, `auth`, `db`, `aws`, `default`, `redis.{local,queue,cloud}`, `browser`, `credentials`, `providers.{llm,embeddings,vectorStore}`, `agent` (`env.config.ts:106-187`).

Notes: `SERVICE_NAME`/`SERVER_TYPE` are validated but not consumed by feature code; `redisQueue` drives BullMQ and `redisCloud` holds org quota leases (P1-09); `redisLocal` is created at import but unused. There is no `.env.example` in the repository despite the root README's quick start (`README.md:22`).

## Runtime / deployment

| Concern | Reality |
|---|---|
| Dev server | `npm run dev` → nodemon + tsx, watching `src` (`nodemon.json:1-6`). |
| Build | `npm run build` → `tsc` + `tsc-alias` → `dist/`. |
| Production start | `npm start` → `node ./dist/index.js` with `NODE_ENV=production`. |
| PM2 | `backend/systems/api.system.js` — one fork instance, 1536 MB restart threshold, logs in `logs/`; no npm script or deployment manifest uses it. |
| Containers/CI | None found (no Dockerfile, compose file, or workflow). |
| MongoDB topology | P1-10 membership ownership invariants use multi-document transactions; the `auth` connection must point to a replica set or sharded cluster. A standalone `mongod` will fail role-change/removal/transfer operations. |
| Node version | Not pinned — `package.json` has no `engines` field. Installed dev dependencies (notably Vitest 5) suggest a recent Node runtime, but the repository declares no exact requirement. |
| TS config | `target ES2022`, `module commonjs`, `moduleResolution bundler`, `strict`, aliases `@/*` (plus stale aliases pointing at non-existent directories) (`tsconfig.json:2-22`). |
| Build output | `dist/` is a stale, untracked local build artifact (not checked in; `backend/.gitignore` ignores it). It has two overlapping trees (`dist/` and `dist/src/`) and lacks current routes/provider imports. Rebuild before production use. |
| Browser binaries | Playwright browser executables are not vendored. On a new machine run `npx playwright install chromium` from `backend/` before starting a run; otherwise `ChromiumEngine.launch()` fails with a missing `chrome-headless-shell` executable. |

## Security-relevant configuration

- `CREDENTIAL_ENCRYPTION_KEY` is the sole Vault key; it is truncated to 32 bytes after hex decode, with no rotation path (`credentials/modules/vault/domain/service.vault.ts:35-39`).
- `/admin/bull` has no authentication (`index.ts:107-119`).
- `DEFAULT_LLM_API_KEY` is optional; if absent the OpenRouter client sends an empty Bearer credential (`openrouter.llm.ts:35-39`). `DEFAULT_LLM_URL` exists in config but is unused because the provider hardcodes its base URL (`openrouter.llm.ts:27`).
- `DEFAULT_ADMIN_EMAIL`/`DEFAULT_ADMIN_PASSWORD` are consumed only by the user seed, which creates the default account with no global role (P1-11). The P1-02 backfill previously gave it the `admin` org role; on a fresh deployment the tenant seed now gives it `viewer` until an Owner assigns a role.
- `DEFAULT_ORG_SLUG`/`DEFAULT_ORG_NAME` identify the idempotently upserted default organization; the slug is unique, so changing it on an existing deployment creates a *new* default org rather than renaming the old one.
- `POST /api/auth/signin` returns a sanitized `{id, email}` user plus an active-org summary; the password hash is no longer exposed (P1-03, `auth/domain/service.auth.ts`). The 24 h JWT signs `{id, orgId, orgSlug}` with `JWT_SECRET_KEY`; no role/permission claims are embedded.
- A Qdrant Cloud URL and API key are hardcoded in `tests/integration/vectorstore.test.ts:17-21` — credential hygiene issue; values intentionally not reproduced here.

See [status.md](./status.md) before relying on any capability described in the older `backend/docs/ai-automations/` vision docs.
