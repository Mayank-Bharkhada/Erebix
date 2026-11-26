// UNIT TESTS — P1-03 JWT payload contract

import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import envConfigs from "@/configs/env.config";
import {
  AuthJwtPayload,
  generateToken,
  verifyToken,
} from "@/services/auth/shared/utils/jwt.utils";

describe("generateToken / verifyToken", () => {
  const input = {
    id: "507f1f77bcf86cd799439011",
    orgId: "507f1f77bcf86cd799439012",
    orgSlug: "default",
  };

  it("signs and verifies the active-org payload", () => {
    const token = generateToken(input);
    const decoded = verifyToken(token);

    expect(decoded.id).toBe(input.id);
    expect(decoded.orgId).toBe(input.orgId);
    expect(decoded.orgSlug).toBe(input.orgSlug);
    expect(decoded.exp).toBeGreaterThan(decoded.iat!);
  });

  it("does not put legacy role/tenantId claims in the token", () => {
    const decoded = verifyToken(generateToken(input)) as AuthJwtPayload & {
      role?: unknown;
      tenantId?: unknown;
    };
    expect(decoded.role).toBeUndefined();
    expect(decoded.tenantId).toBeUndefined();
  });

  it("rejects a token signed with a different secret", () => {
    const forged = jwt.sign(input, `${envConfigs.auth.jwtSecretKey}-forged`);
    expect(() => verifyToken(forged)).toThrow();
  });

  it("rejects a malformed token", () => {
    expect(() => verifyToken("not-a-jwt")).toThrow();
  });
});
