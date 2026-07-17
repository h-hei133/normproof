import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { ControlActionResult } from "../../../src/adapters/cli-supervisor/control-actions.js";
import type { RepairControlActionResult } from "../../../src/adapters/cli-supervisor/repair-control/action.js";

type AssertFalse<T extends false> = T;
type MismatchedManualResult = {
  operation: "start";
  output: "completed";
  result: Extract<RepairControlActionResult, { operation: "stop" }>;
};
type ManualResultPairingIsClosed = AssertFalse<
  MismatchedManualResult extends ControlActionResult ? true : false
>;
const manualResultPairingIsClosed: ManualResultPairingIsClosed = false;

const COMMAND_MODEL = "src/adapters/cli-supervisor/command/command-model.ts";
const CONTROL_ACTIONS = "src/adapters/cli-supervisor/control-actions.ts";
const REPAIR_CONTROL_FILES = [
  "src/adapters/cli-supervisor/repair-control/action.ts",
  "src/adapters/cli-supervisor/repair-control/execution.ts",
  "src/adapters/cli-supervisor/repair-control/driver.ts"
] as const;

describe("typed repair-control boundary", () => {
  it("keeps each manual operation paired with its matching result type", () => {
    expect(manualResultPairingIsClosed).toBe(false);
  });

  it("never converts typed operations back into raw control input", async () => {
    const [model, actions, ...repairControl] = await Promise.all(
      [COMMAND_MODEL, CONTROL_ACTIONS, ...REPAIR_CONTROL_FILES].map((path) => readFile(path, "utf8"))
    );

    expect(model).not.toContain("operationControlInput");
    expect(actions).not.toContain("operationControlInput");
    for (const source of repairControl) {
      expect(source).not.toContain("ControlInputClass");
      expect(source).not.toMatch(/\.control\.(?:command|args)/);
    }
  });
});
