// TOKENS MODEL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { ITokenData } from "../contract/types.tokens";

/*----------------------------------
- SCHEMA
----------------------------------*/

export const tokenSchema = new Schema<ITokenData>(
  {
    name: { type: String, required: true },
    providerDBId: { type: Schema.Types.ObjectId, ref: "Provider", required: true },
    value: { type: String, required: true },
  },
  { timestamps: true }
);

/*----------------------------------
- MODEL
----------------------------------*/

const getTokenModel = () => connections["auth"].model<ITokenData>("Token", tokenSchema);
export { getTokenModel };
