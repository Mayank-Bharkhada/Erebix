// AUTH CONSTANTS FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { RolesType } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- CONSTANTS
----------------------------------*/

// Higher number = more permissions
export const authRoleHierarchy: { [key in RolesType]: number } = {
  owner: 2,
  admin: 2,
  user: 1,
};
