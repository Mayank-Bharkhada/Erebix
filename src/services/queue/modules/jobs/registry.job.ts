// JOB REGISTRY FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { JobName } from "@/services/queue/shared/types/types";

// BASE
import BaseJob from "../../modules/jobs/base.job";

// JOBS
import AgentJob from "@/services/ai/modules/agent/job.agent";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- REGISTRY
----------------------------------*/

// Resolves a JobName to its concrete BaseJob implementation
class JobRegistry {
  public job: BaseJob | undefined;

  constructor(name: JobName) {
    switch (name) {
      case "agent-task":
        this.job = new AgentJob();
        break;
      default:
        Logger.info(`Unknown job name: ${name}`);
        break;
    }
  }
}

export default JobRegistry;
