# Tech stack and commands (Claude Code)

Canonical stack, versions, env variable names, and deployment reality: `docs/architecture.md` and `docs/configuration.md`. Test commands and known stale tests: `docs/testing.md`.

- Runtime: Node.js + TypeScript (strict, ES2022, CommonJS output), Express 5, Mongoose 9, BullMQ 6 + Redis, Zod 4, Vitest 5.
- LLM calls use axios to OpenRouter; embeddings use axios to Ollama; vector store uses `@qdrant/js-client-rest`. No Anthropic/OpenAI SDK is present.
- Run npm commands from `backend/`. Prefer `npm run test:unit` for quick checks; integration tests need external services and valid `.env`.
- Never read, print, or commit `backend/.env` or `claude-openrouter.ps1` (local launcher). Env variable *names* are documented in `docs/configuration.md`; values belong only in local configuration.
- The checked-in `dist/` is stale; rebuild with `npm run build` before `npm start` or PM2.
