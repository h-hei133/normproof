import { describe, expect, it } from "vitest";
import { buildRunInputs } from "../../src/core/run-inputs/index.js";

describe("run inputs construction", () => {
  it("preserves caller evidence insertion order for mutable inputs", () => {
    const result = buildRunInputs({
      runId: "run_order_one",
      taskText: "Preserve canonical check-run behavior.",
      evidences: {
        zeta: {
          id: "zeta",
          path: "evidence/zeta.txt",
          present: true,
          byteSize: 1,
          contentLoaded: false
        },
        alpha: {
          id: "alpha",
          path: "evidence/alpha.txt",
          present: true,
          byteSize: 1,
          contentLoaded: false
        }
      }
    });

    expect(Object.keys(result.evidences ?? {})).toEqual(["zeta", "alpha"]);
  });
});
