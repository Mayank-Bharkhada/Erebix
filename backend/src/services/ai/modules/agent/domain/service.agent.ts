// AGENT SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// GRAPHS
// BrowserAutomationGraph registers every node type (browser, scraper, auth, search, notify)
// and handles all tasks. ResearchGraph is a lightweight alternative for search-only tasks.
import browserAutomationGraph from "@/services/ai/modules/agent/domain/graphs/browser-automation.graph";
import researchGraph           from "@/services/ai/modules/agent/domain/graphs/research.graph";
import BaseGraph               from "@/services/ai/modules/agent/domain/graphs/base.graph";

// TASK SERVICE
import TaskService from "@/services/ai/modules/agent/modules/tasks/domain/service.tasks";

// STATE
import { createInitialState } from "@/services/ai/modules/agent/domain/state.agent";

// SHARED AI TYPES
import { TaskPlan } from "@/services/ai/shared/types/types.ai";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- CLASS
----------------------------------*/

class AgentService {
  // Picks the lightest graph whose node set covers the plan's step types.
  // The plan is generated inside the graph by PlannerNode — this method is
  // only called when we have a pre-known plan (e.g. cached or test-injected).
  // For the default runTask() flow, browserAutomationGraph handles everything.
  resolveGraph(plan: TaskPlan): BaseGraph {
    const nodeTypes = new Set(plan.steps.map((s) => s.node));
    if (nodeTypes.has("browser") || nodeTypes.has("auth")) {
      return browserAutomationGraph;
    }
    return researchGraph;
  }

  // Run a task — the graph handles planning, routing, execution, analysis,
  // retry, and replan internally. Single invoke, no pre-flight calls.
  async runTask(taskId: string, userId: string, prompt: string): Promise<void> {
    await TaskService.updateStatus(taskId, userId, "executing");

    try {
      const initialState = createInitialState(taskId, userId, prompt);

      // browserAutomationGraph registers all node types — safe for any plan
      const finalState = await browserAutomationGraph.invoke(initialState);

      if (finalState.error) {
        await TaskService.updateStatus(taskId, userId, "failed", {
          error: finalState.error,
          result: finalState.result,
          executionPath: finalState.executionPath,
          retryCount: finalState.retryCount,
          replanCount: finalState.replanCount,
        });
      } else {
        await TaskService.updateStatus(taskId, userId, "completed", {
          plan: finalState.plan as any,
          result: finalState.result,
          executionPath: finalState.executionPath,
          networkLog: finalState.networkLog as any[],
          retryCount: finalState.retryCount,
          replanCount: finalState.replanCount,
        });
      }
    } catch (error) {
      Logger.error(`AgentService: runTask failed for task '${taskId}': ${error}`);
      await TaskService.updateStatus(taskId, userId, "failed", {
        error: `Agent error: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  // Cancel a task — sets status to cancelled
  async cancelTask(taskId: string, userId: string): Promise<void> {
    await TaskService.cancel(taskId, userId);
    Logger.info(`AgentService: task '${taskId}' cancelled`);
  }
}

export default new AgentService();
