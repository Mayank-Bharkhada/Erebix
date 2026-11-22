// CREDENTIALS SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Types } from "mongoose";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// MODELS
import getCredentialModel from "@/services/credentials/modules/vault/domain/model.credential";
import getAuditLogModel from "@/services/credentials/modules/vault/domain/model.auditlog";

// VAULT
import VaultModule from "@/services/credentials/modules/vault/domain/service.vault";

// TYPES
import {
  ICredential,
  CredentialInput,
  CredentialMetadata,
  ICredentialAuditEntryData,
} from "@/services/credentials/shared/types/types.credentials";

/*----------------------------------
- SERVICE
----------------------------------*/

export default class CredentialsService {
  // Create a new credential — encrypts the value, never stores plaintext
  async create(userId: string, input: CredentialInput): Promise<CredentialMetadata> {
    const { encryptedValue, iv, authTag } = VaultModule.encrypt(input.value);

    const CredentialModel = getCredentialModel();
    const credential = await CredentialModel.create({
      userId,
      platform: input.platform,
      label: input.label,
      encryptedValue,
      iv,
      authTag,
    });

    await this.writeAudit(credential._id.toString(), userId, "created");

    return this.toMetadata(credential);
  }

  // Get a single credential by ID — decrypts in-memory only, returns plaintext to caller
  // Plaintext never persisted to DB, logs, or AgentState
  async getCredential(
    credentialId: string,
    userId: string,
    taskId?: string,
  ): Promise<string> {
    const CredentialModel = getCredentialModel();
    const credential = await CredentialModel.findOne({
      _id: credentialId,
      userId, // enforced at query level — no application-layer-only check
    });

    if (!credential) {
      throw new Error("CredentialNotFound: credential not found for this user");
    }

    if (credential.revokedAt) {
      throw new Error("CredentialRevokedError: this credential has been revoked");
    }

    await this.writeAudit(credentialId, userId, "read", taskId);

    return VaultModule.decrypt({
      encryptedValue: credential.encryptedValue,
      iv: credential.iv,
      authTag: credential.authTag,
    });
  }

  // Update a credential's value — re-encrypts with a new IV
  async update(
    credentialId: string,
    userId: string,
    newValue: string,
  ): Promise<CredentialMetadata> {
    const CredentialModel = getCredentialModel();
    const credential = await CredentialModel.findOne({
      _id: credentialId,
      userId,
    });

    if (!credential) {
      throw new Error("CredentialNotFound: credential not found for this user");
    }

    if (credential.revokedAt) {
      throw new Error("CredentialRevokedError: this credential has been revoked");
    }

    const { encryptedValue, iv, authTag } = VaultModule.encrypt(newValue);

    credential.encryptedValue = encryptedValue;
    credential.iv = iv;
    credential.authTag = authTag;
    await credential.save();

    await this.writeAudit(credentialId, userId, "updated");

    return this.toMetadata(credential);
  }

  // Revoke a credential — soft delete, audit trail preserved
  async revoke(credentialId: string, userId: string): Promise<void> {
    const CredentialModel = getCredentialModel();
    const credential = await CredentialModel.findOne({
      _id: credentialId,
      userId,
    });

    if (!credential) {
      throw new Error("CredentialNotFound: credential not found for this user");
    }

    credential.revokedAt = new Date();
    await credential.save();

    await this.writeAudit(credentialId, userId, "revoked");
  }

  // List all credentials for a user — metadata only, never includes values
  async list(userId: string): Promise<CredentialMetadata[]> {
    const CredentialModel = getCredentialModel();
    const credentials = await CredentialModel.find({
      userId,
      revokedAt: null,
    }).sort({ createdAt: -1 });

    return credentials.map((c) => this.toMetadata(c));
  }

  // Write an audit entry — never contains the credential value
  private async writeAudit(
    credentialId: string,
    userId: string,
    action: ICredentialAuditEntryData["action"],
    taskId?: string,
  ): Promise<void> {
    try {
      const AuditLogModel = getAuditLogModel();
      await AuditLogModel.create({
        credentialId,
        userId,
        taskId: taskId ?? "",
        action,
        accessedAt: new Date(),
      });
    } catch (error) {
      Logger.error(
        `CredentialsService: failed to write audit entry for credential '${credentialId}': ${error}`,
      );
    }
  }

  // Strip sensitive fields — returns metadata only
  private toMetadata(credential: ICredential): CredentialMetadata {
    return {
      id: credential._id.toString(),
      platform: credential.platform,
      label: credential.label,
      createdAt: credential.createdAt,
      updatedAt: credential.updatedAt,
    };
  }
}
