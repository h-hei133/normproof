import type { RuntimeConfig } from "./runtime-config.js";
export function read(config: RuntimeConfig, enabled: boolean) {
  if (enabled) {
    return config.enableMcpTools ? config.maxTurns : 0;
  } else {
    return config.enableMcpTools ? config.maxTurns : 1;
  }
}
