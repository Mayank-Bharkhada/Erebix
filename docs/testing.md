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
| `tests/unit/tenant-utils.test.ts` | 8 | P1-02 legacy→org role mapping, per-role permissions, stale-permission detection, backfill membership shape |
| `tests/unit/auth-jwt.test.ts` | 4 | P1-03 `{id,orgId,orgSlug}` payload, no role claims, forged/malformed rejection |
| `tests/unit/auth-signin.test.ts` | 4 | P1-03 sanitized user + active-org summary, membership/org gating, wrong password |
| `tests/unit/tenant-middleware.test.ts` | 4 | P1-04 req.tenant, inactive membership, permission enforcement, stale orgSlug |
| `tests/unit/auth-org-switch.test.ts` | 4 | P1-05 `/auth/me` org list and switch-org token reissue |
| `tests/unit/tenant-scoping.test.ts` | 4 | P1-06 task/credential queries include orgId |
| `tests/unit/rbac-matrix.test.ts` | 4 | P1-08 permission matrix consistency and privilege ordering |
| `tests/unit/quota-service.test.ts` | 6 | P1-09 admission/idempotency/fail-closed, Lua shape, heartbeat/release |
| `tests/unit/membership-management.test.ts` | 5 | P1-10 last-owner protection for role change/removal (mocked transactions) |
| `tests/unit/phase1-verification.test.ts` | 5 | P1-12 token/RBAC/route/ownership verification suite |
| `tests/unit/phase2-automation.test.ts` | 10 | Phase 2 verification verdicts, step/evidence mapping, guarded transitions, idempotency, immutable versions, runner quota/verification paths |
| `tests/unit/phase3-dashboard.test.ts` | 8 | Phase 3 quota usage snapshot (available/unavailable) and dashboard asset/API contract, tab navigation, safe evidence rendering, membership-id removal |
| `tests/unit/phase4-authenticated-automation.test.ts` | 6 | Phase 4 login-config validation, domain check, secure injection, challenge/verification failures, secret redaction |
| `tests/unit/phase5-browser-infrastructure.test.ts` | 5 | Phase 5 session ownership/TTL/run scoping, pacing bounds, screenshot evidence |
| `tests/unit/phase6-scheduling.test.ts` | 9 | Phase 6 condition evaluation/result hashing, webhook signatures, run-event mapping, schedule dispatch idempotency/overlap, validation |
| `tests/unit/phase7-verified-memory.test.ts` | 4 | Phase 7 full-plan reuse, org/user Qdrant filters, miss handling, planner prefers verified memory |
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
| `tests/integration/credentials-service.test.ts` | 6 | Credential CRUD, revoke, cross-user isolation (P1-06: now passes `TEST_ORG`) |

Total defined: 146 (129 unit + 17 integration). All 129 unit tests pass; integration tests require external services. Definitions in `.kiro/specs/ai-platform-testing/` are historical context only — [status.md](./status.md) tracks their drift.

## Known broken / stale tests

- The previously stale `analyser.test.ts` and `agent-state.test.ts` were updated: routing now lives in the production `graphs/shared/routing.graph.ts` module used by both graphs, and state tests assert `orgId` rather than the removed `mode`. All unit tests pass.
- `bypass-memory.test.ts` and `proxy.test.ts` exercise inlined copies of algorithms rather than production services; passing them does not validate source code.
- `tests/integration/vectorstore.test.ts:17-21` hardcodes a cloud Qdrant URL and API key instead of reading config; values are intentionally not reproduced here.
- Unit tests depend on `.env` satisfying strict validation (`env.config.ts:19-104`); `tests/setup.ts` overrides only a subset of variables.
- `npm run check:cycles` currently fails before analysis: `madge`'s `@typescript-eslint/typescript-estree` reads `ts.Extension.Cjs`, which is undefined with the installed TypeScript version. This is a tooling incompatibility, not a reported circular dependency; it was not resolved in these phases.

## Integration prerequisites

Integration tests require running external services and valid credentials from `.env`: MongoDB, OpenRouter, Ollama, Qdrant. They were not executed when this documentation was written; do not assume they pass.
