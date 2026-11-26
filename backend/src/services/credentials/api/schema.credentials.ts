// CREDENTIALS SCHEMA FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// ZOD
import { z } from "zod";

/*----------------------------------
- SCHEMAS
----------------------------------*/

// POST /credentials — create a new credential
export const createCredentialSchema = z.object({
  platform: z.string().min(1, "platform is required"),
  label: z.string().min(1, "label is required"),
  value: z.string().min(1, "value is required"),
  username: z.string().trim().min(1).optional(),
});

// PUT /credentials/:id — update a credential value
export const updateCredentialSchema = z.object({
  value: z.string().min(1, "value is required"),
});
