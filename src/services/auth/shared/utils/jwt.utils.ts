// JWT UTILS FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// JSONWEBTOKEN
import jwt, { JwtPayload } from "jsonwebtoken";

// CONFIG
import envConfigs from "@/configs/env.config";

// TYPES
import { IUserData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- TYPES
----------------------------------*/

export interface AuthJwtPayload extends JwtPayload {
  id: string;
  tenantId: string;
}

/*----------------------------------
- UTILS
----------------------------------*/

export const generateToken = (user: IUserData): string => {
  return jwt.sign(
    {
      id: (user._id as { toString(): string }).toString(),
      role: (user.role as { _id?: unknown })?._id ?? user.role,
    },
    envConfigs.auth.jwtSecretKey,
    { expiresIn: "24h" }
  );
};

// Verify token and cast to strongly-typed payload
export const verifyToken = (token: string): AuthJwtPayload => {
  const decoded = jwt.verify(token, envConfigs.auth.jwtSecretKey);
  return decoded as AuthJwtPayload;
};
