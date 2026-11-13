// ERROR MIDDLEWARE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { NextFunction, Request, Response } from 'express';

// HANDLERS
import { ResponseHandler } from '@/shared/handlers/response.handler';

// UTILS
import { Logger } from '@/shared/utils/logger.util';

/*----------------------------------
- CLASS
----------------------------------*/

const errorMiddleware = (err: Error, _req: Request, res: Response, _next: NextFunction) => {
  Logger.error(err.message, err);
  ResponseHandler.serverError(res, err.message, err);
};

export default errorMiddleware;
