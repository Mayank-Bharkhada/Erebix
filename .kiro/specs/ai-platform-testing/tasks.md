# Tasks: AI Platform Testing

## Phase 1: Setup

- [x] 1.1 Install Vitest + `@vitest/coverage-v8` + `vite`; configure `vitest.config.ts` with `@/` alias resolution; add `test`, `test:watch`, `test:coverage`, `test:unit`, `test:integration` scripts to `package.json`

- [x] 1.2 Create `tests/setup.ts` — sets all required env vars before any module loads so `envConfig` Zod validation passes without a real `.env`

## Phase 2: Unit Tests

- [x] 2.1 `tests/unit/vault.test.ts` — VaultModule encrypt/decrypt round-trip, unique IV, tamper detection (Requirements 1.1.1–1.1.5)
  - **Status: 5/5 passing**

- [x] 2.2 `tests/unit/registry.test.ts` — LLM, Embeddings, VectorStore registry resolve/throw (Requirements 1.2.1–1.2.5)
  - **Status: 5/5 passing**

- [x] 2.3 `tests/unit/analyser.test.ts` — `routeAfterAnalysis` routing + escalation logic (Requirements 1.3.1–1.3.7)
  - **Status: 7/7 passing**

- [x] 2.4 `tests/unit/agent-state.test.ts` — `createInitialState()` completeness (Requirements 1.4.1–1.4.4)
  - **Status: 3/3 passing**

- [x] 2.5 `tests/unit/bypass-memory.test.ts` — selection algorithm + successRate bounds (Requirements 1.5.1–1.5.5)
  - **Status: 8/8 passing**

- [x] 2.6 `tests/unit/fingerprint.test.ts` — completeness, field types, uniqueness (Requirements 1.6.1–1.6.5)
  - **Status: 5/5 passing**

- [x] 2.7 `tests/unit/proxy.test.ts` — empty pool throws, failure tracking, domain isolation (Requirements 1.7.1–1.7.5)
  - **Status: 5/5 passing**

## Phase 3: Integration Tests

> Run with: `npx vitest run tests/integration`
> Prerequisites listed in each test file header.

- [x] 3.1 `tests/integration/embeddings-provider.test.ts` — Ollama embed + batch + semantic similarity (Requirements 2.1.1–2.1.4)
  - **Status: needs Ollama running locally**

- [x] 3.2 `tests/integration/vectorstore.test.ts` — Qdrant upsert/search/delete + error wrapping (Requirements 2.2.1–2.2.4)
  - **Status: needs Qdrant on localhost:6333**

- [x] 3.3 `tests/integration/llm-provider.test.ts` — OpenRouter generate + generateStructured (Requirements 2.3.1–2.3.3)
  - **Status: needs DEFAULT_LLM_API_KEY set**

- [x] 3.4 `tests/integration/credentials-service.test.ts` — full CRUD + revoke + cross-user isolation (Requirements 2.4.1–2.4.6)
  - **Status: needs MongoDB running locally**

## Sync Rule

When any test fails:
1. Identify whether the bug is in the **test** (wrong expectation) or the **implementation** (wrong code)
2. Fix the implementation in `src/`
3. Update the corresponding task above with the new status
4. If the fix changes a contract, update `ai-web-agent-platform` design or requirements to match
