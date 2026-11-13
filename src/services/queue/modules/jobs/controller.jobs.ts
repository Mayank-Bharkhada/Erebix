// JOBS CONTROLLER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// SERVICE
import { JobService } from "./service.jobs";

/*----------------------------------
- CONTROLLER
----------------------------------*/

export default class JobController {
  private jobService: JobService;

  constructor() {
    this.jobService = new JobService();
  }
}
