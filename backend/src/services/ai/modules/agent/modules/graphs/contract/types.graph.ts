// GRAPH TYPES

/*----------------------------------
- IMPORTS
----------------------------------*/

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

/*----------------------------------
- TYPES
----------------------------------*/

export type AgentGraphState = typeof StateAnnotation.State;

export type GraphName = "browserAutomation" | "research";
