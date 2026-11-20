import { parseBaseline, type BaselineReadResult } from "../../contracts/proof/baseline.js";
import { WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { WRITE_GATE_MAX_CONTENT_BYTES } from "../../contracts/hooks/write-gate-contracts.js";
import { captureFile } from "../sidecar-file/capture.js";

export { isModuleIdentity } from "../../contracts/proof/baseline.js";

export async function readBaseline(workspace: string): Promise<BaselineReadResult> {
  const capture = await captureFile(workspace, WORKSPACE_CONFIG_PATHS.baseline, WRITE_GATE_MAX_CONTENT_BYTES,
    { sources: Object.create(null), paths: [], limits: {} });
  if ("failure" in capture) return { status: "unavailable", failure: capture.failure };
  try { return parseBaseline(JSON.parse(capture.bytes.toString("utf8"))); }
  catch { return { status: "invalid", failure: "baseline is not valid JSON" }; }
}
