// UNIT TESTS — P1-04 tenant context middleware

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";
import MembershipService from "@/services/auth/modules/memberships/domain/service.memberships";
import {
  tenantMiddleware,
} from "@/services/auth/api/middleware.auth";
import type { TenantRequest } from "@/services/auth/shared/types/types.auth";

const tenant = {
  orgId: "507f1f77bcf86cd799439012",
  orgSlug: "default",
  userId: "507f1f77bcf86cd799439011",
  role: "admin" as const,
  permissions: ["org:read", "run:create"] as const,
  membershipId: "507f1f77bcf86cd799439014",
  quota: {},
};

const makeReq = (overrides: Partial<TenantRequest> = {}): TenantRequest =>
  ({
    user: { _id: tenant.userId },
    authClaims: { id: tenant.userId, orgId: tenant.orgId, orgSlug: tenant.orgSlug },
    ...overrides,
  }) as TenantRequest;

const run = async (req: TenantRequest, permissions: string[] = []) => {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  const next = vi.fn() as NextFunction;
  const handler = tenantMiddleware(permissions as never);
  // RequestHandler.wrap returns an Express Handler; invoke it directly
  await (handler as (req: Request, res: Response, next: NextFunction) => unknown)(req, res, next);
  return { res, next };
};

describe("tenantMiddleware", () => {
  beforeEach(() => {
    vi.spyOn(MembershipService.prototype, "resolveActiveTenant").mockResolvedValue({
      ...tenant,
      permissions: [...tenant.permissions],
    } as never);
  });

  it("sets req.tenant when membership and org are valid", async () => {
    const req = makeReq();
    const { next } = await run(req);
    expect(next).toHaveBeenCalled();
    expect(req.tenant).toEqual(expect.objectContaining({ orgId: tenant.orgId, role: "admin" }));
  });

  it("rejects when no active membership resolves", async () => {
    vi.spyOn(MembershipService.prototype, "resolveActiveTenant").mockResolvedValue(null);
    const { res, next } = await run(makeReq());
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("rejects when a required permission is missing", async () => {
    const { res, next } = await run(makeReq(), ["automation:publish"]);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ details: { missing: ["automation:publish"] } }) }),
    );
  });

  it("rejects when the token's orgSlug no longer matches the DB org", async () => {
    const { res, next } = await run(makeReq({
      authClaims: { id: tenant.userId, orgId: tenant.orgId, orgSlug: "stale-org" },
    }));
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
});
