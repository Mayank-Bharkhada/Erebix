// LOGGER UTIL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { LogContext, LogEntry } from '@/shared/types/utils.type';

// CONSTANTS
import { LogLevel } from '@/shared/constants/util.constant';

/*----------------------------------
- CLASS
----------------------------------*/

export class Logger {
  private static readonly SERVICE_NAME = 'frontgateseats-backend';

  static error(message: string, context?: LogContext): void {
    Logger.log(LogLevel.ERROR, message, context);
  }

  static warn(message: string, context?: LogContext): void {
    Logger.log(LogLevel.WARN, message, context);
  }

  static info(message: string, context?: LogContext): void {
    Logger.log(LogLevel.INFO, message, context);
  }

  static debug(message: string, context?: LogContext): void {
    Logger.log(LogLevel.DEBUG, message, context);
  }

  private static log(level: LogLevel, message: string, context?: LogContext): void {
    const entry: LogEntry = {
      level,
      message,
      context,
      timestamp: new Date(),
      service: Logger.SERVICE_NAME,
    };

    const logString = {
      ...entry,
      level: LogLevel[level],
    };

    switch (level) {
      case LogLevel.ERROR:
        console.error(logString);
        break;
      case LogLevel.WARN:
        console.warn(logString);
        break;
      case LogLevel.INFO:
        console.info(logString);
        break;
      case LogLevel.DEBUG:
        console.debug(logString);
        break;
    }
  }

  // Performance monitoring helpers
  static startTimer(operation: string): () => void {
    const startTime = Date.now();
    return () => {
      const duration = Date.now() - startTime;
      Logger.info(`Operation completed: ${operation}`, { duration });
    };
  }
}
