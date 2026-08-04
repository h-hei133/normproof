import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { runStableCommand } from "../../../src/adapters/cli-supervisor/stable-attach/entry.js";
import { deriveOperatorGuidance } from "../../../src/adapters/cli-supervisor/operator-guidance/projection.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

const statusGuidance = deriveOperatorGuidance(createSession({ agentCommand: ["agent"] }));

function stream() {
  const input = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  let output = "";
  let errors = "";
  stdout.on("data", (chunk) => { output += chunk.toString(); });
  stderr.on("data", (chunk) => { errors += chunk.toString(); });
  return { input, stdout, stderr, output: () => output, errors: () => errors };
}

describe("stable local control entry", () => {
  it("renders the same bounded result as human or JSON output without starting attach", async () => {
    const human = stream();
    let starts = 0;
    const response = {
      schema: "normproof.local-control.response" as const,
      status: "completed" as const,
      mutation: "not_started" as const,
      operation: "status",
      message: "normproof supervisor status\nstatus=attached",
      guidance: statusGuidance
    };
    expect(await runStableCommand({
      argv: ["control", "--manifest", "task.json", "--", "/np", "status"],
      cwd: "/workspace",
      io: human,
      manifestExists: async () => true,
      startAttach: async () => {
        starts += 1;
        throw new Error("attach must not start for control");
      },
      runControl: async () => response
    })).toBe(0);
    expect(starts).toBe(0);
    expect(human.output()).toContain("status=attached");

    const machine = stream();
    expect(await runStableCommand({
      argv: ["control", "--json", "--manifest", "task.json", "--", "/np", "status"],
      cwd: "/workspace",
      io: machine,
      manifestExists: async () => true,
      runControl: async () => response
    })).toBe(0);
    expect(JSON.parse(machine.output())).toEqual(response);
    expect(machine.errors()).toBe("");
  });
});
