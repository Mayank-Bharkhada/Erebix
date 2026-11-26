# HTTP API (as implemented)

Base mounts: `src/app.ts:61-72`, `src/api.ts:31-61`. All protected routes require auth + an active org membership with the named permission; see the auth mechanics below.

## Public endpoints

| Method | Path | Handler | Notes |
|---|---|---|---|
| GET | `/health` | inline (`app.ts:61-66`) | App-level health check; body includes `uptime`. |
| GET | `/api/health` | inline (`api.ts:29-36`) | Second health check; body includes `uptime` and `version`. |
| POST | `/api/auth/signin` | `AuthController.signIn` (`services/auth/api/router.auth.ts:24`) | **(P1-03)** Returns `{user: {id, email}, token, activeOrganization: {id, slug, name, role, permissions, status}}`. The password hash and role document are no longer returned. The active org is the user's oldest active P1-02 membership in an active org; sign-in fails (401) without one. Invalid body → 400; unknown email/wrong password/no active org → 401. |
| — | `/admin/bull` | Bull Board, mounted from `index.ts:109-119` | Queue dashboard, **no authentication**, mounted after the global error handler with a no-store cache-control middleware. |

## Authenticated endpoints

All endpoints below require `Authorization: Bearer <token>` and `authMiddleware()` (identity validation only since P1-11). **(P1-04)** every protected route also runs `tenantMiddleware([...permissions])`, which resolves the active membership/org from MongoDB on each request, rejects when the membership or org is inactive/removed, verifies the token's `orgSlug` against the DB, checks the route's required permissions from the membership's `permissions[]`, and sets `req.tenant`. Guards are applied per route for `/api/agent` and `/api/credentials`; `authMiddleware` + bare `tenantMiddleware()` are applied at the `/api/tokens` mount (`api.ts:42`). A new route added to the agent/credentials routers without explicit guards would be public.

### Organization membership (P1-10, `services/auth/modules/memberships/api/router.memberships.ts`)

Mounted at `/api/organizations/members`. All routes require auth + active membership + the named DB-backed permission.

| Method | Path | Permission | Behavior |
|---|---|---|---|
| GET | `/` | `member:read` | Lists members of the active org. |
| POST | `/` | `member:manage` | Adds a member `{userId, role}` with role permissions. |
| PUT | `/:id/role` | `member:manage` | Changes role; 409 `LastOwnerError` if it would leave no active Owner. |
| DELETE | `/:id` | `member:manage` | Removes a member; 409 if last active Owner. |
| POST | `/transfer-ownership` | `org:transfer-ownership` | `{toMembershipId}`; caller (an Owner) is demoted atomically as target is promoted. |

Owner invariants are enforced inside MongoDB transactions (requires a replica set); concurrency cannot remove/demote every Owner.

### Organization usage (Phase 3)

| GET | `/api/organizations/usage` | `org:read` | `{orgId, role, quotas: {available, config, activeRuns, dailyRuns}, runsByStatus}`; quota config comes from `req.tenant.quota`; `available:false` means Redis could not be read (never used for admission). |

### Auth / tokens

| Method | Path | Handler |
|---|---|---|
| POST | `/api/auth/verifyToken` | `AuthController.verifyToken` |
| GET | `/api/auth/me` | `AuthController.me` — **(P1-05)** `{user, activeOrganization, organizations[]}`; 403 without an active membership. |
| POST | `/api/auth/switch-org` | `AuthController.switchOrg` — **(P1-05)** body `{orgId}`; returns `{token, activeOrganization}` reissued for that org; 403 if not a member or org inactive. |
| GET | `/api/tokens/verifyAuth` | `TokenController.verifyToken` (auth is applied twice; `api.ts:42` and `router.tokens.ts:24`) |

### Agent tasks (`services/ai/modules/agent/api/router.agent.ts:20-52`)

| Method | Path | Behavior |
|---|---|---|
| POST | `/api/agent/tasks` | Validates `{prompt}` (`schema.agent.ts:15-17`), inserts task with status `planning`. Does **not** start execution. |
| POST | `/api/agent/tasks/:id/run` | Verifies org+user ownership, performs fail-closed quota admission (P1-09), then fire-and-forgets `AgentService.runTask(taskId,orgId,userId,prompt)`. Returns 503 `QUOTA_UNAVAILABLE` when Redis is down, 409 `QUOTA_EXCEEDED` when capacity is full, otherwise 200. |
| GET | `/api/agent/tasks` | Paginated list for authenticated user (`page`, `limit` coercion in `schema.agent.ts:19-22`). |
| GET | `/api/agent/tasks/:id` | Task detail for authenticated user. |
| DELETE | `/api/agent/tasks/:id` | Sets status `cancelled` if the task exists; does not remove a BullMQ job or stop an already-running graph (which may overwrite the status on completion). |

