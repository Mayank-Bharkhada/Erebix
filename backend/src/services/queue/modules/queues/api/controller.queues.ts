// QUEUES CONTROLLER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// SERVICE
import { QueueService } from "../domain/service.queues";

/*----------------------------------
- CONTROLLER
----------------------------------*/

export default class QueueController {
  private queueService: QueueService;

  constructor() {
    this.queueService = new QueueService();
  }
}
