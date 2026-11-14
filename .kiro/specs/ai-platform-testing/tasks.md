# Tasks: AI Platform Testing

## Phase 1: Setup

- [x] 1.1 Install Vitest 5 + `@vitest/coverage-v8` + `vite`; configure `vitest.config.ts` with `@/` alias resolution; add `test`, `test:watch`, `test:coverage`, `test:unit`, `test:integration` scripts to `package.json`

- [x] 1.2 Create `tests/setup.ts` — loads `.env` via `dotenv`, overrides only test-specific values (DB names, ports, collection names). Real API keys come from `.env`.

- [x] 1.3 Create `tsconfig.test.json` — extends `tsconfig.json` with `rootDir: "."` and `"types": ["vitest/globals"]`; create `tests/tsconfig.json` referencing it for editor support.

## Phase 2: Unit Tests (no external services — 38 tests)

- [x] 2.1 `tests/unit/vault.test.ts` — VaultModule encrypt/decrypt round-trip, unique IV, tamper detection
  - **Status: 5/5 passing**

- [x] 2.2 `tests/unit/registry.test.ts` — LLM, Embeddings, VectorStore registry resolve/throw
  - **Status: 5/5 passing**

- [x] 2.3 `tests/unit/analyser.test.ts` — `routeAfterAnalysis` routing + escalation logic
  - **Status: 7/7 passing**

- [x] 2.4 `tests/unit/agent-state.test.ts` — `createInitialState()` completeness
  - **Status: 3/3 passing**

- [x] 2.5 `tests/unit/bypass-memory.test.ts` — selection algorithm + successRate bounds
  - **Status: 8/8 passing**

- [x] 2.6 `tests/unit/fingerprint.test.ts` — completeness, field types, uniqueness
  - **Status: 5/5 passing**

- [x] 2.7 `tests/unit/proxy.test.ts` — empty pool throws, failure tracking, domain isolation
  - **Status: 5/5 passing**

## Phase 3: Integration Tests (require external services — 17 tests)

- [x] 3.1 `tests/integration/embeddings-provider.test.ts` — Ollama embed + batch + semantic similarity
  - **Status: 4/4 passing** (remote Ollama at `3.12.222.166` with Bearer token)

- [x] 3.2 `tests/integration/vectorstore.test.ts` — Qdrant upsert/search/delete + error wrapping
  - **Status: 4/4 passing** (Qdrant Cloud at `8b9a0f7a-...cloud.qdrant.io`)
  - **Note**: Point IDs must be UUIDs, not arbitrary strings

- [x] 3.3 `tests/integration/llm-provider.test.ts` — OpenRouter generate + generateStructured
  - **Status: 3/3 passing** (OpenRouter with `openai/gpt-4o-mini`)

- [x] 3.4 `tests/integration/credentials-service.test.ts` — full CRUD + revoke + cross-user isolation
  - **Status: 6/6 passing** (local MongoDB)

## Total: 55/55 tests passing

## Sync Rule

When any test fails:
1. Identify whether the bug is in the **test** (wrong expectation) or the **implementation** (wrong code)
2. Fix the implementation in `src/`
3. Update the corresponding task above with the new status
4. If the fix changes a contract, update `ai-web-agent-platform` design or requirements to match

## Lessons Learned (for future reference)

- **Vitest `describe` syntax**: `describe(name, options, fn)` — NOT `describe(name, fn, options)`. The options object goes before the callback.
- **Qdrant point IDs**: Must be UUIDs or unsigned integers. Arbitrary string IDs like `"test-id-1"` are rejected with HTTP 400.
- **Qdrant behind proxy**: Set `checkCompatibility: false` — the version check endpoint may not be proxied correctly.
- **Qdrant `apiKey` forces HTTPS**: The client defaults to `https: true` when `apiKey` is set. Pass `https: false` explicitly when using HTTP with an API key.
- **Test setup**: Load `.env` via `dotenv.config()` first, then override only test-specific values. Don't hardcode API keys in the test setup — they come from `.env`.
