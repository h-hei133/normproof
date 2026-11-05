import type { RuntimeConfig } from "./runtime-config.js";
export function read(config: RuntimeConfig) {
  return config.enableMcpTools ? config.maxTurns : 0;
}
