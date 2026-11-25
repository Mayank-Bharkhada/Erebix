// MEMBERSHIPS MODEL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IMembershipData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- SCHEMA
----------------------------------*/

export const membershipSchema = new Schema<IMembershipData>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["owner", "admin", "member", "viewer"],
      required: true,
    },
    permissions: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  { timestamps: true },
);

// One membership per user per organization; supports users in multiple orgs.
membershipSchema.index({ orgId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1, status: 1 });

/*----------------------------------
- MODEL
----------------------------------*/

// Lazy getter — connection is available after db.connect()
const getMembershipModel = () =>
  connections["auth"].model<IMembershipData>("Membership", membershipSchema);

export default getMembershipModel;