No `mode`, `condition`, or `interval` fields are accepted by task creation. The `research` graph is registered but never invoked by these endpoints.

### Credentials (`services/credentials/api/router.credentials.ts:24-46`)

| Method | Path | Behavior |
|---|---|---|
| POST | `/api/credentials` | Encrypt and store `{platform, label, value, username?}`; returns metadata (including username) only. The username is used for user-configured login; the value is the encrypted secret. |
| GET | `/api/credentials` | Lists metadata for authenticated user, newest first; never returns values. |
| PUT | `/api/credentials/:id` | Re-encrypts with a fresh IV; `{value}` required. |
| DELETE | `/api/credentials/:id` | Soft revoke (`revokedAt`); audit entry written. |

No endpoint retrieves plaintext values or audit history. All queries are scoped by `userId` in the service layer (`credentials/domain/service.credentials.ts`). `getCredentialForLogin()` is the only in-process accessor that returns the decrypted value, alongside the username; it is called by `AuthFlowService` and writes the same `read` audit entry.

### Automations and durable runs (Phase 2, `services/automation/api/router.automation.ts`)

Mounted at `/api/automations`. Every route requires `authMiddleware()` + `tenantMiddleware(<named permission>)`; all service queries filter by `req.tenant.orgId`. An `Automation` owns immutable `AutomationVersion`s; a `Run` references one version and has `RunAttempt`/`Step`/`Evidence`/`Result` records.

| Method | Path | Permission | Behavior |
|---|---|---|---|
| GET | `/` | `automation:read` | Lists automations in the active org. |
| POST | `/` | `automation:write` | Creates automation + its first published version from `{name, description?, instructions, workflow: {steps}, loginConfig?}`; `loginConfig` is validated (requires `website` + valid `loginUrl`) and is version-owned. |
| GET | `/:id` | `automation:read` | Automation detail; 404 when cross-org. |
| GET | `/:id/versions` | `automation:read` | Version history, newest first. |
| POST | `/:id/versions` | `automation:write` | Creates a new immutable version; version numbers are assigned with duplicate-key retry. |
| POST | `/:id/versions/:versionId/publish` | `automation:publish` | Stamps `publishedAt` (the only version mutation) and points the automation at that version. |
| POST | `/:id/runs` | `run:create` | Creates a queued Run for the published (or supplied immutable) version. `{idempotencyKey?, versionId?, trigger?}`; duplicate keys reuse the existing Run (201, `created:false`). |
| GET | `/runs/all` | `run:read` | Lists runs; optional `?automationId=<id>` filter. Registered before `/runs/:id`. |
| GET | `/runs/:id` | `run:read` | Run + steps, evidence, result, attempts. |
| POST | `/runs/:id/start` | `run:create` | Performs fail-closed quota admission (409 `QUOTA_EXCEEDED`, 503 `QUOTA_UNAVAILABLE`), then enqueues a BullMQ run job with `jobId = runId` for idempotent dispatch. |
| DELETE | `/runs/:id` | `run:cancel` | Guarded transition to `cancelled`; releases the quota lease. Running graphs cannot overwrite a cancelled terminal state. |

Run terminal statuses are `completed | partial | failed | cancelled | waiting_for_user`. `completed` requires a verified business outcome (result + completed steps + evidence), not merely a finished graph.

## Auth mechanics

