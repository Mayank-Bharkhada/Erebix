# Phase 1 implementation plan — Global Identity & Multi-Tenancy

Approved implementation plan for Phase 1 of [target-architecture.md](./target-architecture.md). This document records task order and the four technical clarifications approved before implementation. It does **not** change any confirmed architecture decision. Current implementation status remains in [status.md](./status.md).

## Confirmed decisions governing Phase 1

- Global unique email; one global user may belong to multiple organizations; recovery at global user level; no per-org duplicate accounts.
- Four initial organization roles: **Owner, Admin, Member, Viewer**, with the permission matrix defined in the approved plan.
- Authorization uses the **active organization's Membership**, validated from the database per request.
- Legacy `User.role` is **preserved** through backfill and removed only in a later cleanup release (P1-11), after verification.
- Memory redesign and unrelated removals are deferred to their replacement phases; Phase 1 only scopes data that must remain available.

## Task order

1. **P1-01** — Tenant types + Organization/Membership models; User unchanged. **COMPLETE** — models and types registered; legacy `User.role` preserved; no behavior change.
2. **P1-02** — Default org + membership backfill + verification; preserve legacy role. **COMPLETE** — idempotent startup seed (`seeds/tenant.seed.ts`) upserts the org by `DEFAULT_ORG_SLUG`/`DEFAULT_ORG_NAME` and backfills one active membership per user using the approved role mapping; pure mapping helpers unit-tested (`tests/unit/tenant-utils.test.ts`). No other collections scoped yet.
3. **P1-03** — JWT + sign-in + active-org selection in token/response. **COMPLETE** — sign-in resolves the oldest active membership in an active org, returns sanitized user + org summary, issues `{id, orgId, orgSlug}` JWT (no role claims), malformed/expired JWTs now 403. Unit-tested. Explicit switch-org remains P1-05.
4. **P1-04** — Tenant context middleware + request typing. **COMPLETE** — `tenantMiddleware` validates active membership/org from DB per request, enforces route permissions, sets `req.tenant`; wired into agent/credentials/tokens routes.
5. **P1-05** — `/auth/me` + `/auth/switch-org` endpoints. **COMPLETE** — sanitized identity/available orgs and JWT reissue for an active target org.
6. **P1-06** — Org-scoped repositories/backfill for tasks, credentials, audit, sessions. **COMPLETE** — `orgId` added to `AgentTask`/`Credential`/`CredentialAuditLog` (schemas + all service queries), backfilled at startup; `AgentState` and browser sessions carry `orgId`; controllers pass `req.tenant.orgId`. Memory deferred to Phase 7.
7. **P1-08** — RBAC permission matrix + route guards. **COMPLETE** — canonical matrix + named route permission sets; matrix documented above and consistency-tested.
8. **P1-09** — Quota reservation leases. **COMPLETE** — Lua-atomic admission via org-scoped ZSET + per-run lease keys, idempotent duplicate handling, once-only daily usage, heartbeat/release/janitor, fail-closed on Redis errors; wired into run endpoint. Reconciliation with authoritative Run state deferred to Phase 2.
9. **P1-07** — Controller migration to `req.tenant`. **COMPLETE** — agent and credentials controllers pass `req.tenant.orgId` alongside `req.user._id`; auth `me`/`switch-org` remain identity-level and intentionally use `req.user`.
10. **P1-10** — Membership management endpoints + ownership invariants. **COMPLETE** — `/api/organizations/members` CRUD + transfer; atomic last-owner protection via MongoDB transactions (replica set required).
11. **P1-12** — Isolation/permission/quota/ownership verification + compatibility tests. **COMPLETE** — unit verification suite; full unit suite 76 passing, 9 pre-existing stale failures unchanged.
12. **P1-11** — Legacy global role cleanup. **COMPLETE** — `User.role`, Role model/seed, and hierarchy checks removed; `tenantMiddleware` is sole authorization source.

## RBAC permission matrix (P1-08)

Canonical source: `backend/src/services/auth/api/constants.auth.ts` (`orgRolePermissions`) and `auth/modules/organizations/shared/utils/tenant.utils.ts` (`permissionsForRole`); a unit test asserts they stay identical. Route guards use `routePermissions` named sets.

| Permission | owner | admin | member | viewer |
|---|:---:|:---:|:---:|:---:|
| `org:read` | ✓ | ✓ | ✓ | ✓ |
| `org:manage` | ✓ | ✓ | — | — |
| `org:transfer-ownership` | ✓ | — | — | — |
| `member:read` | ✓ | ✓ | ✓ | ✓ |
| `member:manage` | ✓ | ✓ | — | — |
| `automation:read/write/publish` | ✓ | ✓ | ✓ | read only |
| `run:read/create/cancel` | ✓ | ✓ | ✓ | read only |
| `credential:read/write` | ✓ | ✓ | ✓ | — |
| `evidence:read` | ✓ | ✓ | ✓ | ✓ |
| `notification:read` | ✓ | ✓ | ✓ | ✓ |

`tenantMiddleware([...])` checks the **active membership's** `permissions[]` from MongoDB per request — JWT role claims are never trusted.

## Technical clarifications (approved)

### P1-09 — Redis quota reservations

- Use an **organization-scoped sorted set** with lease-expiry indexing plus **individual reservation keys** per active Run.
- Perform **expiry cleanup, capacity checking, and reservation creation atomically in Lua**. Do not use `SCAN` to count active reservations; count via the sorted set (`ZCARD`/range by expiry score).
- Lease keys carry `runId`, `orgId`, `expiresAt`, `heartbeatAt`. Heartbeat renews TTL and sorted-set expiry score. Release is idempotent (Lua deletes only matching `runId`).
- A janitor removes expired leases using the sorted set; expiry **does not prove execution stopped** — reconciliation with authoritative Run/worker state is required before treating a run as interrupted.
- Daily usage is a separate key and independent of concurrent reservations.

### P1-09 — Redis recovery / fail-closed admission

- While Redis is unavailable, **block new Run admission** (`QUOTA_UNAVAILABLE`, 503); never silently bypass quota.
- After Redis recovers, **reconcile active reservations against authoritative Run/worker state** before allowing new admissions. Do not assume an expired lease means execution stopped.

### P1-09 — Daily usage idempotency

- Duplicate reservation requests for the same `runId` must be idempotent: they return the existing lease and **never increment daily usage more than once**.
- Daily usage counters are independent from concurrent-reservation leases and must not be used for concurrency checks.

### P1-10 — Ownership invariants

- Last-owner protection must be enforced **atomically** so concurrent membership operations cannot remove or demote every Owner.
- Only an Owner can transfer ownership; Admin cannot remove or demote the last Owner; every organization always retains at least one active Owner.

## Documentation rule

Per [governance.md](./governance.md), each implementation task must update the docs its change actually affects (`docs/data.md`, `docs/api.md`, `docs/configuration.md`, `docs/architecture.md`, `docs/testing.md`, `docs/status.md`) and report them in its final summary. `docs/target-architecture.md` changes only if a confirmed decision changes.
