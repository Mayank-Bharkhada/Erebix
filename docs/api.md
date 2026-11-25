# HTTP API (as implemented)

Base mounts: `src/app.ts:61-72`, `src/api.ts:29-48`.

## Public endpoints

| Method | Path | Handler | Notes |
|---|---|---|---|
| GET | `/health` | inline (`app.ts:61-66`) | App-level health check; body includes `uptime`. |
| GET | `/api/health` | inline (`api.ts:29-36`) | Second health check; body includes `uptime` and `version`. |
| POST | `/api/auth/signin` | `AuthController.signIn` (`services/auth/api/router.auth.ts:24`) | Returns `{user, token}` in the response envelope. **Note:** the `.lean()`-populated user currently includes the password hash and full role document — see [status.md](./status.md). Invalid body returns 400; unknown email or wrong password returns 401 "Incorrect Password." |
| — | `/admin/bull` | Bull Board, mounted from `index.ts:109-119` | Queue dashboard, **no authentication**, mounted after the global error handler with a no-store cache-control middleware. |

## Authenticated endpoints

All endpoints below require `Authorization: Bearer <token>` and `authMiddleware("user")`. The guard is applied at the **mount level only** for `/api/tokens` (`api.ts:42`); `/api/agent` and `/api/credentials` apply it **per route** (`router.agent.ts:24-52`, `router.credentials.ts:24-46`). A route added to the latter routers without an explicit guard would be public.

### Auth / tokens

| Method | Path | Handler |
|---|---|---|
| POST | `/api/auth/verifyToken` | `AuthController.verifyToken` |
| GET | `/api/tokens/verifyAuth` | `TokenController.verifyToken` (auth is applied twice; `api.ts:42` and `router.tokens.ts:24`) |

### Agent tasks (`services/ai/modules/agent/api/router.agent.ts:20-52`)

| Method | Path | Behavior |
|---|---|---|
| POST | `/api/agent/tasks` | Validates `{prompt}` (`schema.agent.ts:15-17`), inserts task with status `planning`. Does **not** start execution. |
| POST | `/api/agent/tasks/:id/run` | Verifies ownership, fire-and-forgets `AgentService.runTask(taskId,userId,prompt)` (`controller.agent.ts:43-57`). Returns immediately. |
| GET | `/api/agent/tasks` | Paginated list for authenticated user (`page`, `limit` coercion in `schema.agent.ts:19-22`). |
| GET | `/api/agent/tasks/:id` | Task detail for authenticated user. |
| DELETE | `/api/agent/tasks/:id` | Sets status `cancelled` if the task exists; does not remove a BullMQ job or stop an already-running graph (which may overwrite the status on completion). |

No `mode`, `condition`, or `interval` fields are accepted by task creation. The `research` graph is registered but never invoked by these endpoints.

### Credentials (`services/credentials/api/router.credentials.ts:24-46`)

| Method | Path | Behavior |
|---|---|---|
| POST | `/api/credentials` | Encrypt and store `{platform, label, value}`; returns metadata only. |
| GET | `/api/credentials` | Lists metadata for authenticated user, newest first; never returns values. |
| PUT | `/api/credentials/:id` | Re-encrypts with a fresh IV; `{value}` required. |
| DELETE | `/api/credentials/:id` | Soft revoke (`revokedAt`); audit entry written. |

No endpoint retrieves plaintext values or audit history. All queries are scoped by `userId` in the service layer (`credentials/domain/service.credentials.ts:54-141`).

## Auth mechanics

- `POST /api/auth/signin` looks up user with `.select("+password")`, compares with bcrypt, and signs a JWT `{id, role}` valid 24 h (`services/auth/shared/utils/jwt.utils.ts:29-44`, `service.auth.ts:30-42`).
- `authMiddleware('user')` requires the Bearer token, loads the user and role from MongoDB, sets `req.user`, and compares role hierarchy (`services/auth/api/middleware.auth.ts:46-85`). Role hierarchy: `owner:2`, `admin:2`, `user:1` (`constants.auth.ts:15-19`) — owner and admin are equal, and every endpoint requires only `user`.
- Status codes: missing/invalid-shaped token or insufficient role → 403 (`ResponseHandler.forbidden`); sign-in validation failure → 400; wrong password or unknown email → 401; **malformed or expired JWT → 500** because `jwt.verify()` throws and the global error handler maps every throw to 500 (`jwt.utils.ts:41-44`, `middleware.auth.ts:54-58`, `error.middleware.ts:20-23`). The middleware's `!decodedToken` check never fires for such tokens.
- The JWT payload signs `{id, role}` valid 24 h, but the `AuthJwtPayload` type declares `id` and `tenantId` — `tenantId` is never issued and `role` is not declared (`jwt.utils.ts:20-37`). The middleware ignores the role claim and re-loads the user's role from MongoDB (`middleware.auth.ts:62-73`).
- Password hashing is a Mongoose pre-save hook with bcrypt cost 12 (`auth/modules/users/domain/model.users.ts:38-41`).

## Conventions

- Async handlers/middleware are wrapped with `RequestHandler.wrap()` (`shared/handlers/request.handler.ts:19-26`).
- Responses use `ResponseHandler` (`shared/handlers/response.handler.ts:22-46`): `{success, message, timestamp, data?}` or `{success, message, timestamp, error: {code, details}}`. Do not call `res.json()` directly.
- Global error middleware logs and returns 500 for **all** thrown errors, including expected 404/409 cases (`shared/middlewares/error.middleware.ts:20-23`).

## Unmounted routes

`services/queue/modules/{queues,jobs}/api/router.*.ts` export empty routers; their controllers are constructor-only. No HTTP API exists for queue/job CRUD (`router.queues.ts:17-20`, `router.jobs.ts:17-20`).
