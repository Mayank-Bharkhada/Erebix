// AUTH SCHEMA FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// ZOD
import { z } from "zod";

/*----------------------------------
- SCHEMAS
----------------------------------*/

// Sign-in request body validation
export const signInSchema = z.object({
  email: z.string().email({ message: "Invalid email address" }),
  password: z.string(),
});
