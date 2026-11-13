// SHARED AI TYPES

/*----------------------------------
- IMPORTS
----------------------------------*/

// No imports — these are base types used across the AI service

/*----------------------------------
- TYPES
----------------------------------*/

// LLM options passed to generate() and generateStructured()
export type LLMOptions = {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
};

// Result from a vector store similarity search
export type VectorSearchResult = {
  id: string;
  score: number;
  payload: object;
};

// A single HTTP request logged by the NetworkInterceptor
export type NetworkRequest = {
  url: string;
  method: string;
  status: number;
  responseTimeMs: number;
  payloadSizeBytes: number;
  usedByNode: boolean;
  proxyUsed: string;
  blocked: boolean;
};

// A single search engine result
export type SearchResult = {
  url: string;
  title: string;
  snippet: string;
};

// A single step in the agent's execution plan
export type PlanStep = {
  node: "browser" | "scraper" | "search" | "auth" | "notify";
  action: string;
  params: Record<string, any>;
};

// The full execution plan produced by the planner node
export type TaskPlan = {
  steps: PlanStep[];
  estimatedMode: "on-demand" | "persistent";
  condition?: string;
  interval?: number;
};

// The agent state passed through the LangGraph
export type AgentState = {
  taskId: string;
  userId: string;
  prompt: string;
  plan: TaskPlan | null;
  mode: "on-demand" | "persistent";
  currentNode: string;
  executionPath: string[];
  browserSessionId: string | null;
  networkLog: NetworkRequest[];
  scrapedData: any[];
  searchResults: SearchResult[];
  analysisResult: "done" | "retry" | "replan" | null;
  retryCount: number;
  replanCount: number;
  error: string | null;
  result: any;
};
