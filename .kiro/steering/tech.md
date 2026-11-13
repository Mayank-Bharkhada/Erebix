# Tech Stack

## Runtime & Language

- **Node.js** with **TypeScript** (strict mode, target ES2022, CommonJS modules)
- Path aliases via `tsconfig.json` + `tsc-alias` (e.g. `@/shared/*`, `@/configs/*`)

## Frameworks & Libraries

| Category | Library |
|----------|---------|
| HTTP server | Express 5 |
| Validation | Zod (schema + env validation) |
| Database | Mongoose 9 (MongoDB) |
| Job queues | BullMQ 6 + Redis (ioredis) |
| Auth | jsonwebtoken + bcrypt |
| AI agent | LangGraph JS (`@langchain/langgraph`) |
| LLM / embeddings interfaces | LangChain core (`@langchain/core`) |
| LLM implementation | OpenRouter via `@langchain/openai` (first implementation; registry accepts any provider) |
| Embeddings implementation | Ollama (first implementation; registry accepts any provider) |
| Vector store | Pluggable registry — Qdrant (`@qdrant/js-client-rest`) is the first implementation; Pinecone, Weaviate, ChromaDB, pgvector can be added by implementing `IVectorStoreProvider` |
| Browser automation (Firefox) | `camoufox-js` — Firefox + Juggler protocol, C++ fingerprint spoofing |
| Browser automation (Chromium) | `playwright-extra` + `puppeteer-extra-plugin-stealth` |
| Queue dashboard | `@bull-board/api` + `@bull-board/express` |
| HTTP client | Axios |
| Logging | Morgan (HTTP), custom `Logger` util |
| Security | Helmet, CORS |
| Cloud | AWS SDK |
| Process management | PM2 |
| Property-based testing | `fast-check` *(to be installed)* |

## Pluggable Provider Pattern

All external AI providers (LLM, embeddings, vector store) and CAPTCHA solvers follow the same pattern:

1. Define a TypeScript interface (e.g. `ILLMProvider`, `IVectorStoreProvider`)
2. Implement the interface per provider — provider owns its own connection/config
3. Register in a registry class (`LLMRegistry.register('openrouter', new OpenRouterLLM())`)
4. Resolve by name from env config at runtime — no core logic changes to swap providers

**Key rule**: provider implementations never rely on a shared config singleton. Each implementation reads from `envConfig` shared namespaces only (e.g. `QdrantVectorStore` reads `envConfig.providers.vectorStore.url` and `envConfig.providers.vectorStore.collection` — there is no `qdrant.config.ts`).

## Environment Configuration

All env vars validated at startup with Zod in `src/configs/env.config.ts`. App throws on startup with a descriptive error if any required var is missing or invalid.

### Existing vars
- `PORT`, `NODE_ENV`, `CORS_ORIGIN`
- `SERVICE_NAME` enum: `'auth' | 'queue' | 'ai' | 'browser' | 'credentials'`
- `SERVER_TYPE` enum: `'api' | 'crons' | 'webhooks'`
- `JWT_SECRET_KEY`
- `AUTH_DATABASE_URL`, `QUEUE_DATABASE_URL`
- `AWS_REGION`
- `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`
- Redis: `REDIS_LOCAL_*`, `REDIS_QUEUE_*`, `REDIS_CLOUD_*`

### New vars (grouped by namespace in `envConfig`)
```env
# Browser
BROWSER_ENGINE=firefox          # 'firefox' | 'chromium'
BROWSER_POOL_SIZE=5

# Vector Store (provider-agnostic — read by any IVectorStoreProvider implementation)
DEFAULT_VECTOR_STORE_PROVIDER=qdrant
DEFAULT_VECTOR_STORE_URL=http://localhost:6333
DEFAULT_VECTOR_STORE_COLLECTION=agent_knowledge

# Credentials vault
CREDENTIAL_ENCRYPTION_KEY=      # 64-char hex string (32 bytes), required

# LLM provider
DEFAULT_LLM_PROVIDER=openrouter
DEFAULT_LLM_API_KEY=           # optional, for cloud providers
DEFAULT_LLM_MODEL=openai/gpt-4o
DEFAULT_LLM_URL=               # optional, for self-hosted LLMs

# Embeddings provider
DEFAULT_EMBEDDINGS_PROVIDER=ollama
DEFAULT_EMBEDDINGS_API_KEY=    # optional, for cloud embeddings providers
DEFAULT_EMBEDDINGS_MODEL=nomic-embed-text
DEFAULT_EMBEDDINGS_URL=http://localhost:11434

# Agent limits
AGENT_MAX_RETRIES=3
AGENT_MAX_REPLANS=2
```

Three Redis instances:
- `redis.local` — ephemeral, single-server data
- `redis.queue` — BullMQ job queues
- `redis.cloud` — shared across all server instances

Two MongoDB connections: `AUTH_DATABASE_URL`, `QUEUE_DATABASE_URL`.

## Common Commands

```bash
# Development (tsx watch via nodemon)
npm run dev

# Build (tsc + resolve path aliases)
npm run build

# Production
npm start

# Check circular dependencies
npm run check:cycles

# Clean dist
npm run clean
```

> No test runner is configured yet (`npm test` exits with an error). Property-based tests use `fast-check` and will require a test runner to be set up.
