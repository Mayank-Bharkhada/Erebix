// REQUEST HANDLER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Handler, NextFunction, Request, Response } from "express";

// TYPES
import { AuthenticatedReuest } from "@/shared/types/handlers.type";

/*----------------------------------
- CLASS
----------------------------------*/

class RequestHandler {
  // Wraps an async route handler and forwards any thrown errors to Express next()
  static wrap<
    Req extends Request = Request,
    Res extends Response = Response
  >(fn: (req: Req, res: Res, next: NextFunction) => any): Handler {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req as Req, res as Res, next)).catch(next);
    };
  }
}

export default RequestHandler;
