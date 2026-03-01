import { Hono } from "hono";
import { readAgents } from "../lib/agents.ts";

const agents = new Hono();

agents.get("/agents", async (c) => {
  const list = await readAgents();
  return c.json(list);
});

export { agents };
