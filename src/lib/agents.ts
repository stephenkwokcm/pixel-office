import { resolve } from "path";
import type { Agent } from "./types.ts";
import { normalizeState, stateToArea } from "./state.ts";
import { getConfig } from "../config.ts";

const AGENTS_PATH = resolve(import.meta.dir, "../../agents.json");

export async function readAgents(): Promise<Agent[]> {
  const file = Bun.file(AGENTS_PATH);
  if (!(await file.exists())) return [];

  try {
    const text = await file.text();
    const raw = JSON.parse(text);
    if (!Array.isArray(raw)) return [];

    const config = getConfig();
    const threshold = config.offlineThresholdSeconds * 1000;
    const now = Date.now();

    return raw.map((entry: Record<string, unknown>) => {
      const state = normalizeState(entry.state as string);
      const area = stateToArea(state);

      const updatedAt = entry.updatedAt as string | undefined;
      let isOffline = false;
      if (updatedAt) {
        const age = now - new Date(updatedAt).getTime();
        if (age > threshold) isOffline = true;
      }

      return {
        agentId: String(entry.agentId ?? "unknown"),
        name: String(entry.name ?? "Agent"),
        isMain: Boolean(entry.isMain),
        state: isOffline ? "idle" as const : state,
        detail: String(entry.detail ?? ""),
        updatedAt: String(updatedAt ?? new Date().toISOString()),
        avatar: (entry.avatar as string) ?? null,
        area: isOffline ? "breakroom" as const : area,
      };
    });
  } catch {
    return [];
  }
}
