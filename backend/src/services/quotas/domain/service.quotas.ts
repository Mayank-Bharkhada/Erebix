// QUOTA SERVICE FILE (P1-09)

/*----------------------------------
- IMPORTS
----------------------------------*/

// REDIS
import { redisCloud } from "@/configs/redis.config";

// TYPES
import {
  AdmissionResult,
  QuotaConfig,
  QuotaLease,
  QuotaUsage,
} from "@/services/quotas/shared/types/types.quotas";

/*----------------------------------
- CONSTANTS
----------------------------------*/

const KEY_PREFIX = "quota";
const LEASE_TTL_SECONDS = 15 * 60;
const HEARTBEAT_TTL_SECONDS = 5 * 60;
const DEFAULT_MAX_CONCURRENT = 5;
const DEFAULT_DAILY_LIMIT = 1000;

const keys = (orgId: string) => {
  const base = `${KEY_PREFIX}:${orgId}`;
  return {
    leases: `${base}:leases`,           // ZSET: member = runId, score = expiry ms
    lease: (runId: string) => `${base}:lease:${runId}`, // HASH lease details
    daily: `${base}:daily:${new Date().toISOString().slice(0, 10)}`,
  };
};

/*----------------------------------
- LUA SCRIPTS
----------------------------------*/

// Atomic: cleanup expired leases → count active → (idempotent) create lease →
// increment daily usage once per unique runId. No SCAN.
const ADMIT_LUA = `
local zset = KEYS[1]
local leasePrefix = KEYS[2]
local dailyKey = KEYS[3]
local runId = ARGV[1]
local maxConcurrent = tonumber(ARGV[2])
local dailyLimit = tonumber(ARGV[3])
local now = tonumber(ARGV[4])
local expiresAt = tonumber(ARGV[5])
local heartbeatAt = tonumber(ARGV[6])

-- Idempotency: an existing lease for this runId is returned unchanged.
local existing = redis.call('HGETALL', leasePrefix .. runId)
if #existing > 0 then
  local decoded = {}
  for i = 1, #existing, 2 do decoded[existing[i]] = existing[i+1] end
  return { 'DUPLICATE_RUN', decoded['runId'] or '', decoded['orgId'] or '',
           decoded['expiresAt'] or '0', decoded['heartbeatAt'] or '0' }
end

-- Expiry cleanup from the sorted set (also delete the lease hash).
local expired = redis.call('ZRANGEBYSCORE', zset, '-inf', now)
for i = 1, #expired do
  redis.call('DEL', leasePrefix .. expired[i])
  redis.call('ZREM', zset, expired[i])
end

local active = redis.call('ZCARD', zset)
if active >= maxConcurrent then
  return { 'QUOTA_EXCEEDED' }
end

local used = tonumber(redis.call('GET', dailyKey) or '0')
if used >= dailyLimit then
  return { 'QUOTA_EXCEEDED' }
end

redis.call('ZADD', zset, expiresAt, runId)
redis.call('HSET', leasePrefix .. runId,
  'runId', runId, 'orgId', ARGV[7], 'expiresAt', expiresAt, 'heartbeatAt', heartbeatAt)
redis.call('EXPIRE', leasePrefix .. runId, ARGV[8])
redis.call('INCR', dailyKey)
return { 'ADMITTED', runId, ARGV[7], expiresAt, heartbeatAt }
`;

const HEARTBEAT_LUA = `
local zset = KEYS[1]
local leaseKey = KEYS[2]
local runId = ARGV[1]
local expiresAt = tonumber(ARGV[2])
local heartbeatAt = tonumber(ARGV[3])
if redis.call('EXISTS', leaseKey) == 0 then return 0 end
redis.call('ZADD', zset, expiresAt, runId)
redis.call('HSET', leaseKey, 'expiresAt', expiresAt, 'heartbeatAt', heartbeatAt)
redis.call('EXPIRE', leaseKey, ARGV[4])
return 1
`;

const RELEASE_LUA = `
local zset = KEYS[1]
local leaseKey = KEYS[2]
local runId = ARGV[1]
local stored = redis.call('HGET', leaseKey, 'runId')
if stored ~= runId then return 0 end
redis.call('DEL', leaseKey)
redis.call('ZREM', zset, runId)
return 1
`;

// Janitor: delete expired sorted-set entries + their lease hashes.
const JANITOR_LUA = `
local zset = KEYS[1]
local leasePrefix = KEYS[2]
local now = tonumber(ARGV[1])
local expired = redis.call('ZRANGEBYSCORE', zset, '-inf', now)
for i = 1, #expired do
  redis.call('DEL', leasePrefix .. expired[i])
  redis.call('ZREM', zset, expired[i])
end
return #expired
`;

