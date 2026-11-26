// CREDENTIAL MODEL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { ICredentialData } from "@/services/credentials/shared/types/types.credentials";

/*----------------------------------
- SCHEMA
----------------------------------*/

export const credentialSchema = new Schema<ICredentialData>(
  {
    orgId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    platform: { type: String, required: true },
    label: { type: String, required: true },
    username: { type: String, default: undefined },
    encryptedValue: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

/*----------------------------------
- MODEL
----------------------------------*/

const getCredentialModel = () =>
  connections["auth"].model<ICredentialData>("Credential", credentialSchema);

export default getCredentialModel;
