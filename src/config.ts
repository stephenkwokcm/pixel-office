import type { OfficeConfig } from "./lib/types.ts";
import { resolve } from "path";

const CONFIG_PATH = resolve(import.meta.dir, "../office.config.json");

let cachedConfig: OfficeConfig | null = null;
let cachedConfigJson: string | null = null;

async function init() {
  const file = Bun.file(CONFIG_PATH);
  const text = await file.text();
  cachedConfig = JSON.parse(text) as OfficeConfig;
  cachedConfigJson = JSON.stringify(cachedConfig);
}

export const configReady = init();

export function getConfig(): OfficeConfig {
  if (!cachedConfig) throw new Error("Config not loaded yet. Await configReady first.");
  return cachedConfig;
}

export function getConfigJson(): string {
  if (!cachedConfigJson) throw new Error("Config not loaded yet. Await configReady first.");
  return cachedConfigJson;
}
