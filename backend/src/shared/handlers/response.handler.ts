// RESPONSE HANDLER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Response } from "express";

// CONSTANTS
import { StatusCodes } from "@/shared/constants/handler.constant";

// TYPES
import { ResponseType } from "@/shared/types/handlers.type";

/*----------------------------------
- CLASS
----------------------------------*/

export class ResponseHandler {
  // Base — builds and sends a unified JSON response
  private static sendResponse<T>(
    res: Response,
    statusCode: number,
    success: boolean,
    message: string,
    data?: T,
    errorCode?: string,
    details?: T
  ): Response {
    const response: ResponseType<T> = {
      success,
      message,
      timestamp: new Date().toISOString(),
    };

    if (success && data !== undefined) {
      response.data = data;
    }

    if (!success && errorCode) {
      response.error = { code: errorCode, details };
    }

    return res.status(statusCode).json(response);
  }

  // 200 — request succeeded
  static ok<T>(res: Response, message: string = "Success", data: T): Response {
    return this.sendResponse(res, StatusCodes.OK, true, message, data);
  }

  // 201 — resource created
  static created<T>(res: Response, message: string = "Created successfully", data: T): Response {
    return this.sendResponse(res, StatusCodes.CREATED, true, message, data);
  }

  // 400 — validation failed
  static validationError<T>(res: Response, message: string, details?: T): Response {
    return this.sendResponse(res, StatusCodes.BAD_REQUEST, false, message, undefined, "VALIDATION_ERROR", details);
  }

  // 401 — unauthenticated
  static unauthorized<T>(res: Response, message: string = "Unauthorized access", details?: T): Response {
    return this.sendResponse(res, StatusCodes.UNAUTHORIZED, false, message, undefined, "UNAUTHORIZED", details);
  }

  // 403 — authenticated but not allowed
  static forbidden<T>(res: Response, message: string = "Access forbidden", details?: T): Response {
    return this.sendResponse(res, StatusCodes.FORBIDDEN, false, message, undefined, "FORBIDDEN", details);
  }

  // 404 — resource not found
  static notFound<T>(res: Response, message: string = "Resource not found", details?: T): Response {
    return this.sendResponse(res, StatusCodes.NOT_FOUND, false, message, undefined, "NOT_FOUND", details);
  }

  // 409 — resource conflict / quota exceeded
  static conflict<T>(res: Response, message: string, details?: T): Response {
    return this.sendResponse(res, StatusCodes.CONFLICT, false, message, undefined, "CONFLICT", details);
  }

  // 503 — required backing service unavailable (fail-closed)
  static serviceUnavailable<T>(res: Response, message: string, details?: T): Response {
    return this.sendResponse(res, StatusCodes.SERVICE_UNAVAILABLE, false, message, undefined, "SERVICE_UNAVAILABLE", details);
  }

  // 500 — generic server error
  static error<T>(res: Response, message: string, details?: T): Response {
    return this.sendResponse(res, StatusCodes.INTERNAL_SERVER_ERROR, false, message, undefined, "ERROR", details);
  }

  // 500 — explicit internal server error
  static serverError<T>(res: Response, message: string = "Internal server error", details?: T): Response {
    return this.sendResponse(res, StatusCodes.INTERNAL_SERVER_ERROR, false, message, undefined, "SERVER_ERROR", details);
  }
}