- **(P1-03)** `POST /api/auth/signin` looks up the user with `.select("+password")`, compares with bcrypt, resolves their oldest active `Membership` in an active `Organization`, and signs a 24 h JWT containing `{id, orgId, orgSlug}` (`service.auth.ts:30-88`, `jwt.utils.ts:29-46`). No role or permission claims are issued; active-membership authorization is database-driven and arrives in P1-04.
- `authMiddleware()` (P1-11) requires the Bearer token, loads the global user from MongoDB, and sets `req.user` and `req.authClaims`. The legacy global `Role` hierarchy check and `User.role` are gone; authorization is exclusively via `tenantMiddleware`.
- **(P1-04)** `tenantMiddleware(permissions)` runs after `authMiddleware`, resolves `{userId, orgId}` from the token against active `Membership` + `Organization` documents via `MembershipService.resolveActiveTenant`, sets `req.tenant` (`TenantContext`: orgId/orgSlug/userId/role/permissions/membershipId), rejects mismatched `orgSlug`, and enforces the route's permission list from the DB membership — not JWT claims. `auth/api/middleware.auth.ts`, `auth/modules/memberships/domain/service.memberships.ts`.
- Status codes: missing/invalid-shaped token, **malformed/expired/bad-signature JWT (P1-03 fix)**, or insufficient role → 403 (`ResponseHandler.forbidden`); sign-in validation failure → 400; wrong password or unknown email → 401. `jwt.verify()` errors are caught in the middleware instead of bubbling to the global 500 handler (`middleware.auth.ts:55-65`).
- **(P1-03)** The JWT payload is `{id, orgId, orgSlug, iat, exp}`. The old `{id, role}` payload, the unused `tenantId` claim, and the password-hash/role-document in the sign-in response are gone (`jwt.utils.ts:20-37`, `service.auth.ts`). Sign-in returns a sanitized `{id, email}` user plus an `activeOrganization` summary; org role/permissions can change without token reissue because they are read from the DB.
- Password hashing is a Mongoose pre-save hook with bcrypt cost 12 (`auth/modules/users/domain/model.users.ts:38-41`).

## Conventions

- Async handlers/middleware are wrapped with `RequestHandler.wrap()` (`shared/handlers/request.handler.ts:19-26`).
- Responses use `ResponseHandler` (`shared/handlers/response.handler.ts`): `{success, message, timestamp, data?}` or `{success, message, timestamp, error: {code, details}}`. Do not call `res.json()` directly. P1-09 adds `conflict()` (409) and `serviceUnavailable()` (503) for quota admission outcomes.
- Global error middleware logs and returns 500 for **all** thrown errors, including expected 404/409 cases (`shared/middlewares/error.middleware.ts:20-23`).

### Schedules and notifications (Phase 6)

All routes require auth + active membership + the named permission. `Schedule` documents in MongoDB are the source of truth; BullMQ schedulers are rebuilt from them on boot.

| Method | Path | Permission | Behavior |
|---|---|---|---|
| GET | `/api/schedules` | `automation:read` | Lists schedules (optional `?automationId=`). |
| POST | `/api/schedules` | `automation:write` | `{automationId, name, everyMs? | cron?, timezone?, versionId?, condition?, missedRunPolicy?, overlapPolicy?}`; exactly one of `everyMs`/`cron`. Returns the schedule; the BullMQ scheduler is upserted immediately. |
| GET | `/api/schedules/:id` | `automation:read` | Schedule detail. |
| PATCH | `/api/schedules/:id` | `automation:write` | `{enabled?, condition?}`; scheduler is upserted/removed accordingly. |
| DELETE | `/api/schedules/:id` | `automation:write` | Deletes the schedule and its BullMQ scheduler. |
| GET | `/api/notifications` | `notification:read` | Dashboard inbox, newest first; `?unreadOnly=true&limit=1..200`. |
| POST | `/api/notifications/:id/read` | `notification:read` | Marks one notification read (org-scoped). |
| GET | `/api/notifications/webhooks` | `org:manage` | Lists endpoint metadata — signing secrets are never returned. |
| POST | `/api/notifications/webhooks` | `org:manage` | `{url, events[]}`; creates an endpoint and returns its secret **once**. |
| PATCH | `/api/notifications/webhooks/:id` | `org:manage` | `{active}`; DELETE disables/removes the endpoint. |

Webhook payloads are signed with HMAC-SHA256 over `timestamp.payload`; headers: `X-Erebix-Timestamp`, `X-Erebix-Signature`, `X-Erebix-Event`. Delivery uses up to 3 attempts with bounded backoff and records each attempt; failures never change the Run outcome.

## Dashboard (Phase 3)

`GET /dashboard` serves a dependency-free, tabbed browser client (`services/dashboard/api/page.dashboard.ts`) with external JS/CSS at `/dashboard/app.js` and `/dashboard/app.css` so Helmet's CSP applies. Tabs: Overview (quota stat tiles/meters, runs-by-status chips, recent runs), Automations (create/list, create run), Runs (filter, refresh, start/cancel, structured detail panel with steps table, screenshot thumbnails and readable evidence/result), Schedules (create from an automation select, pause/resume/delete), Inbox (unread badge, mark read), and Members (add/remove). It uses only the HTTP API above (Bearer token in `localStorage`); Runs and Inbox poll every 10 s while active. There is no separate frontend build or business logic.

## Unmounted routes

`services/queue/modules/{queues,jobs}/api/router.*.ts` export empty routers; their controllers are constructor-only. No HTTP API exists for queue/job CRUD (`router.queues.ts:17-20`, `router.jobs.ts:17-20`).
