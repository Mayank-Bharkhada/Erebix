// AGENT SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// GRAPH REGISTRY
import GraphRegistry from "@/services/ai/modules/agent/modules/graphs/contract/registry.graph";

// GRAPH IMPLEMENTATIONS — imported here to trigger registration at startup
import "@/services/ai/modules/agent/modules/graphs/implementations/browserAutomation.graph";
import "@/services/ai/modules/agent/modules/graphs/implementations/research.graph";

// TASK SERVICE
import TaskService from "@/services/ai/modules/agent/modules/tasks/domain/service.tasks";

// STATE
import { createInitialState } from "@/services/ai/modules/agent/domain/state.agent";

// SHARED AI TYPES
import { TaskPlan } from "@/services/ai/shared/types/types.ai";

// UTILS
import { Logger } from "@/shared/utils/logger.util";
import BrowserService from "@/services/browser/domain/service.browser";

/*----------------------------------
- CLASS
----------------------------------*/

class AgentService {
  // Picks the lightest graph whose node set covers the plan's step types.
  // The plan is generated inside the graph by PlannerNode — this method is
  // only called when we have a pre-known plan (e.g. cached or test-injected).
  // For the default runTask() flow, browser-automation handles everything.
  resolveGraphName(plan: TaskPlan) {
    const nodeTypes = new Set(plan.steps.map((s) => s.node));
    if (nodeTypes.has("browser") || nodeTypes.has("auth")) {
      return "browserAutomation" as const;
    }
    return "research" as const;
  }

  // Run a task — the graph handles planning, routing, execution, analysis,
  // retry, and replan internally. Single invoke, no pre-flight calls.
  async runTask(taskId: string, orgId: string, userId: string, prompt: string): Promise<void> {
    await TaskService.updateStatus(taskId, orgId, userId, "executing");

    try {
      const initialState = createInitialState(taskId, userId, prompt, orgId);

      // browser-automation registers all node types — safe for any plan
      const graph = GraphRegistry.resolve("browserAutomation");
      const finalState = await graph.invoke(initialState);

      if (finalState.error) {
        await TaskService.updateStatus(taskId, orgId, userId, "failed", {
          error: finalState.error,
          result: finalState.result,
          executionPath: finalState.executionPath,
          retryCount: finalState.retryCount,
          replanCount: finalState.replanCount,
        });
      } else {
        await TaskService.updateStatus(taskId, orgId, userId, "completed", {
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
      await TaskService.updateStatus(taskId, orgId, userId, "failed", {
        error: `Agent error: ${error instanceof Error ? error.message : String(error)}`,
      });
    } finally {
      await BrowserService.releaseRunSessions(taskId, orgId, userId);
    }
  }

  // Cancel a task — sets status to cancelled
  async cancelTask(taskId: string, orgId: string, userId: string): Promise<void> {
    await TaskService.cancel(taskId, orgId, userId);
    Logger.info(`AgentService: task '${taskId}' cancelled`);
  }
}

export default new AgentService();
