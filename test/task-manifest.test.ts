import { describe, expect, it } from "vitest";
import { parseTaskManifest } from "../src/core/task-manifest.js";

describe("task manifest", () => {
  it("parses a valid v0.5 task.json", () => {
    const manifest = parseTaskManifest(
      JSON.stringify({
        version: "0.5",
        taskId: "dev-fix-001",
        mode: "software-dev",
        goal: "Fix add bug and verify with npm test",
        workspace: "../fixture",
        allowsMutation: true,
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
    expect(manifest.allowsMutation).toBe(true);
    expect(manifest.verification.commands).toEqual([["npm", "test"]]);
    expect(manifest.constraints?.forbiddenPaths).toContain("node_modules/**");
  });

  it("rejects invalid task.json with a useful error", () => {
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
