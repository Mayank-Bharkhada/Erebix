// ORGANIZATIONS MODEL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IOrganizationData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- SCHEMA
----------------------------------*/

export const organizationSchema = new Schema<IOrganizationData>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    settings: { type: Schema.Types.Mixed, default: {} },
    quota: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  { timestamps: true },
);

/*----------------------------------
- MODEL
----------------------------------*/

// Lazy getter — connection is available after db.connect()
const getOrganizationModel = () =>
  connections["auth"].model<IOrganizationData>("Organization", organizationSchema);

export default getOrganizationModel;
