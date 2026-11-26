// UNIT TESTS — P1-09 quota reservations (mocked Redis eval)

import { describe, it, expect, vi, beforeEach } from "vitest";
import { redisCloud } from "@/configs/redis.config";
import QuotaService from "@/services/quotas/domain/service.quotas";

const ORG = "507f1f77bcf86cd799439012";
const RUN = "run-1";

describe("QuotaService (P1-09)", () => {
  let evalSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    evalSpy = vi.spyOn(redisCloud, "eval");
  });

  it("admits a run when capacity is available", async () => {
    evalSpy.mockResolvedValue(["ADMITTED", RUN, ORG, "1000", "500"]);
    const result = await new QuotaService().admit(ORG, RUN);
    expect(result).toEqual({ admitted: true, lease: {
      runId: RUN, orgId: ORG, expiresAt: 1000, heartbeatAt: 500,
    } });
  });

  it("returns QUOTA_EXCEEDED when the Lua script rejects", async () => {
    evalSpy.mockResolvedValue(["QUOTA_EXCEEDED"]);
    expect(await new QuotaService().admit(ORG, RUN)).toEqual({
      admitted: false, reason: "QUOTA_EXCEEDED",
    });
  });

  it("is idempotent for duplicate runIds", async () => {
    evalSpy.mockResolvedValue(["DUPLICATE_RUN", RUN, ORG, "1000", "500"]);
    const result = await new QuotaService().admit(ORG, RUN);
    expect(result).toMatchObject({ admitted: true, reason: "DUPLICATE_RUN" });
  });

  it("fails closed with QUOTA_UNAVAILABLE on Redis errors", async () => {
    evalSpy.mockRejectedValue(new Error("redis down"));
    expect(await new QuotaService().admit(ORG, RUN)).toEqual({
      admitted: false, reason: "QUOTA_UNAVAILABLE",
    });
  });

  it("uses a Lua script for admission (no SCAN counting)", async () => {
    evalSpy.mockResolvedValue(["ADMITTED", RUN, ORG, "1", "1"]);
    await new QuotaService().admit(ORG, RUN);
    const script = String(evalSpy.mock.calls[0][0]);
    expect(script).toContain("ZCARD");
    expect(script).toContain("ZRANGEBYSCORE");
    expect(script).not.toContain("SCAN");
  });

  it("heartbeat and release propagate results; errors are non-fatal", async () => {
    const service = new QuotaService();
    evalSpy.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    expect(await service.heartbeat(ORG, RUN)).toBe(true);
    expect(await service.release(ORG, RUN)).toBe(false);

    evalSpy.mockRejectedValue(new Error("redis down"));
    expect(await service.heartbeat(ORG, RUN)).toBe(false);
    expect(await service.release(ORG, RUN)).toBe(false);
  });
});
