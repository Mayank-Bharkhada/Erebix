// OUTPUT FILTER SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// MODEL
import getOutputFilterModel from "./model.outputfilter";

// SHARED AI TYPES
import { NetworkRequest } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- CONSTANTS
----------------------------------*/

const CONFIRM_THRESHOLD = 5; // Number of unused hits before confirming a block

/*----------------------------------
- SERVICE
----------------------------------*/

class OutputFilterService {
  // Process a network log — detect patterns that are consistently unused
  async processNetworkLog(log: NetworkRequest[], domain: string, userId: string): Promise<void> {
    try {
      const OutputFilterModel = getOutputFilterModel();

      for (const entry of log) {
        if (!entry.usedByNode) {
          // Increment unused count for this URL pattern
          const existing = await OutputFilterModel.findOne({
            domain,
            userId,
            pattern: entry.url,
          });

          if (existing) {
            existing.unusedRunCount++;
            existing.hits++;
            // Auto-confirm if threshold reached
            if (existing.unusedRunCount >= CONFIRM_THRESHOLD && existing.status === "pending") {
              existing.status = "confirmed";
            }
            await existing.save();
          } else {
            await OutputFilterModel.create({
              domain,
              userId,
              pattern: entry.url,
              status: "pending",
              hits: 1,
              unusedRunCount: 1,
            });
          }
        }
      }
    } catch (error) {
      Logger.warn(`OutputFilterService: processNetworkLog failed: ${error}`);
    }
  }

  // Get the confirmed block list for a domain
  async getBlockList(domain: string, userId: string): Promise<string[]> {
    const OutputFilterModel = getOutputFilterModel();
    const entries = await OutputFilterModel.find({
      domain,
      userId,
      status: "confirmed",
    });
    return entries.map((e) => e.pattern);
  }

  // Promote a pending pattern to confirmed
  async confirmBlock(domain: string, userId: string, pattern: string): Promise<void> {
    const OutputFilterModel = getOutputFilterModel();
    const existing = await OutputFilterModel.findOne({ domain, userId, pattern });
    if (existing) {
      existing.status = "confirmed";
      await existing.save();
    } else {
      await OutputFilterModel.create({
        domain,
        userId,
        pattern,
        status: "confirmed",
        hits: 0,
        unusedRunCount: 0,
      });
    }
  }
}

export default new OutputFilterService();
