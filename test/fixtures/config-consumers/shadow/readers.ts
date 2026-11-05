import type { RuntimeConfig } from "./runtime-config.js";
export function read(config: RuntimeConfig, unrelated: { maxTurns: number }) {
  return config.enableMcpTools ? unrelated.maxTurns : 0;
}
