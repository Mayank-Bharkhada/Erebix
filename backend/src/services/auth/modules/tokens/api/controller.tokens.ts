// TOKENS CONTROLLER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Request, Response } from "express";

// HANDLERS
import { ResponseHandler } from "@/shared/handlers/response.handler";
import RequestHandler from "@/shared/handlers/request.handler";

/*----------------------------------
- CONTROLLER
----------------------------------*/

export default class TokenController {
  constructor() {}

  // GET /tokens/verifyAuth — confirms the token passed middleware is valid
  verifyToken = RequestHandler.wrap(async (_: Request, res: Response) => {
    return ResponseHandler.ok(res, "Auth Token is valid.", { valid: true });
  });
}
