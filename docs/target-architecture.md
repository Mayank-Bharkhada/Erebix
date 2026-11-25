# Target architecture (confirmed product direction)

This document records the **authoritative target design** for Erebix, confirmed by the product owner. It supersedes earlier recommendations and the aspirational vision in `backend/docs/ai-automations/`.

Current implementation status remains in [status.md](./status.md). This document describes the destination, not what exists today. Per [governance.md](./governance.md), any implementation change that moves the system toward this target must update the affected current-state docs as well.

## Confirmed product decisions

1. **Primary experience:** Dashboard + API platform (both first-class).
2. **Recurring monitoring:** core feature in the initial product.
3. **Stealth/anti-detection:** core product capability.
4. **Credentials:** used for automated login and authenticated website actions.
5. **Deployment:** one shared multi-user platform with organization-based tenancy.

**Deployment shape:** start as a single deployable Node.js application with clear domain boundaries; split into separate services only if actual scaling or operational requirements justify it. No microservices by default.

## Product architecture

Self-hostable autonomous web-agent platform delivering: on-demand browser automation, recurring website monitoring, user-configured authenticated workflows, browser identity/session/proxy management, verified results and evidence, dashboard + webhook notifications, and organization-based multi-tenancy/resource management.

## A. Identity and organization management

- **User** — global identity and authentication; email/password or supported auth methods; account status and security settings. Users may belong to multiple organizations.
- **Organization** — tenant and billing/resource boundary; settings, quota configuration, org-level integrations.
- **Membership** — links users to organizations with org-specific roles/permissions. A user selects an active organization for dashboard/API use.
- **JWT** identifies user and active organization; authorization validates **current membership and permissions**, not stale JWT role claims alone.
- Every organization-owned record carries `orgId`.

## B. Automation domain

| Entity | Responsibility |
|---|---|
| `Automation` | Name, description, org ownership, configuration, active/inactive status, current published version. |
| `AutomationVersion` | Immutable instructions, browser actions, workflow config, login config references, created/published timestamps. Editing creates a new version. |
| `Run` | One manual or scheduled execution; references the exact automation version used; overall status and timestamps. |
| `RunAttempt` | One attempt to complete a Run; retry number, errors, recovery info. Retries are not new scheduled executions. |
| `Step` | An individual planned/executed action. |
| `Evidence` | Screenshots, extracted data, browser observations, other execution evidence. |
| `Result` | Final structured output and verification outcome. |

Every Run references an immutable AutomationVersion. Existing executions continue with their starting version.

## C. Execution engine

One LangGraph engine; no multiple unused graphs. Lifecycle:

1. Receive manual or scheduled Run request.
2. Validate org access, quotas, automation version.
3. Create and queue Run.
4. Worker claims Run via guarded state transition.
5. Planner generates structured, validated steps.
6. Executor performs browser actions; each step records outcome and evidence.
7. Verifier checks whether the requested business outcome was achieved.
8. Recover from retryable failures or replan where appropriate.
9. Persist a terminal result.
10. Dispatch notifications.

Terminal states: `completed` (outcome verified), `partial` (partial work, outcome not fully achieved), `failed`, `cancelled`, `waiting_for_user` (intervention required, e.g. access challenge). A Run is **never** completed merely because the LLM returned a response or the graph reached its end.

## D. User-configured login and credentials

Login configuration lives with the automation, not in app releases: website/domain, login URL, username selector, password selector, submit selector, optional extra steps, optional post-login verification selector/condition, credential reference.

Flow: user creates/selects credential → configures selectors → attaches login config to automation → planner receives only redacted credential metadata → dedicated auth component decrypts just in time → injects into scoped browser context → verifies login → reuses authenticated session only within authorized scope/lifetime.

Security: no decrypted credentials to the LLM; none in prompts, logs, screenshots, evidence or results; validate domain ownership and credential access; support revocation and session invalidation; auditable credential-access history.

## E. Browser infrastructure

Chromium is the primary engine initially. Separate concepts: browser process (long-lived worker-level), browser context (isolated execution), page, authenticated session (scoped), identity profile (fingerprint/config), proxy profile (network routing).

Isolation: no authenticated context sharing across organizations; no session reuse across unrelated users/automations without authorization; TTL and cleanup; reliable page/context release; controlled persistent sessions only where required.

Stealth is a **measurable set of capabilities** (fingerprint, proxy, pacing, compatibility, challenge detection), not a universal undetectability promise. Access challenges produce explicit `waiting_for_user`/failure states, never silent success.

## F. Scheduling and monitoring

**MongoDB is the source of truth** for automation/schedule definitions; BullMQ is the dispatch mechanism only.

`Schedule`: automation ID + version policy, interval or cron, enabled/paused, next execution, monitoring condition, missed-run policy, overlap policy. Dispatch via BullMQ `upsertJobScheduler`.

Lifecycle: scheduler dispatches → worker validates schedule/org → creates Run → same execution engine → verifier produces structured output → monitoring compares with previous successful result → condition evaluator decides notification → dedupe → next execution managed independently.

Recovery: rebuild BullMQ schedulers from MongoDB after Redis recovery; dedupe duplicate job delivery; recover/mark interrupted Runs after crashes; prevent overlapping runs per schedule; keep retries separate from next scheduled execution.

## G. Notifications

Channels: **dashboard inbox** (run completed/failed, condition triggered, content changed, auth required, intervention needed, schedule issues) and **webhooks** (org-level endpoints, event subscriptions, signed payloads, attempts/status, retry policy/history, secret rotation).

One `NotificationRecord` per event. Delivery failure never changes the underlying Run outcome.

## H. Organization-level resource quotas

