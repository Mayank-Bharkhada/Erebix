// SESSION MANAGER SERVICE (Phase 5)
// Isolated browser contexts with org/user/run ownership and TTL cleanup.

import { BaseBrowserContext } from "@/services/browser/modules/engines/contract/base.engine";
import { BrowserSession } from "@/services/browser/shared/types/types.browser";

/*----------------------------------
- ERRORS
----------------------------------*/

class SessionOwnershipError extends Error {
  constructor() {
    super("SessionOwnershipError: session does not belong to this user/org");
    this.name = "SessionOwnershipError";
  }
}

class SessionNotFoundError extends Error {
  constructor(id: string) {
    super(`SessionNotFoundError: session '${id}' not found`);
    this.name = "SessionNotFoundError";
  }
}

/*----------------------------------
- TYPES
----------------------------------*/

type ManagedSession = {
  session: BrowserSession;
  context: BaseBrowserContext;
  expiresAt: number;
  lastUsedAt: number;
};

export type RegisterOptions = {
  runId?: string;
  ttlMs?: number;
};

const DEFAULT_TTL_MS = 15 * 60 * 1000;

/*----------------------------------
- SERVICE
----------------------------------*/

class SessionManager {
  private sessions: Map<string, ManagedSession> = new Map();

  register(
    context: BaseBrowserContext,
    orgId: string,
    userId: string,
    domain: string,
    options: RegisterOptions = {},
  ): BrowserSession {
    const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    const now = Date.now();
    const session: BrowserSession = {
      id: `${orgId}-${userId}-${domain}-${now}-${Math.random().toString(36).slice(2)}`,
      orgId,
      userId,
      domain,
      contextId: "",
      createdAt: new Date(now),
      runId: options.runId,
    };
    const expiresAt = now + ttlMs;
    session.expiresAt = expiresAt;
    session.contextId = session.id;
    this.sessions.set(session.id, {
      session, context, expiresAt, lastUsedAt: now,
    });
    return session;
  }

  /** Validates org+user ownership, refreshes TTL, and returns the context. */
  get(sessionId: string, orgId: string, userId: string): ManagedSession {
    const managed = this.sessions.get(sessionId);
    if (!managed) throw new SessionNotFoundError(sessionId);
    if (managed.session.userId !== userId || managed.session.orgId !== orgId) {
      throw new SessionOwnershipError();
    }
    if (managed.expiresAt <= Date.now()) {
      this.sessions.delete(sessionId);
      void managed.context.close().catch(() => undefined);
      throw new SessionNotFoundError(sessionId);
    }
    managed.lastUsedAt = Date.now();
    managed.expiresAt = managed.lastUsedAt + DEFAULT_TTL_MS;
    return managed;
  }

  getSession(sessionId: string, orgId: string, userId: string): BrowserSession {
    return this.get(sessionId, orgId, userId).session;
  }

  getContext(sessionId: string, orgId: string, userId: string): BaseBrowserContext {
    return this.get(sessionId, orgId, userId).context;
  }

  listByRun(runId: string, orgId: string, userId: string): BrowserSession[] {
    return Array.from(this.sessions.values())
      .filter((m) => m.session.runId === runId && m.session.orgId === orgId && m.session.userId === userId)
      .map((m) => m.session);
  }

  unregister(sessionId: string, orgId: string, userId: string): void {
    this.get(sessionId, orgId, userId);
    this.sessions.delete(sessionId);
  }

  /** Closes expired contexts and removes them from the registry. */
  async sweepExpired(): Promise<number> {
    const now = Date.now();
    const expired = Array.from(this.sessions.entries()).filter(([, m]) => m.expiresAt <= now);
    await Promise.all(expired.map(async ([id, m]) => {
      this.sessions.delete(id);
      try { await m.context.close(); } catch { /* already closed */ }
    }));
    return expired.length;
  }

  /** Close every session — used at shutdown. */
  async clear(): Promise<void> {
    const sessions = Array.from(this.sessions.values());
    this.sessions.clear();
    await Promise.all(sessions.map(async (m) => {
      try { await m.context.close(); } catch { /* already closed */ }
    }));
  }

  getDomainCount(domain: string): number {
    let count = 0;
    for (const managed of this.sessions.values()) {
      if (managed.session.domain === domain) count++;
    }
    return count;
  }

  get count(): number {
    return this.sessions.size;
  }
}

export default new SessionManager();
export { SessionOwnershipError, SessionNotFoundError };
