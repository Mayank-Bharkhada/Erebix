// UTILS TYPE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONSTANTS
import { LogLevel } from "@/shared/constants/util.constant";

/*----------------------------------
- TYPES
----------------------------------*/

export type LogContext = unknown;

export type LogEntry = {
  level: LogLevel;
  message: string;
  context?: LogContext;
  timestamp: Date;
  service: string;
};
