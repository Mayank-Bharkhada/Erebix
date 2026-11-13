// QUEUES ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// CONTROLLER
import QueueController from "./controller.queues";

/*----------------------------------
- ROUTER
----------------------------------*/

const queueRouter = Router();
const queueController = new QueueController();

export default queueRouter;
