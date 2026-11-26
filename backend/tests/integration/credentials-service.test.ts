// INTEGRATION TESTS — CredentialsService
// Requires: MongoDB running locally
// Feature: ai-web-agent-platform

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import CredentialsService from "@/services/credentials/domain/service.credentials";
import { connections } from "@/shared/constants/db.constant";
import { credentialSchema } from "@/services/credentials/modules/vault/domain/model.credential";
import { auditLogSchema } from "@/services/credentials/modules/vault/domain/model.auditlog";

const TEST_USER = "test-user-creds-vitest";
const TEST_ORG = "507f1f77bcf86cd799439012";

describe("CredentialsService — integration", { timeout: 30000 }, () => {
  let service: CredentialsService;

  beforeAll(async () => {
    const conn = mongoose.createConnection(process.env.AUTH_DATABASE_URL!);
    await conn.asPromise();
    connections["auth"] = conn;
    conn.model("Credential", credentialSchema);
    conn.model("CredentialAuditLog", auditLogSchema);
    service = new CredentialsService();
  });

  afterAll(async () => {
    const CredentialModel = connections["auth"].model("Credential");
    await CredentialModel.deleteMany({ userId: TEST_USER });
    await connections["auth"].close();
  });

  it("create() encrypts and stores — plaintext never returned in metadata", async () => {
    const meta = await service.create(TEST_ORG, TEST_USER, {
      platform: "github",
      label: "test-token",
      value: "super-secret-github-token",
    });
    expect(meta).toHaveProperty("id");
    expect(meta.platform).toBe("github");
    expect(meta.label).toBe("test-token");
    // Property 9: response must never contain the plaintext value
    expect(JSON.stringify(meta)).not.toContain("super-secret-github-token");
  });

  it("list() returns metadata only — no value or encryptedValue field", async () => {
    const credentials = await service.list(TEST_ORG, TEST_USER);
    expect(Array.isArray(credentials)).toBe(true);
    for (const c of credentials) {
      expect(c).not.toHaveProperty("value");
      expect(c).not.toHaveProperty("encryptedValue");
      expect(c).toHaveProperty("id");
      expect(c).toHaveProperty("platform");
      expect(c).toHaveProperty("label");
    }
  });

  it("getCredential() decrypts and returns exact plaintext", async () => {
    const meta = await service.create(TEST_ORG, TEST_USER, {
      platform: "twitter",
      label: "api-key",
      value: "my-plaintext-value",
    });
    const plaintext = await service.getCredential(meta.id, TEST_ORG, TEST_USER);
    expect(plaintext).toBe("my-plaintext-value");
  });

  it("getCredential() throws for a different userId — cross-user isolation", async () => {
    const meta = await service.create(TEST_ORG, TEST_USER, {
      platform: "slack",
      label: "token",
      value: "some-token",
    });
    await expect(
      service.getCredential(meta.id, TEST_ORG, "different-user-id"),
    ).rejects.toThrow(/not found/i);
  });

  it("update() re-encrypts — round-trip returns new value", async () => {
    const meta = await service.create(TEST_ORG, TEST_USER, {
      platform: "npm",
      label: "token",
      value: "old-value",
    });
    await service.update(meta.id, TEST_ORG, TEST_USER, "new-value");
    const plaintext = await service.getCredential(meta.id, TEST_ORG, TEST_USER);
    expect(plaintext).toBe("new-value");
  });

  // Property 8: revoked credentials always throw
  it("getCredential() throws after revoke()", async () => {
    const meta = await service.create(TEST_ORG, TEST_USER, {
      platform: "heroku",
      label: "api-key",
      value: "revoke-me",
    });
    await service.revoke(meta.id, TEST_ORG, TEST_USER);
    await expect(
      service.getCredential(meta.id, TEST_ORG, TEST_USER),
    ).rejects.toThrow(/revoked/i);
  });
});
