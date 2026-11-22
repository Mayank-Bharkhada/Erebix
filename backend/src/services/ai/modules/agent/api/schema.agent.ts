// AGENT SCHEMA FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// ZOD
import { z } from "zod";

/*----------------------------------
- SCHEMAS
----------------------------------*/

// POST /agent/tasks — create a task record
export const createTaskSchema = z.object({
  prompt: z.string().min(1, "prompt is required"),
});

// GET /agent/tasks — pagination params
export const listTasksSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});
