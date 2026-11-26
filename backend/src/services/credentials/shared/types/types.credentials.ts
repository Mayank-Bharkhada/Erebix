// CREDENTIALS TYPES FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { HydratedDocument, Types } from "mongoose";

/*----------------------------------
- TYPES
----------------------------------*/

// Plain data shape — stored credential (encrypted)
export type ICredentialData = {
  _id?: Types.ObjectId;
  orgId: string;
  userId: string;
  platform: string;
  label: string;
  username?: string;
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
  username?: string;
};

// Metadata returned by list/get — never contains the value
export type CredentialMetadata = {
  id: string;
  platform: string;
  label: string;
  username?: string;
  createdAt: Date;
  updatedAt: Date;
};

// Audit log entry — never stores credential value
export type ICredentialAuditEntryData = {
  _id?: Types.ObjectId;
  orgId: string;
  credentialId: string;
  userId: string;
  taskId: string;
  accessedAt: Date;
  action: "read" | "created" | "updated" | "revoked";
};

export type ICredentialAuditEntry = HydratedDocument<ICredentialAuditEntryData>;
