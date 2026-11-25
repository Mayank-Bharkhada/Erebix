# Erebix shared documentation

This directory is the tool-independent knowledge base for the project. Kiro, Claude Code, other AI agents, and humans use the same files. Do not create per-tool copies of this content.

Source code is the primary source of truth for **current** behavior. These docs describe the implementation as it exists; where behavior is aspirational it is explicitly marked **Planned** in [status.md](./status.md). The confirmed **target** design — multi-tenant dashboard/API platform with durable automation runs, authenticated workflows, recurring monitoring, and verified results — is in [target-architecture.md](./target-architecture.md).

## Governance (mandatory)

[docs/governance.md](./governance.md) is the canonical documentation policy for **every** code change, whether made by Kiro, Claude Code, another agent, or a human. It defines the before/after workflow, the impact-based doc map, cross-agent rules, and an advisory git-hook mechanism. Tool instruction files point to it; they do not restate it.

## Start here

| Document | Contents |
|---|---|
| [architecture.md](./architecture.md) | Repository layout, runtime stack, bootstrap, request flow, module responsibilities, external integrations. |
| [api.md](./api.md) | HTTP surface, authentication, request/response conventions. |
| [data.md](./data.md) | MongoDB connections/models, task state, agent state, vector data, credential vault. |
| [workflows.md](./workflows.md) | Agent execution, provider registries, browser sessions, queue/jobs, knowledge layer. |
| [configuration.md](./configuration.md) | Environment variables (names only), runtime config, deployment notes. |
| [testing.md](./testing.md) | Test commands, coverage, prerequisites, known broken/stale tests. |
| [status.md](./status.md) | Implemented / partial / planned matrix and known documentation drift. |
| [target-architecture.md](./target-architecture.md) | Confirmed target design: tenancy, automation/versioning, execution, login, browser infra, scheduling, notifications, quotas, phased roadmap with status, dependencies and completion criteria, guardrails. |
| [implementation-plan-phase1.md](./implementation-plan-phase1.md) | Approved Phase 1 task order, technical clarifications, and per-task documentation impact. |

## Ownership and update rules

- `docs/` owns current implementation facts. `backend/docs/ai-automations/` holds the original long-form product/architecture vision (partly aspirational; see [status.md](./status.md)).
- `.kiro/` and `.claude/` own only tool-specific instructions — not project facts. They may point here, but must not duplicate these docs.
- Every code change must follow [docs/governance.md](./governance.md): read docs and source first, identify affected docs by actual impact, update them after implementation, verify against source, and report the updated docs (or explicitly why none were needed) in the final summary.
- Never store secrets in docs. Environment variable names are fine; values are not.

## Evidence convention

References like `backend/src/api.ts:44` are file:line pointers to the source snapshot used when this documentation was written. If code and docs disagree, the code wins — fix the doc, then note any unresolved discrepancy in [status.md](./status.md).
