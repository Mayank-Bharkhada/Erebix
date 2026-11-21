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
| Property-based testing | `fast-check` *(future — unit tests currently use Vitest built-in assertions)* |

## Pluggable Provider Pattern

All external AI providers (LLM, embeddings, vector store), CAPTCHA solvers, and browser engines follow the same pattern:

1. Define contract types in `types.{type}.ts` (use `type`, not `interface`)
2. Define an abstract base class in `base.{type}.ts` — implementations extend it
3. Implement per provider in `implementations/{name}.{type}.ts` — provider owns its own connection/config
4. Register in a registry class (`LLMRegistry.register('openrouter', new OpenRouterLLM())`); browser engines resolve via `factory.engine.ts` (`getBrowserEngine()`) instead of a registry
5. `resolve()` always throws on unknown name — never returns `undefined`
6. Resolve by name from env config at runtime — no core logic changes to swap providers

**Key rule**: provider implementations never rely on a shared config singleton. Each implementation reads from `envConfig` shared namespaces only (e.g. `QdrantVectorStore` reads `envConfig.providers.vectorStore.url`, `envConfig.providers.vectorStore.collection`, and `envConfig.providers.vectorStore.apiKey` — there is no `qdrant.config.ts`).

**Qdrant-specific notes** (learned during integration testing):
- `QdrantClient` requires `checkCompatibility: false` when behind a reverse proxy (nginx, Qdrant Cloud)
- Point IDs must be UUIDs or unsigned integers — arbitrary strings like `"test-id-1"` are rejected with HTTP 400
- The `apiKey` option forces `https: true` by default — when using HTTP with an API key, pass `https: false` explicitly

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
DEFAULT_VECTOR_STORE_API_KEY=             # optional, required for Qdrant Cloud / auth-enabled instances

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

# Tests (Vitest)
npm test                    # run all tests once
npm run test:watch          # watch mode
npm run test:coverage       # with coverage report
npm run test:unit           # unit tests only (no external services needed)
npm run test:integration     # integration tests only (requires MongoDB, OpenRouter, Ollama, Qdrant)
```

## Testing

- **Test runner**: Vitest 5 + `@vitest/coverage-v8`
- **Config**: `vitest.config.ts` — resolves `@/` alias via `resolve.alias`
- **Setup**: `tests/setup.ts` — loads `.env` via `dotenv`, overrides only test-specific values (DB names, ports, collection names)
- **Test files**: `tests/unit/` (no external services) and `tests/integration/` (require running services)
- **TypeScript config for tests**: `tsconfig.test.json` — extends `tsconfig.json` with `rootDir: "."`, `types: ["vitest/globals"]`

### Test structure
```
tests/
├── setup.ts                    — loads .env, overrides test-only env vars
├── tsconfig.json               — extends tsconfig.test.json for editor support
├── unit/
│   ├── vault.test.ts
│   ├── registry.test.ts
│   ├── analyser.test.ts
│   ├── agent-state.test.ts
│   ├── bypass-memory.test.ts
│   ├── fingerprint.test.ts
│   └── proxy.test.ts
└── integration/
    ├── llm-provider.test.ts
    ├── embeddings-provider.test.ts
    ├── vectorstore.test.ts
    └── credentials-service.test.ts
```

### Integration test prerequisites
| Test | Service required |
|------|-----------------|
| `llm-provider.test.ts` | OpenRouter API key in `.env` (`DEFAULT_LLM_API_KEY`) |
| `embeddings-provider.test.ts` | Ollama reachable at `DEFAULT_EMBEDDINGS_URL` |
| `vectorstore.test.ts` | Qdrant reachable at `DEFAULT_VECTOR_STORE_URL` with `DEFAULT_VECTOR_STORE_API_KEY` |
| `credentials-service.test.ts` | MongoDB at `AUTH_DATABASE_URL` |
