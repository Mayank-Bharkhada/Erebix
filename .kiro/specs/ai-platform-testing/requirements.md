# Requirements: AI Platform Testing

## Overview

This spec defines the test suite for the AI web agent platform. Tests are written in Vitest and must stay in sync with the platform spec (`ai-web-agent-platform`). When a test fails, the platform code is updated and the failing test describes the gap — the spec is not marked complete until the test passes.

---

## 1. Unit Tests (no external services required)

### 1.1 Vault (AES-256-GCM)
- **1.1.1** Encrypt/decrypt round-trip returns original plaintext for any input
- **1.1.2** Two encryptions of the same plaintext produce different IVs
- **1.1.3** Tampered `authTag` always throws — never silently decrypts
- **1.1.4** Tampered `encryptedValue` always throws
- **1.1.5** Encrypted payload never contains the plaintext string

### 1.2 Provider Registries
- **1.2.1** `LLMRegistry.resolve()` throws a descriptive error for unknown names
- **1.2.2** `LLMRegistry.resolve()` returns a defined instance after auto-registration
- **1.2.3** `EmbeddingsRegistry.resolve()` throws for unknown names
- **1.2.4** `EmbeddingsRegistry.resolve()` returns a defined instance after auto-registration
- **1.2.5** `VectorStoreRegistry.resolve()` throws for unknown names

### 1.3 Analyser Routing
- **1.3.1** `'done'` routes to `__end__`
- **1.3.2** `'retry'` below `MAX_RETRIES` routes to current node
- **1.3.3** `'retry'` at `MAX_RETRIES` escalates to `analyser`
- **1.3.4** `'replan'` below `MAX_REPLANS` routes to `planner`
- **1.3.5** `'replan'` at `MAX_REPLANS` routes to `__end__`
- **1.3.6** `null` routes to `__end__`
- **1.3.7** Router always returns a non-empty string — never `undefined`

### 1.4 Agent State
- **1.4.1** `createInitialState()` returns all array fields as `[]`
- **1.4.2** `createInitialState()` returns all nullable fields as `null`
- **1.4.3** `createInitialState()` returns all counters as `0`
- **1.4.4** No field in the returned state is `undefined`

### 1.5 Bypass Memory Selection
- **1.5.1** Returns the technique with the highest success rate
- **1.5.2** Excludes `degrading + successRate < 0.3` techniques when alternatives exist
- **1.5.3** Returns `DEFAULT` when all techniques are degrading + low-success
- **1.5.4** Returns `DEFAULT` for empty technique list
- **1.5.5** `successRate` stays in `[0, 1]` for any sequence of results

### 1.6 Fingerprint Service
- **1.6.1** All required fields (`userAgent`, `viewport`, `locale`, `timezone`, `platform`, `canvasNoise`, `webglVendor`, `webglRenderer`, `audioContextSeed`) are present
- **1.6.2** `viewport` has positive `width` and `height`
- **1.6.3** `canvasNoise` is a float strictly between 0 and 1
- **1.6.4** Two consecutive calls for the same domain differ in at least one field
- **1.6.5** `userAgent` is a non-empty string

### 1.7 Proxy Rotator
- **1.7.1** Throws `NoProxyAvailableError` when pool is empty
- **1.7.2** Returns a proxy when pool has entries
- **1.7.3** Does not select a failed proxy when alternatives exist
- **1.7.4** Falls back to any proxy when all are failed for a domain (never throws)
- **1.7.5** Failed proxy is usable for a different domain

---

## 2. Integration Tests (require external services)

### 2.1 Ollama Embeddings (requires Ollama + `nomic-embed-text`)
- **2.1.1** `embed()` returns a numeric array
- **2.1.2** `embed()` returns consistent dimensionality across different inputs
- **2.1.3** `embedBatch()` returns one vector per input
- **2.1.4** Semantically similar texts produce higher cosine similarity than unrelated texts

### 2.2 Qdrant Vector Store (requires Qdrant on `localhost:6333`)
- **2.2.1** `upsert()` inserts a point without throwing
- **2.2.2** `search()` returns results after upserting
- **2.2.3** `delete()` removes the point without throwing
- **2.2.4** Qdrant errors are wrapped as `VectorStoreError` — raw client errors never propagate

### 2.3 OpenRouter LLM (requires `DEFAULT_LLM_API_KEY`)
- **2.3.1** `generate()` returns a non-empty string
- **2.3.2** `generateStructured()` throws when response does not match schema
- **2.3.3** `generateStructured()` returns a validated object for a matching schema

### 2.4 Credentials Service (requires MongoDB)
- **2.4.1** `create()` stores credential — plaintext never returned in metadata
- **2.4.2** `list()` returns metadata only — no `value` or `encryptedValue` field
- **2.4.3** `getCredential()` decrypts and returns exact plaintext
- **2.4.4** `getCredential()` throws for a different `userId` (cross-user isolation)
- **2.4.5** `update()` re-encrypts and round-trip still returns new value
- **2.4.6** `getCredential()` throws `CredentialRevokedError` after `revoke()`
