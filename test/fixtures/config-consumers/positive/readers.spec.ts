import type { RuntimeConfig } from "./runtime-config.js";
// A test read is deliberately insufficient as a production reader.
export const testRead = (config: RuntimeConfig) => config.maxTurns;
