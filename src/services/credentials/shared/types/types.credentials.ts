// CREDENTIALS TYPES FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { HydratedDocument, Types } from "mongoose";

// ZOD
import { z } from "zod";

/*----------------------------------
- TYPES
----------------------------------*/

// Plain data shape — stored credential (encrypted)
export type ICredentialData = {
  _id?: Types.ObjectId;
  userId: string;
  platform: string;
  label: string;
  encryptedValue: string;
  iv: string;
  authTag: string;
  createdAt: Date;
  updatedAt: Date;
  revokedAt?: Date | null;
};

// Hydrated document type for mongoose operations
export type ICredential = HydratedDocument<ICredentialData>;

// Input for creating a credential — plaintext value accepted only on write
export type CredentialInput = {
  platform: string;
  label: string;
  value: string;
};

// Metadata returned by list/get — never contains the value
export type CredentialMetadata = {
  id: string;
  platform: string;
  label: string;
  createdAt: Date;
  updatedAt: Date;
};

// Audit log entry — never stores credential value
export type ICredentialAuditEntryData = {
  _id?: Types.ObjectId;
  credentialId: string;
  userId: string;
  taskId: string;
  accessedAt: Date;
  action: "read" | "created" | "updated" | "revoked";
};

export type ICredentialAuditEntry = HydratedDocument<ICredentialAuditEntryData>;

/*----------------------------------
- ZOD SCHEMAS
----------------------------------*/

export const createCredentialSchema = z.object({
  platform: z.string().min(1, "platform is required"),
  label: z.string().min(1, "label is required"),
  value: z.string().min(1, "value is required"),
});

export const updateCredentialSchema = z.object({
  value: z.string().min(1, "value is required"),
});

export type CreateCredentialInput = z.infer<typeof createCredentialSchema>;
export type UpdateCredentialInput = z.infer<typeof updateCredentialSchema>;
