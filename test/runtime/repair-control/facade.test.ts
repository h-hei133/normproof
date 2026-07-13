import { describe, expect, it } from "vitest";
import * as repairControl from "../../../src/runtime/repair-control/index.js";
import * as store from "../../../src/runtime/repair-control/store.js";

describe("repair control stable facade", () => {
  it("exposes only complete initialization, transition commit, and restoration operations", () => {
    expect(Object.keys(store).sort()).toEqual([
      "commitRepairControlTransition",
      "initializeRepairControlLoop",
      "restoreRepairControlLoop"
    ]);
    for (const partialOperation of [
      "storeRepairControlLoopDefinition",
      "storeRepairControlInitialRoundRecord",
      "storeRepairControlCommittedHead",
      "storeRepairControlRoundRecord",
      "storeRepairControlTransitionRecord"
    ]) {
      expect(repairControl).not.toHaveProperty(partialOperation);
    }
  });
});
