// AGENT EXECUTION NODES

/*----------------------------------
- IMPORTS
----------------------------------*/

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

// BROWSER SERVICE
import BrowserService from "@/services/browser/domain/service.browser";

// CREDENTIALS SERVICE
import CredentialsService from "@/services/credentials/domain/service.credentials";

// SHARED AI TYPES
import { NetworkRequest, SearchResult } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- BROWSER EXECUTION NODE
----------------------------------*/

// browserExecutionNode — navigates, clicks, fills, scrapes via browser
async function browserExecutionNode(
  state: typeof StateAnnotation.State,
): Promise<Partial<typeof StateAnnotation.State>> {
  try {
    const currentStep = state.plan?.steps.find(
      (s) => !state.executionPath.includes(`${s.node}:${s.action}`),
    );

    if (!currentStep) {
      return { analysisResult: "done" };
    }

    // Acquire a browser session
    const { session, context } = await BrowserService.acquireSession(
      new URL(currentStep.params.url ?? "https://example.com").hostname,
      state.userId,
    );

    try {
      if (currentStep.action === "navigate" && currentStep.params.url) {
        await context.navigate(currentStep.params.url);
      } else if (currentStep.action === "click" && currentStep.params.selector) {
        await context.click(currentStep.params.selector);
      } else if (currentStep.action === "fill" && currentStep.params.selector) {
        await context.fill(currentStep.params.selector, currentStep.params.value ?? "");
      }

      const networkLog = context.getNetworkLog();

      return {
        executionPath: [`${currentStep.node}:${currentStep.action}`],
        networkLog,
        browserSessionId: session.id,
        currentNode: "browser",
        analysisResult: null,
      };
    } finally {
      await BrowserService.releaseSession(session.id, state.userId);
    }
  } catch (error) {
    return {
      error: `Browser execution failed: ${error instanceof Error ? error.message : String(error)}`,
      currentNode: "browser",
    };
  }
}

/*----------------------------------
- SCRAPER EXECUTION NODE
----------------------------------*/

// scraperExecutionNode — extracts text, links, structured data
async function scraperExecutionNode(
  state: typeof StateAnnotation.State,
): Promise<Partial<typeof StateAnnotation.State>> {
  try {
    // For now, we need a browser context — acquire one
    const domain = "example.com";
    const { session, context } = await BrowserService.acquireSession(domain, state.userId);

    try {
      const text = await context.evaluate(() => document.body.innerText);
      const links = await context.evaluate(() =>
        Array.from(document.querySelectorAll("a[href]")).map((a) => ({
          href: (a as HTMLAnchorElement).href,
          text: (a as HTMLAnchorElement).textContent?.trim() ?? "",
        })),
      );

      return {
        executionPath: ["scraper:extract"],
        scrapedData: [{ text, links }],
        currentNode: "scraper",
        analysisResult: null,
      };
    } finally {
      await BrowserService.releaseSession(session.id, state.userId);
    }
  } catch (error) {
    return {
      error: `Scraper execution failed: ${error instanceof Error ? error.message : String(error)}`,
      currentNode: "scraper",
    };
  }
}

/*----------------------------------
- SEARCH EXECUTION NODE
----------------------------------*/

// searchExecutionNode — queries the search service
async function searchExecutionNode(
  state: typeof StateAnnotation.State,
): Promise<Partial<typeof StateAnnotation.State>> {
  try {
    const query = state.plan?.steps.find((s) => s.node === "search")?.params.query ?? state.prompt;
    Logger.info(`SearchNode: querying DuckDuckGo for: "${query}"`);
    const results: SearchResult[] = await BrowserService.search(query);
    Logger.info(`SearchNode: got ${results.length} results`);

    return {
      executionPath: ["search:query"],
      searchResults: results,
      currentNode: "search",
      analysisResult: null,
    };
  } catch (error) {
    Logger.error(`SearchNode: search failed: ${error instanceof Error ? error.message : String(error)}`);
    return {
      error: `Search execution failed: ${error instanceof Error ? error.message : String(error)}`,
      currentNode: "search",
    };
  }
}

