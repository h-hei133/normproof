import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { writeRunArtifacts } from "../../src/adapters/pi-shadow/check/check-run.js";

describe("repair-plan report adapter projection", () => {
  it("shows a warning for invalid existing repair-plan.json without rewriting it", async () => {
    const runDir = await mkdtemp(join(tmpdir(), "normproof-invalid-repair-plan-"));
    const invalidRepairPlan = "{\"repairPlanVersion\":\"0.9\",\"items\":\"invalid\"}\n";

    await cp(resolve("test", "fixtures", "v0.8.2", "failed-multi-command"), runDir, {
      recursive: true
    });
    await writeFile(join(runDir, "repair-plan.json"), invalidRepairPlan, "utf8");

    await writeRunArtifacts(runDir, { generatedAt: "2026-06-11T00:00:00.000Z" });

    const report = await readFile(join(runDir, "report.md"), "utf8");
    expect(await readFile(join(runDir, "repair-plan.json"), "utf8")).toBe(invalidRepairPlan);
    expect(report).toContain("## Repair Plan");
    expect(report).toContain("repair-plan.json is invalid");
    expect(report).toContain("items must be an array.");
  });
});
