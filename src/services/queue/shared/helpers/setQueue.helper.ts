// SET QUEUE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseQueue from "@/services/queue/shared/base/base.queue";

// TYPES
import { QueueName } from "@/services/queue/shared/types/types";

/*----------------------------------
- CLASS
----------------------------------*/

// General-purpose queue implementation — extends BaseQueue with no extra behavior
class SetQueue extends BaseQueue {
  constructor(name: QueueName) {
    super(name);
  }
}

export default SetQueue;
