import type { RuntimeConfig } from "./runtime-config.js";
export function read(config: RuntimeConfig, enabled: boolean) {
  if (enabled) { return config.enableMcpTools; }
  else { return false; }
}
