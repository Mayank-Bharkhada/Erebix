// KNOWLEDGE SERVICE — singleton facade

/*----------------------------------
- IMPORTS
----------------------------------*/

// TASK MEMORY
import TaskMemoryService from "@/services/ai/modules/knowledge/memory/task/domain/service.taskmemory";

// BYPASS MEMORY
import BypassMemoryService from "@/services/ai/modules/knowledge/memory/bypass/domain/service.bypassmemory";

// OUTPUT FILTER
import OutputFilterService from "@/services/ai/modules/knowledge/filters/output/domain/service.outputfilter";

// SHARED AI TYPES
import { NetworkRequest } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- SERVICE
----------------------------------*/

// KnowledgeService — facade exposing all knowledge operations
class KnowledgeService {
  // Search for similar task memory — returns null on failure
  async searchTaskMemory(promptVector: number[], userId: string, threshold?: number) {
    return await TaskMemoryService.search(promptVector, userId, threshold);
  }

  // Save a task execution to memory
  async saveTaskMemory(
    userId: string,
    prompt: string,
    executionPath: string[],
    successRate: number,
  ): Promise<void> {
    await TaskMemoryService.save(userId, prompt, executionPath, successRate);
  }

  // Select the best bypass technique for a domain
  async selectBypassTechnique(domain: string, userId: string): Promise<string> {
    return await BypassMemoryService.selectBestTechnique(domain, userId);
  }

  // Record a bypass technique result
  async recordBypassResult(
    domain: string,
    userId: string,
    technique: string,
    success: boolean,
  ): Promise<void> {
    await BypassMemoryService.recordResult(domain, userId, technique, success);
  }

  // Get the confirmed network block list for a domain
  async getNetworkBlockList(domain: string, userId: string): Promise<string[]> {
    return await OutputFilterService.getBlockList(domain, userId);
  }

  // Process a network log through the output filter
  async processNetworkLog(
    log: NetworkRequest[],
    domain: string,
    userId: string,
  ): Promise<void> {
    await OutputFilterService.processNetworkLog(log, domain, userId);
  }

  // Confirm a network block pattern
  async confirmBlock(domain: string, userId: string, pattern: string): Promise<void> {
    await OutputFilterService.confirmBlock(domain, userId, pattern);
  }
}

export default new KnowledgeService();
