# Testing

Commands run from `backend/` (`backend/package.json:12-16`):

```bash
npm test                  # all tests once (Vitest)
npm run test:watch        # watch mode
npm run test:coverage     # v8 coverage report
npm run test:unit         # unit tests only (tests/unit)
npm run test:integration  # integration tests only (tests/integration)
npm run check:cycles      # madge circular dependency check
```

## Configuration

- `backend/vitest.config.ts:6-31`: Node environment, globals enabled, `@` alias to `src`, `tests/setup.ts` as setup file, 30 s test timeout, coverage over `src/**/*.ts`.
- `backend/tests/setup.ts`: loads `.env` with dotenv, then overrides test-specific database names/ports/collection names. Because env validation is strict, a valid `.env` is needed even for unit tests.
- `backend/tsconfig.test.json` extends the base config with `rootDir: "."`, `types: ["vitest/globals"]`, `noEmit`; `tests/tsconfig.json` extends it for editor support.

## Suite contents

| File | Count | What it covers |
|---|---|---|
| `tests/unit/vault.test.ts` | 5 | Encrypt/decrypt round trip, unique IV, tamper detection, no plaintext in payload |
| `tests/unit/registry.test.ts` | 5 | LLM/embeddings/vector-store registry resolve & error behavior |
| `tests/unit/analyser.test.ts` | 7 | `routeAfterAnalysis` routing table (**stale — see below**) |
| `tests/unit/agent-state.test.ts` | 3 | `createInitialState` completeness (**stale — see below**) |
| `tests/unit/bypass-memory.test.ts` | 8 | Inlined copy of selection algorithm; success-rate bounds |
| `tests/unit/fingerprint.test.ts` | 5 | Field completeness and randomness |
| `tests/unit/proxy.test.ts` | 5 | Inlined copy of rotator; failure handling |
| `tests/integration/embeddings-provider.test.ts` | 4 | Ollama embed / batch / similarity |
| `tests/integration/vectorstore.test.ts` | 4 | Qdrant upsert/search/delete/error wrapping |
| `tests/integration/llm-provider.test.ts` | 3 | OpenRouter generate / structured generation |
| `tests/integration/credentials-service.test.ts` | 6 | Credential CRUD, revoke, cross-user isolation |

Total defined: 55 (38 unit + 17 integration). Definitions in `.kiro/specs/ai-platform-testing/` are historical context only — [status.md](./status.md) tracks their drift.

## Known broken / stale tests

- `tests/unit/analyser.test.ts:5` imports `routeAfterAnalysis` from `service.analyser.ts`, but no such export exists in `src/`. Routing moved to private methods in the two graph implementations. All 7 tests fail.
- `tests/unit/agent-state.test.ts:10,36` calls `createInitialState(..., mode)` and asserts a `mode` field; the implementation takes three arguments and has no `mode`. 2 tests fail.
- `bypass-memory.test.ts` and `proxy.test.ts` exercise inlined copies of algorithms rather than production services; passing them does not validate source code.
- `tests/integration/vectorstore.test.ts:17-21` hardcodes a cloud Qdrant URL and API key instead of reading config; values are intentionally not reproduced here.
- Unit tests depend on `.env` satisfying strict validation (`env.config.ts:19-104`); `tests/setup.ts` overrides only a subset of variables.

## Integration prerequisites

Integration tests require running external services and valid credentials from `.env`: MongoDB, OpenRouter, Ollama, Qdrant. They were not executed when this documentation was written; do not assume they pass.
