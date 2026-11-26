// MEMBERSHIP SCHEMA FILE

import { z } from "zod";

export const addMemberSchema = z.object({
  userId: z.string().trim().min(1),
  role: z.enum(["owner", "admin", "member", "viewer"]),
});

export const changeRoleSchema = z.object({
  role: z.enum(["owner", "admin", "member", "viewer"]),
});

export const transferOwnershipSchema = z.object({
  toMembershipId: z.string().trim().min(1),
});
