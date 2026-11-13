// JOBS ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// CONTROLLER
import JobController from "./controller.jobs";

/*----------------------------------
- ROUTER
----------------------------------*/

const jobRouter = Router();
const jobController = new JobController();

export default jobRouter;
