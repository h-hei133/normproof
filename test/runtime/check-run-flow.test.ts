import { describe, expect, it } from "vitest";
import { runCheckFlow } from "../../src/runtime/check-run.js";
import type { EvidenceContentReader } from "../../src/contracts/types.js";
import { fsEvidenceReader } from "../../src/adapters/pi-shadow/check-run.js";
import { logger } from "../../src/utils/event-logger.js";
const dummyReader: EvidenceContentReader = async () => {
  return { content: "" };
};

describe("runtime check-run flow", () => {
  it("executes the check-run flow and calls artifactWriter for all outputs", async () => {
    const writtenFiles = new Map<string, string>();
    const artifactWriter = async (relativePath: string, content: string): Promise<void> => {
      writtenFiles.set(relativePath, content);
    };

    const inputs = {
      runId: "runtime-test-run",
      taskText: "Original user task text.",
      taskAllowsMutation: true,
      evidences: {
        host_final_answer: {
          id: "host_final_answer",
          path: "evidence/pi-final-answer.md",
          present: true,
          byteSize: 10,
          contentLoaded: false
        }
      },
      manifestText: JSON.stringify({
        version: "0.5",
        taskId: "runtime-test-run",
        normProfile: "software-completion-v0",
        mode: "controlled_mutation",
        allowsMutation: true,
        goal: "Original user task text.",
        workspace: ".",
        verification: { required: false, commands: [] }
      }),
      reader: dummyReader,
      artifactWriter,
      logger
    };

    const result = await runCheckFlow(inputs);

    // Verify it returns verdict, ledger, enforcement, and openObligationsSummary
    expect(result.verdict).toBeDefined();
    expect(result.ledger).toBeDefined();
    expect(result.enforcement).toBeDefined();
    expect(result.openObligationsSummary).toBeDefined();

    // Verify it writes the 5 output files and the trace file
    expect(writtenFiles.has("verdict.json")).toBe(true);
    expect(writtenFiles.has("ledger.json")).toBe(true);
    expect(writtenFiles.has("enforcement.json")).toBe(true);
    expect(writtenFiles.has("open-obligations-summary.json")).toBe(true);
    expect(writtenFiles.has("report.md")).toBe(true);
    expect(writtenFiles.has("evidence/run-trace.jsonl")).toBe(true);

    // Verify verdict status is not_proven
    expect(result.verdict.status).toBe("not_proven");
  });

  it("pi-shadow adapter delegates flow execution to runtime and keeps filesystem reader containment behavior", async () => {
    const reader = fsEvidenceReader("/tmp");

    // Check that reading a path outside the run directory is blocked by containment check
    const outsideResult = await reader({
      id: "test",
      path: "/etc/passwd",
      present: true,
      byteSize: 10,
      contentLoaded: false
    });
    expect(outsideResult.content).toBeNull();
    expect(outsideResult.error).toContain("Access denied");
  });
});
