import { describe, expect, it } from "vitest";
import {
  isWithinRoot,
  resolveContainedRecordPath
} from "../../../src/runtime/run-records/record-paths.js";

describe("run-record paths", () => {
  it("resolves contained paths and rejects path escape", () => {
    expect(resolveContainedRecordPath("/tmp/run", "gate", "gate_a.json")).toBe(
      "/tmp/run/gate/gate_a.json"
    );
    expect(isWithinRoot("/tmp/run", "/tmp/run/gate/gate_a.json")).toBe(true);
    expect(() => resolveContainedRecordPath("/tmp/run", "..", "outside.json")).toThrow(
      /escapes root/
    );
  });
});
