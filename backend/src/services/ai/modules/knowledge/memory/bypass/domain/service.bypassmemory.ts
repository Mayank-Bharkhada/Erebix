// BYPASS MEMORY SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// MODEL
import getBypassMemoryModel, { IBypassMemoryData } from "./model.bypassmemory";

/*----------------------------------
- CONSTANTS
----------------------------------*/

const DEFAULT_BYPASS_TECHNIQUE = "camoufox_default";
const DEGRADING_THRESHOLD = 0.3;

/*----------------------------------
- SERVICE
----------------------------------*/

class BypassMemoryService {
  // Get all bypass techniques for a domain
  async getForDomain(domain: string, userId: string): Promise<IBypassMemoryData[]> {
    const BypassMemoryModel = getBypassMemoryModel();
    return await BypassMemoryModel.find({ domain, userId }).sort({ successRate: -1 });
  }

  // Record a success/failure result for a domain+technique pair
  async recordResult(
    domain: string,
    userId: string,
    technique: string,
    success: boolean,
  ): Promise<void> {
    try {
      const BypassMemoryModel = getBypassMemoryModel();
      let memory = await BypassMemoryModel.findOne({ domain, userId, technique });

      if (!memory) {
        memory = await BypassMemoryModel.create({
          domain,
          userId,
          technique,
          successRate: success ? 1 : 0,
          runCount: 1,
          successCount: success ? 1 : 0,
          trendDirection: "stable",
          notes: [],
          lastRunAt: new Date(),
        });
        return;
      }

      const newRunCount = memory.runCount + 1;
      const newSuccessCount = memory.successCount + (success ? 1 : 0);
      const oldRate = memory.successRate;
      const newRate = newSuccessCount / newRunCount;

      memory.successRate = Math.min(Math.max(newRate, 0), 1);
      memory.runCount = newRunCount;
      memory.successCount = newSuccessCount;
      memory.lastRunAt = new Date();

      // Calculate trend direction
      if (newRate > oldRate + 0.1) {
        memory.trendDirection = "improving";
      } else if (newRate < oldRate - 0.1) {
        memory.trendDirection = "degrading";
      } else {
        memory.trendDirection = "stable";
      }

      await memory.save();
    } catch (error) {
      Logger.warn(`BypassMemoryService: recordResult failed: ${error}`);
    }
  }

  // Select the best technique for a domain — excludes degrading+low-success techniques
  async selectBestTechnique(domain: string, userId: string): Promise<string> {
    const techniques = await this.getForDomain(domain, userId);

    if (techniques.length === 0) {
      return DEFAULT_BYPASS_TECHNIQUE;
    }

    // Filter out degrading techniques with low success rate
    const viable = techniques.filter(
      (t) => !(t.trendDirection === "degrading" && t.successRate < DEGRADING_THRESHOLD),
    );

    if (viable.length === 0) {
      return DEFAULT_BYPASS_TECHNIQUE;
    }

    // Return the technique with the highest success rate
    return viable[0].technique;
  }
}

export default new BypassMemoryService();
export { DEFAULT_BYPASS_TECHNIQUE };
