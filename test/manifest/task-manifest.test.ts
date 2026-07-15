import { describe, expect, it } from "vitest";
import { parseTaskManifest } from "../../src/manifest/task-manifest.js";

describe("task manifest", () => {
  it("parses a valid v0.5 task.json", async () => {
    const manifest = parseTaskManifest(
      JSON.stringify({
        version: "0.5",
        taskId: "dev-fix-001",
        mode: "software-dev",
        goal: "Fix add bug and verify with npm test",
        workspace: "../fixture",
        allowsMutation: true,
        enforcementMode: "advisory",
        verification: {
          required: true,
          commands: [["npm", "test"]]
        },
        constraints: {
          allowedPaths: ["src/**", "test/**"],
          forbiddenPaths: ["node_modules/**", "package-lock.json"]
        }
      }),
      "task.json"
    );

    expect(manifest.taskId).toBe("dev-fix-001");
    expect(manifest.mode).toBe("software-dev");
    expect(manifest.enforcementMode).toBe("advisory");
    expect(manifest.allowsMutation).toBe(true);
    expect(manifest.verification.commands).toEqual([["npm", "test"]]);
    expect(manifest.constraints?.forbiddenPaths).toContain("node_modules/**");
    expect(manifest).not.toHaveProperty("repairControl");
  });

  it("parses an optional repair control policy without changing the schema identifier", () => {
    const repairControl = {
      maximumRounds: 3,
      maximumElapsedMs: 60_000,
      maximumVerificationDurationMs: 20_000,
      maximumRepeatedGateDecisions: 2,
      maximumConsecutiveNoProgressRounds: 2,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "before_repair"
    } as const;

    const manifest = parseTaskManifest(
      JSON.stringify({
        version: "0.5",
        taskId: "repair-control-policy",
        mode: "software-dev",
        goal: "Exercise repair control policy input.",
        workspace: ".",
        allowsMutation: true,
        verification: { required: true, commands: [["npm", "test"]] },
        repairControl
      })
    );

    expect(manifest.version).toBe("0.5");
    expect(manifest.repairControl).toEqual(repairControl);
  });

  it("rejects invalid enforcement mode without overloading task mode", async () => {
    expect(() =>
      parseTaskManifest(
        JSON.stringify({
          version: "0.5",
          taskId: "bad-enforcement",
          mode: "software-dev",
          enforcementMode: "strict",
          goal: "Invalid enforcement mode.",
          workspace: "../fixture",
          allowsMutation: true,
          verification: {
            required: true,
            commands: [["npm", "test"]]
          }
        }),
        "task.json"
      )
    ).toThrow(/task\.json: enforcementMode must be shadow, advisory, or blocking/);
  });

  it("rejects invalid task.json with a useful error", async () => {
    expect(() =>
      parseTaskManifest(
        JSON.stringify({
          version: "0.5",
          taskId: "bad",
          mode: "software-dev",
          goal: "Missing workspace and invalid command",
          allowsMutation: true,
          verification: {
            required: true,
            commands: [["npm", 42]]
          }
        }),
        "task.json"
      )
    ).toThrow(/task\.json: workspace must be a non-empty string/);
  });
});
