export type AgentState = "idle" | "writing" | "researching" | "executing" | "syncing" | "error";
export type Area = "breakroom" | "writing" | "error" | "door";

export interface Agent {
  agentId: string;
  name: string;
  isMain: boolean;
  state: AgentState;
  detail: string;
  updatedAt: string;
  avatar: string | null;
  area?: Area;
}

export interface StateLabel {
  name: string;
  area: Area;
}

export interface OfficeConfig {
  officeName: string;
  offlineThresholdSeconds: number;
  states: Record<AgentState, StateLabel>;
  bubbleTexts: Record<AgentState | "cat", string[]>;
}
