import type { AgentState, Area } from "./types.ts";

const STATE_ALIASES: Record<string, AgentState> = {
  working: "writing",
  busy: "writing",
  write: "writing",
  run: "executing",
  running: "executing",
  execute: "executing",
  exec: "executing",
  sync: "syncing",
  research: "researching",
  search: "researching",
};

const VALID_STATES: Set<string> = new Set([
  "idle", "writing", "researching", "executing", "syncing", "error",
]);

export function normalizeState(s: string | undefined | null): AgentState {
  if (!s) return "idle";
  const lower = s.toLowerCase().trim();
  if (VALID_STATES.has(lower)) return lower as AgentState;
  return STATE_ALIASES[lower] ?? "idle";
}

const AREA_MAP: Record<AgentState, Area> = {
  idle: "breakroom",
  writing: "writing",
  researching: "writing",
  executing: "writing",
  syncing: "writing",
  error: "error",
};

export function stateToArea(state: AgentState): Area {
  return AREA_MAP[state] ?? "breakroom";
}
