// HANDLERS TYPE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Request } from "express";

// TYPES
import { IUserData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- TYPES
----------------------------------*/

export type ResponseType<T = unknown> = {
  success: boolean;
  message: string;
  data?: T;
  error?: {
    code: string;
    details?: unknown;
  };
  timestamp: string;
};

export type AuthenticatedReuest = Request & {
  user: Partial<IUserData>;
};
