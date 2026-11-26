// UNIT TESTS — P1-06 org-scoped repositories

import { describe, it, expect, vi, beforeEach } from "vitest";
import { connections } from "@/shared/constants/db.constant";
import TaskService from "@/services/ai/modules/agent/modules/tasks/domain/service.tasks";
import CredentialsService from "@/services/credentials/domain/service.credentials";
import VaultModule from "@/services/credentials/modules/vault/domain/service.vault";

const ORG_A = "507f1f77bcf86cd799439012";
const USER = "507f1f77bcf86cd799439011";

describe("P1-06 task repository scoping", () => {
  let findOne: ReturnType<typeof vi.fn>;
  let find: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    findOne = vi.fn().mockResolvedValue(null);
    find = vi.fn().mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]),
    });
    connections["auth"] = {
      model: () => ({ findOne, find, countDocuments: vi.fn().mockResolvedValue(0), create: vi.fn(), findOneAndUpdate: vi.fn() }),
    } as never;
  });

  it("getById filters by orgId and userId", async () => {
    await TaskService.getById("task-1", ORG_A, USER);
    expect(findOne).toHaveBeenCalledWith({ _id: "task-1", orgId: ORG_A, userId: USER });
  });

  it("getByUser filters by orgId and userId", async () => {
    await TaskService.getByUser(ORG_A, USER, 2, 10);
    expect(find).toHaveBeenCalledWith({ orgId: ORG_A, userId: USER });
  });
});

describe("P1-06 credential repository scoping", () => {
  let findOne: ReturnType<typeof vi.fn>;
  let find: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    findOne = vi.fn().mockResolvedValue(null);
    find = vi.fn().mockReturnValue({ sort: vi.fn().mockResolvedValue([]) });
    vi.spyOn(VaultModule, "encrypt").mockReturnValue({
      encryptedValue: "enc", iv: "iv", authTag: "tag",
    } as never);
    connections["auth"] = {
      model: (name: string) => {
        if (name === "CredentialAuditLog") return { create: vi.fn().mockResolvedValue({}) };
        return { findOne, find, create: vi.fn().mockResolvedValue({
          _id: { toString: () => "cred-1" }, encryptedValue: "enc", iv: "iv", authTag: "tag",
          platform: "p", label: "l", createdAt: new Date(), updatedAt: new Date(),
        }) };
      },
    } as never;
  });

  it("getCredential filters by orgId as well as userId", async () => {
    const service = new CredentialsService();
    await expect(service.getCredential("cred-1", ORG_A, USER)).rejects.toThrow();
    expect(findOne).toHaveBeenCalledWith({ _id: "cred-1", orgId: ORG_A, userId: USER });
  });

  it("list filters by orgId, userId, and non-revoked", async () => {
    await new CredentialsService().list(ORG_A, USER);
    expect(find).toHaveBeenCalledWith({ orgId: ORG_A, userId: USER, revokedAt: null });
  });
});