/*----------------------------------
- HELPERS
----------------------------------*/

const parseLease = (values: string[]): QuotaLease | null => {
  if (values.length < 5) return null;
  return {
    runId: values[1],
    orgId: values[2],
    expiresAt: Number(values[3]),
    heartbeatAt: Number(values[4]),
  };
};

/*----------------------------------
- SERVICE
----------------------------------*/

export default class QuotaService {
  /**
   * Fail-closed admission: any Redis error blocks new runs with
   * QUOTA_UNAVAILABLE. Duplicate runIds are idempotent and never increment
   * daily usage twice.
   */
  async admit(
    orgId: string,
    runId: string,
    config: Partial<QuotaConfig> = {},
  ): Promise<AdmissionResult> {
    const k = keys(orgId);
    const now = Date.now();
    try {
      const result = (await redisCloud.eval(
        ADMIT_LUA, 3,
        k.leases, k.lease(""), k.daily,
        runId,
        String(config.maxConcurrentRuns ?? DEFAULT_MAX_CONCURRENT),
        String(config.dailyRunLimit ?? DEFAULT_DAILY_LIMIT),
        String(now),
        String(now + LEASE_TTL_SECONDS * 1000),
        String(now),
        orgId,
        String(LEASE_TTL_SECONDS),
      )) as string[];

      const status = result[0];
      if (status === "QUOTA_EXCEEDED") return { admitted: false, reason: "QUOTA_EXCEEDED" };
      if (status === "DUPLICATE_RUN") {
        const lease = parseLease(result);
        return { admitted: true, reason: "DUPLICATE_RUN", lease: lease ?? undefined };
      }
      return { admitted: true, lease: parseLease(result) ?? undefined };
    } catch {
      return { admitted: false, reason: "QUOTA_UNAVAILABLE" };
    }
  }

  async heartbeat(orgId: string, runId: string): Promise<boolean> {
    const k = keys(orgId);
    const now = Date.now();
    try {
      const result = await redisCloud.eval(
        HEARTBEAT_LUA, 2,
        k.leases, k.lease(runId),
        runId,
        String(now + LEASE_TTL_SECONDS * 1000),
        String(now),
        String(HEARTBEAT_TTL_SECONDS),
      );
      return result === 1;
    } catch {
      return false;
    }
  }

  async release(orgId: string, runId: string): Promise<boolean> {
    const k = keys(orgId);
    try {
      const result = await redisCloud.eval(RELEASE_LUA, 2, k.leases, k.lease(runId), runId);
      return result === 1;
    } catch {
      return false;
    }
  }

  /** Remove expired leases. Expiry does NOT prove execution stopped — callers
   * must reconcile against authoritative Run/worker state before treating a
   * run as interrupted. */
  async janitor(orgId: string): Promise<number> {
    const k = keys(orgId);
    try {
      return (await redisCloud.eval(JANITOR_LUA, 2, k.leases, k.lease(""), String(Date.now()))) as number;
    } catch {
      return 0;
    }
  }

  async getLease(orgId: string, runId: string): Promise<QuotaLease | null> {
    try {
      const values = await redisCloud.hgetall(keys(orgId).lease(runId));
      if (!values.runId) return null;
      return {
        runId: values.runId,
        orgId: values.orgId,
        expiresAt: Number(values.expiresAt),
        heartbeatAt: Number(values.heartbeatAt),
      };
    } catch {
      return null;
    }
  }

  async dailyUsage(orgId: string): Promise<number> {
    try {
      return Number((await redisCloud.get(keys(orgId).daily)) ?? 0);
    } catch {
      return 0;
    }
  }

  /** Read-only usage snapshot for dashboards. Never used for admission. */
  async usage(orgId: string, config: Partial<QuotaConfig> = {}): Promise<QuotaUsage> {
    const k = keys(orgId);
    const resolved: QuotaConfig = {
      maxConcurrentRuns: config.maxConcurrentRuns ?? DEFAULT_MAX_CONCURRENT,
      dailyRunLimit: config.dailyRunLimit ?? DEFAULT_DAILY_LIMIT,
    };
    try {
      const [activeRuns, daily] = await Promise.all([
        redisCloud.zcard(k.leases),
        redisCloud.get(k.daily),
      ]);
      return {
        available: true,
        config: resolved,
        activeRuns,
        dailyRuns: Number(daily ?? 0),
      };
    } catch {
      return {
        available: false,
        config: resolved,
        activeRuns: 0,
        dailyRuns: 0,
      };
    }
  }
}
