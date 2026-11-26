// JWT UTILS FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// JSONWEBTOKEN
import jwt, { JwtPayload } from "jsonwebtoken";

// CONFIG
import envConfigs from "@/configs/env.config";

/*----------------------------------
- TYPES
----------------------------------*/

// P1-03: identity plus the selected active organization. No role/permission
// claims — the active membership is validated from the database per request
// (P1-04), so stale claims cannot grant access after a role change.
export type AuthJwtPayload = JwtPayload & {
  id: string;
  orgId: string;
  orgSlug: string;
};

export type TokenInput = {
  id: string;
  orgId: string;
  orgSlug: string;
};

/*----------------------------------
- UTILS
----------------------------------*/

export const generateToken = (input: TokenInput): string => {
  return jwt.sign(
    {
      id: input.id.toString(),
      orgId: input.orgId.toString(),
      orgSlug: input.orgSlug,
    },
    envConfigs.auth.jwtSecretKey,
    { expiresIn: "24h" },
  );
};

// Verify token and cast to strongly-typed payload. Throws for malformed or
// expired tokens; callers must translate that into a 403 response.
export const verifyToken = (token: string): AuthJwtPayload => {
  const decoded = jwt.verify(token, envConfigs.auth.jwtSecretKey);
  return decoded as AuthJwtPayload;
};
