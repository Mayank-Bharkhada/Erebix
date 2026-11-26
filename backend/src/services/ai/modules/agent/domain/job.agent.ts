// AGENT JOB FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE JOB
import BaseJob from "@/services/queue/modules/jobs/contract/base.job";

// AGENT SERVICE
import AgentService from "@/services/ai/modules/agent/domain/service.agent";

// TASK SERVICE
import TaskService from "@/services/ai/modules/agent/modules/tasks/domain/service.tasks";

/*----------------------------------
- TYPES
----------------------------------*/

type AgentJobConfig = {
  taskId: string;
  orgId: string;
  userId: string;
  prompt: string;
};

/*----------------------------------
- AGENT JOB
----------------------------------*/

// AgentJob — processes persistent agent tasks via BullMQ
class AgentJob extends BaseJob {
  constructor() {
    super("agent-task");
  }

  async process(configs: object): Promise<void> {
    const { taskId, orgId, userId, prompt } = configs as AgentJobConfig;

    // Run the task through the agent graph
    await AgentService.runTask(taskId, orgId, userId, prompt);

    // Check if the monitoring condition is met
    const task = await TaskService.getById(taskId, orgId, userId);
    if (task?.status === "completed") {
      // Condition met — task will be marked condition_met by the service
    }
  }
}

export default AgentJob;
