// NETWORK INTERCEPTOR SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// SHARED AI TYPES
import { NetworkRequest } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- DEFAULT BLOCK LIST
----------------------------------*/

// Patterns that are always blocked — analytics, tracking, ads
const DEFAULT_BLOCK_PATTERNS: string[] = [
  "*doubleclick.net*",
  "*googletagmanager.com*",
  "*google-analytics.com*",
  "*facebook.net/tr*",
  "*hotjar.com*",
  "*clarity.ms*",
  "*segment.io*",
];

/*----------------------------------
- TYPES
----------------------------------*/

type BlockListEntry = {
  pattern: string;
  status: "pending" | "confirmed";
  hits: number;
};

/*----------------------------------
- SERVICE
----------------------------------*/

// NetworkInterceptor — logs requests, blocks confirmed patterns
class NetworkInterceptor {
  private domainBlockLists: Map<string, Map<string, BlockListEntry>> = new Map();

  // Process a network log from a browser session
  processNetworkLog(log: NetworkRequest[], domain: string): void {
    for (const entry of log) {
      this.evaluateEntry(entry, domain);
    }
  }

  // Evaluate a single request against the block list
  private evaluateEntry(entry: NetworkRequest, domain: string): void {
    const blockList = this.getOrCreateBlockList(domain);

    for (const [pattern, blockEntry] of blockList) {
      if (this.matchesPattern(entry.url, pattern)) {
        blockEntry.hits++;
      }
    }
  }

  // Get the block list for a domain (confirmed patterns only)
  getBlockList(domain: string): string[] {
    const blockList = this.domainBlockLists.get(domain);
    if (!blockList) return [];

    return Array.from(blockList.values())
      .filter((e) => e.status === "confirmed")
      .map((e) => e.pattern);
  }

  // Promote a pending pattern to confirmed
  confirmBlock(domain: string, pattern: string): void {
    const blockList = this.getOrCreateBlockList(domain);
    const entry = blockList.get(pattern);
    if (entry) {
      entry.status = "confirmed";
    } else {
      blockList.set(pattern, { pattern, status: "confirmed", hits: 0 });
    }
  }

  // Check if a URL should be blocked for a domain
  shouldBlock(url: string, domain: string): boolean {
    const blockList = this.getBlockList(domain);
    return blockList.some((pattern) => this.matchesPattern(url, pattern));
  }

  // Get the full block list including pending for a domain
  getAllPatterns(domain: string): BlockListEntry[] {
    const blockList = this.domainBlockLists.get(domain);
    if (!blockList) return [];
    return Array.from(blockList.values());
  }

  // Initialize default block patterns for a domain
  private getOrCreateBlockList(domain: string): Map<string, BlockListEntry> {
    if (!this.domainBlockLists.has(domain)) {
      const map = new Map<string, BlockListEntry>();
      for (const pattern of DEFAULT_BLOCK_PATTERNS) {
        map.set(pattern, { pattern, status: "confirmed", hits: 0 });
      }
      this.domainBlockLists.set(domain, map);
    }
    return this.domainBlockLists.get(domain)!;
  }

  // Simple glob pattern matching (* matches any sequence)
  private matchesPattern(url: string, pattern: string): boolean {
    const regex = pattern.replace(/\*/g, ".*");
    return new RegExp(`^${regex}$`).test(url);
  }
}

export default new NetworkInterceptor();
