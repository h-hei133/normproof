import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);

describe("repair-plan CLI", () => {
  it("writes repair-plan.json for a failed run without changing verdict.json", async () => {
    const runDir = await mkdtemp(join(tmpdir(), "normproof-repair-plan-"));

    await cp(resolve("test", "fixtures", "v0.8.2", "failed-multi-command"), runDir, {
      recursive: true
    });

    const verdictBefore = await readFile(join(runDir, "verdict.json"), "utf8");
    const ledgerBefore = await readFile(join(runDir, "ledger.json"), "utf8");
    const { stdout } = await execFileAsync(
      process.execPath,
      ["--import", "tsx", "src/adapters/pi-shadow/cli/repair-plan.ts", runDir],
      {
        cwd: resolve(".")
      }
    );
    const repairPlan = JSON.parse(await readFile(join(runDir, "repair-plan.json"), "utf8")) as {
      sourceVerdict?: string;
      summary?: { itemCount?: number };
      items?: Array<{ gapType?: string; forbiddenShortcuts?: string[] }>;
    };

    expect(stdout).toContain("\"repairPlanPath\"");
    expect(await readFile(join(runDir, "verdict.json"), "utf8")).toBe(verdictBefore);
    expect(await readFile(join(runDir, "ledger.json"), "utf8")).toBe(ledgerBefore);
    await expect(readFile(join(runDir, "report.md"), "utf8")).resolves.toContain("## Repair Plan");
    expect(repairPlan.sourceVerdict).toBe("failed");
    expect(repairPlan.summary?.itemCount).toBeGreaterThan(0);
    expect(repairPlan.items).toContainEqual(
      expect.objectContaining({
        gapType: "verification_failed",
        forbiddenShortcuts: expect.arrayContaining([
          "do not mark verification passed without exit code zero"
        ])
      })
    );
  });
});
