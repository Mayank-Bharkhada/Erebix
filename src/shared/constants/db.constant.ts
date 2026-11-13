// DB CONSTANT FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Connection } from "mongoose";

// CONFIG
import envConfigs from "@/configs/env.config";

/*----------------------------------
- CONSTANTS
----------------------------------*/

export const connections: Record<string, Connection> = {};

export const DB_MAP: Record<string, string> = {
  auth: envConfigs.db.auth.url,
  queue: envConfigs.db.queue.url,
};
