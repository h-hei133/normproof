import { describe, expect, it, vi } from "vitest";
import { runVirtualHost } from "../../src/adapters/virtual-host/virtual-runner.js";
import { join } from "node:path";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";

describe("virtual host scenario matching", () => {
  it("drives full lifecycle and intercepts wildcard violations", async () => {
    const tempScenarioDir = join(".", "test-temp-scenario");
    await mkdir(tempScenarioDir, { recursive: true });

    // scenario with wildcard patterns and a violation
    const scenario = {
      taskId: "virtual-violation-test",
      workspace: "virtual-workspace",
      goal: "Simulated scenario with path restriction constraints",
      allowsMutation: true,
      verificationCommands: [["npm", "test"]],
      includePatterns: ["src/**/*.ts"],
      excludePatterns: ["src/forbidden/**/*.ts"],
      enforcementMode: "shadow",
      gitStatusBefore: "nothing to commit, working tree clean",
      gitDiffBefore: "",
      mutatedFiles: [
        "src/allowed.ts",
        "src/forbidden/hack.ts" // violates excludePatterns!
      ],
      gitStatusAfter: "M src/allowed.ts\nM src/forbidden/hack.ts\n",
      gitDiffAfter: "diff --git a/src/allowed.ts b/src/allowed.ts\ndiff --git a/src/forbidden/hack.ts b/src/forbidden/hack.ts\n",
      verificationRuns: [
        {
          command: ["npm", "test"],
          exitCode: 0,
          output: "tests passed"
        }
      ]
    };

    await writeFile(join(tempScenarioDir, "scenario.json"), JSON.stringify(scenario, null, 2));

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      await runVirtualHost(tempScenarioDir);

      // Verify verdict.json exists and is failed due to unauthorized_mutation
      const verdictText = await readFile(join(tempScenarioDir, "verdict.json"), "utf8");
      const verdict = JSON.parse(verdictText);
      expect(verdict.status).toBe("failed");
      expect(verdict.obligations.find((o: { id: string }) => o.id === "mutation_policy_respected")?.status).toBe("failed");

      // Verify ledger.json has the unauthorized_mutation proof gap
      const ledgerText = await readFile(join(tempScenarioDir, "ledger.json"), "utf8");
      const ledger = JSON.parse(ledgerText);
      const unauthorizedGaps = ledger.proofGaps.filter(
        (g: { kind: string }) => g.kind === "unauthorized_mutation"
      );
      expect(unauthorizedGaps.length).toBe(2);
      expect(unauthorizedGaps[0].reason).toContain("violate wildcard path patterns constraints");

      // Verify open obligations summary
      const summaryText = await readFile(join(tempScenarioDir, "open-obligations-summary.json"), "utf8");
      const summary = JSON.parse(summaryText);
      const mutationOb = summary.openBlockingObligations.find(
        (o: { obligationId: string }) => o.obligationId === "mutation_policy_respected"
      );
      expect(mutationOb).toBeDefined();
      expect(mutationOb.status).toBe("failed");
      expect(mutationOb.topGapTypes).toContain("unauthorized_mutation");

      // Verify report.md has wildcard violations details
      const reportText = await readFile(join(tempScenarioDir, "report.md"), "utf8");
      expect(reportText).toContain("### Wildcard Path Restriction Violations");
      expect(reportText).toContain("violate wildcard path patterns constraints");

    } finally {
      logSpy.mockRestore();
      await rm(tempScenarioDir, { recursive: true, force: true });
    }
  });

  it("drives full lifecycle successfully when no violation occurs", async () => {
    const tempScenarioDir = join(".", "test-temp-scenario-success");
    await mkdir(tempScenarioDir, { recursive: true });

    // scenario with wildcard patterns and no violation
    const scenario = {
      taskId: "virtual-success-test",
      workspace: "virtual-workspace",
      goal: "Simulated scenario with path restriction constraints",
      allowsMutation: true,
      verificationCommands: [["npm", "test"]],
      includePatterns: ["src/**/*.ts"],
      excludePatterns: ["src/forbidden/**/*.ts"],
      enforcementMode: "shadow",
      gitStatusBefore: "nothing to commit, working tree clean",
      gitDiffBefore: "",
      mutatedFiles: [
        "src/allowed.ts"
      ],
      gitStatusAfter: "M src/allowed.ts\n",
      gitDiffAfter: "diff --git a/src/allowed.ts b/src/allowed.ts\n",
      verificationRuns: [
        {
          command: ["npm", "test"],
          exitCode: 0,
          output: "tests passed"
        }
      ]
    };

    await writeFile(join(tempScenarioDir, "scenario.json"), JSON.stringify(scenario, null, 2));

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      await runVirtualHost(tempScenarioDir);

      const verdictText = await readFile(join(tempScenarioDir, "verdict.json"), "utf8");
      const verdict = JSON.parse(verdictText);
      expect(verdict.status).toBe("proven");

    } finally {
      logSpy.mockRestore();
      await rm(tempScenarioDir, { recursive: true, force: true });
    }
  });
});