Organization is the primary quota boundary: concurrent Runs, concurrent browser contexts, daily/monthly Runs, scheduled automations, browser execution duration, evidence storage, optional API limits. Enforcement uses atomic/distributed reservation and release across workers. Per-user limits are optional later policy.

## I. Memory and learning

Retain only verified workflow patterns, verified site compatibility, useful selector observations, and known failure/recovery patterns. Never learn from no-ops or unverified LLM responses. Every learned pattern has provenance, org scope where applicable, and a verified outcome.

## Persistence ownership

| Store | Owns |
|---|---|
| MongoDB | Users, orgs, memberships, automations, versions, runs, schedules, credential metadata, evidence, results, notifications |
| Redis/BullMQ | Job dispatch, worker coordination, distributed execution controls — not business truth |
| Qdrant | Org-scoped semantic memory and verified workflow knowledge |
| Credential vault | Encrypted credential material and secure decryption |
| Browser workers | Browser processes, contexts, pages, execution resources |

Every org-owned business record includes `orgId`; repositories require an authenticated tenant context; worker jobs carry and validate `orgId`.

## Implementation roadmap (ordered by dependency)

Status: **done** means implemented and verified in source; **current** is in progress; **planned** is not implemented. See [status.md](./status.md) for verified current implementation state.

| Phase | Status | Scope / objective | Depends on | Completion criterion |
|---|---|---|---|---|
| 0 — Architecture & contracts | done | Agree data model, ownership, auth model, versioning, run lifecycle, API contracts, browser ownership, queue recovery/idempotency, quota model | — | Contracts agreed before implementation (recorded in this doc and the approved Phase 1 plan) |
| 1 — Global identity & multi-tenancy | current (P1-01 done; P1-02 onward planned) | Global User, Organization, Membership, active org selection, JWT, tenant middleware, scoped repositories, RBAC, distributed quotas | Phase 0 | Users join multiple orgs with no data leakage; detailed tasks in [implementation-plan-phase1.md](./implementation-plan-phase1.md) |
| 2 — Automation, versioning & durable execution | planned | Automation/Version, Run/Attempt, Step/Evidence/Result, one graph, planner/executor/verifier, guarded transitions, idempotent creation, worker recovery | Phase 1 complete | Trustworthy, recoverable Run results |
| 3 — Core dashboard & API | planned | Org selector, membership mgmt, automation config/version history, run/evidence viewer, quota visibility | Phase 1; Phase 2 contracts | Users manage automations without DB inspection |
| 4 — Credentials & authenticated automation | planned | Credential UI/API, user-configured selectors, auth component, secure injection, login verification, session lifecycle, audit | Phase 1; Phase 2 (Step/Evidence); Phase 3 (UI) | Authenticated workflow runs without exposing secrets |
| 5 — Browser infrastructure | planned | Chromium lifecycle, isolated contexts, identity profiles, proxy inventory/health, pacing/backoff, session TTL, health/recovery, challenge detection, evidence | Phase 1 (quotas/org isolation); Phase 2 (Step/Evidence) | Isolated, recoverable browser resources under concurrent org workloads |
| 6 — Recurring monitoring & notifications | planned | Schedules, `upsertJobScheduler`, reconstruction, dedupe/overlap, condition evaluation, change detection, inbox, signed webhooks | Phase 2 (durable Run); Phase 3 (dashboard); Phase 5 (evidence) | Reliable recurring alerts with dedupe |
| 7 — Memory, optimization, advanced | planned | Verified memory, site knowledge, performance optimization, extra engines/providers/integrations | Phase 2 (verified Result); Phase 5 (evidence) | Efficiency improves from verified outcomes without isolation/reliability regressions |

## Migration principles

1. Introduce Organization/Membership; preserve existing users.
2. Backfill existing data into a default organization and add `orgId`.
3. Introduce Automation/Run models; migrate `AgentTask` via a compatibility layer.
4. Move execution to the new Run lifecycle.
5. Replace the old scheduler with MongoDB-backed schedules + BullMQ schedulers.
6. Connect the vault to real browser login execution.
7. Remove obsolete models/routes/services/unused graphs only after responsibilities are migrated.
8. Keep API compatibility where practical; do not preserve abstractions that undermine the new model.

## Architectural guardrails

- MongoDB owns business state; Redis/BullMQ only dispatch/coordinate.
- A Run is one execution; a RunAttempt is one attempt.
- Every Run references an immutable AutomationVersion.
- Every org-owned resource is tenant-scoped; global users access orgs through Membership.
- Quotas enforced across workers.
- Credentials never enter LLM prompts.
- Completion requires verified business outcomes.
- Memory learns only from verified outcomes.
- Browser sessions respect tenant/user authorization.
- Monitoring is a first-class capability of the same engine.
- Dashboard and API use the same application services.
- No microservices without demonstrated need; remove dead abstractions when replaced.

## Decisions deferred to dependent phases

**Resolved during Phase 1 planning:** global email uniqueness and account recovery at the global user level (no per-org duplicate accounts); initial organization roles Owner/Admin/Member/Viewer with the permission matrix in [implementation-plan-phase1.md](./implementation-plan-phase1.md).

**Still unresolved — validate before implementing the dependent component:** credential selector format and multi-step authentication (Phase 4); webhook signing/retry/delivery retention (Phase 6); quota defaults and upgrade policy (Phase 1/P1-09 — permissive defaults acceptable initially); evidence retention (Phase 2); shared vs separate Qdrant collections with mandatory org filtering (Phase 7); browser worker process model (Phase 5); dashboard technology and hosting (Phase 3); proxy provider, CAPTCHA handling and related operational costs (Phase 5+).

These are implementation details, not blockers for the overall architecture.
