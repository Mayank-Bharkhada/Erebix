// CREDENTIAL AUDIT LOG MODEL

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { ICredentialAuditEntryData } from "@/services/credentials/shared/types/types.credentials";

/*----------------------------------
- SCHEMA
----------------------------------*/

export const auditLogSchema = new Schema<ICredentialAuditEntryData>(
  {
    orgId: { type: String, required: true, index: true },
    credentialId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    taskId: { type: String, default: "" },
    accessedAt: { type: Date, default: Date.now },
    action: {
      type: String,
      required: true,
      enum: ["read", "created", "updated", "revoked"],
    },
  },
  { timestamps: true },
);

/*----------------------------------
- MODEL
----------------------------------*/

const getAuditLogModel = () =>
  connections["auth"].model<ICredentialAuditEntryData>(
    "CredentialAuditLog",
    auditLogSchema,
  );

export default getAuditLogModel;
