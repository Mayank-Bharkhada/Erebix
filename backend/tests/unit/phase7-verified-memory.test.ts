// UNIT TESTS — Phase 7 verified memory (no external services)

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { connections } from "@/shared/constants/db.constant";
import VerifiedMemoryService, {
  verifiedPatternToPlan,
} from "@/services/ai/modules/knowledge/memory/verified/domain/service.verifiedmemory";
import EmbeddingsRegistry from "@/services/ai/modules/providers/embeddings/contract/registry.embeddings";
import VectorStoreRegistry from "@/services/ai/modules/providers/vectorstore/contract/registry.vectorstore";
import LLMRegistry from "@/services/ai/modules/providers/llm/contract/registry.llm";
import plannerNode from "@/services/ai/modules/agent/modules/planner/domain/service.planner";
import { createInitialState } from "@/services/ai/modules/agent/domain/state.agent";
import type { IVerifiedPatternData } from "@/services/ai/modules/knowledge/memory/verified/domain/types.verifiedmemory";

const pattern: IVerifiedPatternData = {
  orgId: "org-1",
  userId: "user-1",
  qdrantId: "q-1",
  canonicalPrompt: "find price",
  plan: {
    steps: [
      { node: "search", action: "query", params: { query: "price" } },
      { node: "browser", action: "navigate", params: { url: "https://example.com" } },
    ],
  },
  successCount: 3,
  runCount: 3,
  lastVerifiedAt: new Date(),
  provenance: {
    runId: "run-1", automationId: "a-1", versionId: "v-1", orgId: "org-1", userId: "user-1",
  },
};

describe("verified pattern reuse", () => {
  it("reuses full steps with their node/action/params", () => {
    expect(verifiedPatternToPlan(pattern)).toEqual(pattern.plan);
  });

  it("searches Qdrant with an org AND user filter", async () => {
    const search = vi.fn().mockResolvedValue([{ id: "q-1", score: 0.98, payload: {} }]);
    const findOne = vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(pattern) });
    vi.spyOn(VectorStoreRegistry, "resolve").mockReturnValue({ search } as never);
    connections["auth"] = {
      model: (name: string) => (name === "VerifiedPattern" ? { findOne } : {}),
    } as never;

    const result = await new VerifiedMemoryService().search([0.1], "org-1", "user-1");
    expect(result).toEqual(pattern);
    expect(search).toHaveBeenCalledWith(
      expect.any(String), [0.1], 1, { orgId: "org-1", userId: "user-1" },
    );
    expect(findOne).toHaveBeenCalledWith({ qdrantId: "q-1", orgId: "org-1", userId: "user-1" });
  });

  it("treats low-score and error results as misses", async () => {
    vi.spyOn(VectorStoreRegistry, "resolve").mockReturnValue({
      search: vi.fn().mockResolvedValue([{ id: "q-1", score: 0.5, payload: {} }]),
    } as never);
    expect(await new VerifiedMemoryService().search([0.1], "org-1", "user-1")).toBeNull();

    vi.spyOn(VectorStoreRegistry, "resolve").mockReturnValue({
      search: vi.fn().mockRejectedValue(new Error("qdrant down")),
    } as never);
    expect(await new VerifiedMemoryService().search([0.1], "org-1", "user-1")).toBeNull();
  });
});

describe("planner reuse", () => {
  beforeEach(() => {
    vi.spyOn(EmbeddingsRegistry, "resolve").mockReturnValue({
      embed: vi.fn().mockResolvedValue([0.1]),
    } as never);
    vi.spyOn(VerifiedMemoryService.prototype, "search").mockResolvedValue(pattern);
  });
  afterEach(() => vi.restoreAllMocks());

  it("uses a verified pattern instead of calling the LLM", async () => {
    const generateStructured = vi.fn();
    vi.spyOn(LLMRegistry, "resolve").mockReturnValue({ generateStructured } as never);

    const state = createInitialState("task-1", "user-1", "find price", "org-1");
    const result = await plannerNode.execute(state);
    expect(result.plan).toEqual(pattern.plan);
    expect(generateStructured).not.toHaveBeenCalled();
    expect(VerifiedMemoryService.prototype.search).toHaveBeenCalledWith(
      [0.1], "org-1", "user-1", 0.92,
    );
  });
});
