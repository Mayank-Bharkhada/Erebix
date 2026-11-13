// AGENT STATE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// LANGGRAPH
import { Annotation } from "@langchain/langgraph";

// SHARED AI TYPES
import { AgentState, TaskPlan, NetworkRequest, SearchResult } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- STATE ANNOTATION
----------------------------------*/

// LangGraph StateAnnotation — append reducers for arrays, replace for scalars
const StateAnnotation = Annotation.Root({
  taskId: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  userId: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  prompt: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  plan: Annotation<TaskPlan | null>({ reducer: (_, b) => b, default: () => null }),
  mode: Annotation<"on-demand" | "persistent">({ reducer: (_, b) => b, default: () => "on-demand" }),
  currentNode: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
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
  mode: "on-demand" | "persistent",
): typeof StateAnnotation.State {
  return {
    taskId,
    userId,
    prompt,
    plan: null,
    mode,
    currentNode: "",
    executionPath: [],
    browserSessionId: null,
    networkLog: [],
    scrapedData: [],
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