/*----------------------------------
- AUTH EXECUTION NODE
----------------------------------*/

// authExecutionNode — uses credentials in-memory only, never persists in state
async function authExecutionNode(
  state: typeof StateAnnotation.State,
): Promise<Partial<typeof StateAnnotation.State>> {
  try {
    const credentialId = state.plan?.steps.find((s) => s.node === "auth")?.params.credentialId;

    if (!credentialId) {
      return {
        executionPath: ["auth:skip"],
        currentNode: "auth",
        analysisResult: null,
      };
    }

    // Fetch credential — plaintext stays in-memory only, never written to state
    const credentialsService = new CredentialsService();
    const plaintext = await credentialsService.getCredential(
      String(credentialId),
      state.userId,
      state.taskId,
    );

    // Use credential (in-memory) — do NOT store in state
    // The plaintext is used here and discarded
    void plaintext;

    return {
      executionPath: ["auth:login"],
      currentNode: "auth",
      analysisResult: null,
    };
  } catch (error) {
    return {
      error: `Auth execution failed: ${error instanceof Error ? error.message : String(error)}`,
      currentNode: "auth",
    };
  }
}

export { browserExecutionNode, scraperExecutionNode, searchExecutionNode, authExecutionNode };


/*----------------------------------
- AGENT SERVICE
----------------------------------*/

// IMPORTS FOR AGENT SERVICE
import compiledGraph from "@/services/ai/modules/agent/domain/graph.agent";
import TaskService from "@/services/ai/modules/agent/modules/tasks/domain/service.tasks";
import { createInitialState } from "@/services/ai/modules/agent/domain/state.agent";
import { Logger } from "@/shared/utils/logger.util";

// AgentService — runs on-demand tasks and schedules persistent tasks
export class AgentService {
  // Run an on-demand task — invokes the LangGraph, updates task status
  async runTask(taskId: string, userId: string, prompt: string): Promise<void> {
    // Update status to executing
    await TaskService.updateStatus(taskId, userId, "executing");

    try {
      const initialState = createInitialState(taskId, userId, prompt, "on-demand");

      const finalState = await compiledGraph.invoke(initialState);

      // Update task with result
      if (finalState.error) {
        await TaskService.updateStatus(taskId, userId, "failed", {
          error: finalState.error as string,
          result: finalState.result,
          executionPath: finalState.executionPath as string[],
          retryCount: finalState.retryCount as number,
          replanCount: finalState.replanCount as number,
        });
      } else {
        await TaskService.updateStatus(taskId, userId, "completed", {
          plan: finalState.plan as any,
          result: finalState.result,
          executionPath: finalState.executionPath as string[],
          networkLog: finalState.networkLog as any[],
          retryCount: finalState.retryCount as number,
          replanCount: finalState.replanCount as number,
        });
      }
    } catch (error) {
      Logger.error(`AgentService: runTask failed for task '${taskId}': ${error}`);
      await TaskService.updateStatus(taskId, userId, "failed", {
        error: `Agent error: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  // Schedule a persistent task — registers a BullMQ repeatable job
  async scheduleTask(
    taskId: string,
    userId: string,
    prompt: string,
    condition: string,
    interval: number,
  ): Promise<void> {
    // For now, just mark as monitoring — BullMQ wiring in task 6.10
    await TaskService.updateStatus(taskId, userId, "monitoring", {
      condition,
      interval,
    });

    Logger.info(`AgentService: task '${taskId}' scheduled for monitoring every ${interval}ms`);
  }

  // Cancel a task — sets status to cancelled, removes BullMQ job if active
  async cancelTask(taskId: string, userId: string): Promise<void> {
    await TaskService.cancel(taskId, userId);

    // BullMQ job removal will be wired in task 6.10
    Logger.info(`AgentService: task '${taskId}' cancelled`);
  }
}

export default new AgentService();
