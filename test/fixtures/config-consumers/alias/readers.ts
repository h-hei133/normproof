import type { RuntimeConfig as Settings } from "./runtime-config.js";
export function read(settings: Settings) {
  const current = settings;
  return current.enableMcpTools ? current.maxTurns : 0;
}
