// UNIT TESTS — Phase 4 authenticated automation

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import AuthFlowService, {
  AccessChallengeError, LoginVerificationError, validateLoginConfig,
} from "@/services/automation/domain/service.auth";
import CredentialsService from "@/services/credentials/domain/service.credentials";
import { isInterventionRequired } from "@/services/automation/domain/service.runner";
import type { LoginConfig } from "@/services/automation/shared/types/types.automation";

const config: LoginConfig = {
  website: "example.com",
  loginUrl: "https://example.com/login",
  usernameSelector: "#user",
  passwordSelector: "#pass",
  submitSelector: "#submit",
  postLoginSelector: "#dashboard",
  credentialRef: "cred-1",
};

const makeContext = (overrides: Record<string, unknown> = {}) => ({
  navigate: vi.fn().mockResolvedValue(undefined),
  fill: vi.fn().mockResolvedValue(undefined),
  click: vi.fn().mockResolvedValue(undefined),
  evaluate: vi.fn().mockImplementation(async (fn: (arg?: unknown) => unknown, arg?: unknown) => {
    if (typeof arg === "string") return arg === "#dashboard";
    return "Welcome";
  }),
  ...overrides,
});

describe("login configuration", () => {
  it("rejects a login URL on a different domain and requires selectors", () => {
    expect(() => validateLoginConfig({ ...config, loginUrl: "https://evil.test/login" })).toThrow(/domain/);
    expect(() => validateLoginConfig({ ...config, usernameSelector: undefined })).toThrow(/selectors/);
    expect(() => validateLoginConfig({ ...config, credentialRef: undefined })).toThrow(/credentialRef/);
  });

  it("accepts a subdomain of the configured website", () => {
    expect(() => validateLoginConfig({ ...config, loginUrl: "https://accounts.example.com/login" })).not.toThrow();
  });
});

describe("AuthFlowService.login", () => {
  beforeEach(() => {
    vi.spyOn(CredentialsService.prototype, "getCredentialForLogin").mockResolvedValue({
      username: "alice@example.com", value: "super-secret",
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it("injects credentials into the scoped context and verifies without returning secrets", async () => {
    const context = makeContext();
    const result = await new AuthFlowService().login(context, config, "org-1", "user-1", "run-1");
    expect(result).toEqual({ verified: true });
    expect(context.navigate).toHaveBeenCalledWith(config.loginUrl);
    expect(context.fill).toHaveBeenCalledWith("#user", "alice@example.com");
    expect(context.fill).toHaveBeenCalledWith("#pass", "super-secret");
    expect(context.click).toHaveBeenCalledWith("#submit");
    expect(JSON.stringify(result)).not.toContain("super-secret");
  });

  it("treats an access challenge as intervention-required, never as success", async () => {
    const context = makeContext({
      evaluate: vi.fn().mockResolvedValue("Please solve the captcha to continue"),
    });
    await expect(new AuthFlowService().login(context, config, "org-1", "user-1", "run-1"))
      .rejects.toBeInstanceOf(AccessChallengeError);
    expect(isInterventionRequired("ACCESS_CHALLENGE: captcha")).toBe(true);
  });

  it("fails login verification when the post-login selector is absent", async () => {
    const context = makeContext({
      evaluate: vi.fn().mockImplementation(async (_fn: unknown, arg?: unknown) => (arg ? false : "Welcome")),
    });
    await expect(new AuthFlowService().login(context, config, "org-1", "user-1", "run-1"))
      .rejects.toBeInstanceOf(LoginVerificationError);
    expect(isInterventionRequired("LOGIN_VERIFICATION_FAILED: post-login selector not found")).toBe(true);
  });

  it("redacts credential material from injection errors", async () => {
    const context = makeContext({
      fill: vi.fn().mockRejectedValue(new Error("cannot fill super-secret")),
    });
    const error = await new AuthFlowService().login(context, config, "org-1", "user-1", "run-1")
      .catch((e) => e);
    expect(error.message).not.toContain("super-secret");
    expect(error.message).toContain("[redacted]");
  });
});
