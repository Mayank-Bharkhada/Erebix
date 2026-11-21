// BASE JOB FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { JobName } from "@/services/queue/shared/types/types";

/*----------------------------------
- CLASS
----------------------------------*/

// Abstract base — all concrete jobs must implement process()
abstract class BaseJob {
  constructor(public name: JobName) {}

  abstract process(configs: object): Promise<void>;
}

export default BaseJob;
