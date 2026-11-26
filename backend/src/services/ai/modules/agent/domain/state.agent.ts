// AGENT STATE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// LANGGRAPH
import { Annotation } from "@langchain/langgraph";

// SHARED AI TYPES
import { AgentState, TaskPlan, NetworkRequest, SearchResult } from "@/services/ai/shared/types/types.ai";
import { LoginConfig } from "@/services/automation/shared/types/types.automation";

/*----------------------------------
- STATE ANNOTATION
----------------------------------*/

// LangGraph StateAnnotation — append reducers for arrays, replace for scalars
const StateAnnotation = Annotation.Root({
  taskId: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  orgId: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  userId: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  prompt: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  // Redacted login metadata only — never credential values (Phase 4).
  loginConfig: Annotation<LoginConfig | null>({ reducer: (_, b) => b, default: () => null }),
  plan: Annotation<TaskPlan | null>({ reducer: (_, b) => b, default: () => null }),
  currentNode: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  currentStepIndex: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }),
  executionPath: Annotation<string[]>({
    reducer: (a, b) => [...a, ...b],
    default: () => [],
  }),
  browserSessionId: Annotation<string | null>({ reducer: (_, b) => b, default: () => null }),
  networkLog: Annotation<NetworkRequest[]>({
    reducer: (a, b) => [...a, ...b],
    default: () => [],
  }),
  scrapedData: Annotation<any[]>({
    reducer: (a, b) => [...a, ...b],
    default: () => [],
  }),
  // Base64 screenshots captured during execution (Phase 5 evidence).
  screenshots: Annotation<string[]>({
    reducer: (a, b) => [...a, ...b],
    default: () => [],
  }),
  searchResults: Annotation<SearchResult[]>({
    reducer: (a, b) => [...a, ...b],
    default: () => [],
  }),
  analysisResult: Annotation<"done" | "retry" | "replan" | null>({
    reducer: (_, b) => b,
    default: () => null,
  }),
  retryCount: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }),
  replanCount: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }),
  error: Annotation<string | null>({ reducer: (_, b) => b, default: () => null }),
  result: Annotation<any>({ reducer: (_, b) => b, default: () => null }),
});

/*----------------------------------
- FACTORY
----------------------------------*/

// Creates a fully initialised AgentState — all fields non-undefined
export function createInitialState(
  taskId: string,
  userId: string,
  prompt: string,
  orgId: string = "",
  loginConfig: LoginConfig | null = null,
): typeof StateAnnotation.State {
  return {
    taskId,
    orgId,
    userId,
    prompt,
    loginConfig,
    plan: null,
    currentNode: "",
    currentStepIndex: 0,
    executionPath: [],
    browserSessionId: null,
    networkLog: [],
    scrapedData: [],
    screenshots: [],
    searchResults: [],
    analysisResult: null,
    retryCount: 0,
    replanCount: 0,
    error: null,
    result: null,
  };
}

export { StateAnnotation };
export type { AgentState };
