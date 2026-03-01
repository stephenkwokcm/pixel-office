#!/usr/bin/env bun
/**
 * push-state.ts - Write agent state to agents.json
 *
 * Usage:
 *   bun run scripts/push-state.ts <agentId> <state> [detail]
 *
 * Examples:
 *   bun run scripts/push-state.ts main writing "Working on the report"
 *   bun run scripts/push-state.ts main idle
 *   bun run scripts/push-state.ts agent_abc123 researching "Looking into issue #42"
 */

import { resolve } from "path";

const AGENTS_PATH = resolve(import.meta.dir, "../agents.json");

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error("Usage: bun run scripts/push-state.ts <agentId> <state> [detail]");
  console.error("  States: idle, writing, researching, executing, syncing, error");
  process.exit(1);
}

const [agentId, state, ...detailParts] = args;
const detail = detailParts.join(" ") || "";

const VALID_STATES = new Set(["idle", "writing", "researching", "executing", "syncing", "error"]);
if (!VALID_STATES.has(state!)) {
  console.error(`Invalid state "${state}". Valid: ${[...VALID_STATES].join(", ")}`);
  process.exit(1);
}

const file = Bun.file(AGENTS_PATH);
let agents: Array<Record<string, unknown>> = [];

if (await file.exists()) {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) agents = parsed;
  } catch {
    console.error("Warning: Could not parse agents.json, starting fresh");
  }
}

const existing = agents.find((a) => a.agentId === agentId);
const now = new Date().toISOString();

if (existing) {
  existing.state = state;
  existing.detail = detail;
  existing.updatedAt = now;
} else {
  agents.push({
    agentId,
    name: agentId === "main" ? "Star" : agentId,
    isMain: agentId === "main",
    state,
    detail,
    updatedAt: now,
    avatar: null,
  });
}

await Bun.write(AGENTS_PATH, JSON.stringify(agents, null, 2) + "\n");
console.log(`Updated ${agentId}: state=${state} detail="${detail}"`);
