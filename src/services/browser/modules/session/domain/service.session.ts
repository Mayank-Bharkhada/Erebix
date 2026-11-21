// SESSION MANAGER SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import { BaseBrowserContext } from "@/services/browser/modules/engines/contract/base.engine";

// BROWSER TYPES
import { BrowserSession } from "@/services/browser/shared/types/types.browser";

/*----------------------------------
- ERROR
----------------------------------*/

class SessionOwnershipError extends Error {
  constructor() {
    super("SessionOwnershipError: session does not belong to this user");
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
};

/*----------------------------------
- SERVICE
----------------------------------*/

// SessionManager — tracks browser sessions with userId ownership validation
class SessionManager {
  private sessions: Map<string, ManagedSession> = new Map();

  // Register a new session
  register(
    context: BaseBrowserContext,
    userId: string,
    domain: string,
  ): BrowserSession {
    const id = `${userId}-${domain}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const session: BrowserSession = {
      id,
      userId,
      domain,
      contextId: id,
      createdAt: new Date(),
    };
    this.sessions.set(id, { session, context });
    return session;
  }

  // Get a session by ID — validates userId ownership
  get(sessionId: string, userId: string): ManagedSession {
    const managed = this.sessions.get(sessionId);
    if (!managed) {
      throw new SessionNotFoundError(sessionId);
    }
    if (managed.session.userId !== userId) {
      throw new SessionOwnershipError();
    }
    return managed;
  }

  // Get session context — validates userId ownership
  getContext(sessionId: string, userId: string): BaseBrowserContext {
    return this.get(sessionId, userId).context;
  }

  // Unregister a session — validates userId ownership
  unregister(sessionId: string, userId: string): void {
    const managed = this.get(sessionId, userId);
    this.sessions.delete(sessionId);
  }

  // Get count of active sessions for a domain
  getDomainCount(domain: string): number {
    let count = 0;
    for (const managed of this.sessions.values()) {
      if (managed.session.domain === domain) count++;
    }
    return count;
  }

  // Get total active session count
  get count(): number {
    return this.sessions.size;
  }
}

export default new SessionManager();
export { SessionOwnershipError, SessionNotFoundError };
