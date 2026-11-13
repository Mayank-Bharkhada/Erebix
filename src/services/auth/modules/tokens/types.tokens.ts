// TOKENS TYPES FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { HydratedDocument, Types } from "mongoose";

/*----------------------------------
- TYPES
----------------------------------*/

export type IProvider = { _id: Types.ObjectId; [key: string]: unknown };

export interface ITokenData {
  name: string;
  providerDBId: Types.ObjectId | IProvider;
  value: string;
}

export type IToken = HydratedDocument<ITokenData>;
