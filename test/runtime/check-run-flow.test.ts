import { describe, expect, it } from "vitest";
import { runCheckFlow, type CheckRunRuntimeInputs } from "../../src/runtime/check-run.js";
import type { EvidenceContentReader } from "../../src/contracts/base/types.js";
import { fsEvidenceReader } from "../../src/adapters/pi-shadow/check/check-run.js";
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

  it("trace includes completion event before writing run-trace.jsonl", async () => {
    const writtenFiles = new Map<string, string>();
    const artifactWriter = async (relativePath: string, content: string): Promise<void> => {
      writtenFiles.set(relativePath, content);
    };

    const inputs = {
      runId: "trace-test",
      taskText: "Test trace completion event",
      taskAllowsMutation: false,
      evidences: {},
      manifestText: JSON.stringify({
        version: "0.5",
        taskId: "trace-test",
        normProfile: "software-completion-v0",
        mode: "no-mutation",
        allowsMutation: false,
        goal: "Test trace completion event",
        workspace: ".",
        verification: { required: false, commands: [] }
      }),
      reader: dummyReader,
      artifactWriter,
      logger
    };

    const result = await runCheckFlow(inputs);
    const traceContent = writtenFiles.get("evidence/run-trace.jsonl");

    expect(traceContent).toBeDefined();
    expect(traceContent).toContain("Check-run evaluation completed");
    expect(traceContent).toContain(result.verdict.status);
  });

  it("trace omits raw evidence text like final answer, git diff, and verification command", async () => {
    const writtenFiles = new Map<string, string>();
    const artifactWriter = async (relativePath: string, content: string): Promise<void> => {
      writtenFiles.set(relativePath, content);
    };

    const finalAnswerText = "This is sensitive final answer content that should not be in trace";
    const gitDiffText = "diff --git a/secret.txt b/secret.txt\n@@ -1 +1 @@\n-old\n+new";
    const verificationCommandText = "npm run trace-command-fixture";
    const readEvidenceIds: string[] = [];

    const reader: EvidenceContentReader = async (pointer) => {
      readEvidenceIds.push(pointer.id);
      if (pointer.id === "host_final_answer") {
        return { content: finalAnswerText };
      }
      if (pointer.id === "git_diff") {
        return { content: gitDiffText };
      }
      if (pointer.id === "verification_command") {
        return { content: verificationCommandText };
      }
      if (pointer.id === "verification_exit_code") {
        return { content: "0" };
      }
      return { content: "" };
    };

    const inputs: CheckRunRuntimeInputs = {
      runId: "trace-safety-test",
      taskText: "Test trace safety",
      taskAllowsMutation: false,
      evidences: {
        host_final_answer: { id: "host_final_answer", path: "evidence/pi-final-answer.md", present: true, byteSize: 100, contentLoaded: false },
        git_diff: { id: "git_diff", path: "evidence/git_diff.txt", present: true, byteSize: 100, contentLoaded: false },
        verification_command: {
          id: "verification_command",
          path: "evidence/verification_command.txt",
          present: true,
          byteSize: verificationCommandText.length,
          contentLoaded: false
        },
        verification_exit_code: { id: "verification_exit_code", path: "evidence/verification_exit_code.txt", present: true, byteSize: 2, contentLoaded: false }
      },
      manifestText: JSON.stringify({
        version: "0.5",
        taskId: "trace-safety-test",
        normProfile: "software-completion-v0",
        mode: "read_only",
        allowsMutation: false,
        goal: "Test trace safety",
        workspace: ".",
        verification: { required: false, commands: [] }
      }),
      reader,
      artifactWriter,
      logger
    };

    await runCheckFlow(inputs);

    const traceContent = writtenFiles.get("evidence/run-trace.jsonl");
    expect(traceContent).toBeDefined();

    // Final answer text should NOT be in trace
    expect(traceContent).not.toContain(finalAnswerText);

    // Git diff text should NOT be in trace
    expect(traceContent).not.toContain(gitDiffText);

    // Verification command text should NOT be in trace
    expect(traceContent).not.toContain(verificationCommandText);

    expect(readEvidenceIds).not.toContain("verification_command");
    expect(readEvidenceIds).not.toContain("verification_exit_code");

    // But trace should still contain completion event
    expect(traceContent).toContain("Check-run evaluation completed");
  });

  it("runtime parses run-metadata and repair-plan once, reuses results", async () => {
    const writtenFiles = new Map<string, string>();
    const artifactWriter = async (relativePath: string, content: string): Promise<void> => {
      writtenFiles.set(relativePath, content);
    };

    const manifestText = JSON.stringify({
      version: "0.5",
      taskId: "parse-once-test",
      runId: "parse-once-test",
      goal: "Test parse once",
      mode: "read_only",
      allowsMutation: false,
      workspace: "/test/workspace",
      verification: { required: false, commands: [] }
    });

    const repairPlan = JSON.stringify({
      items: []
    });

    const inputs = {
      runId: "parse-once-test",
      taskText: "Test parse once",
      taskAllowsMutation: false,
      evidences: {},
      manifestText,
      repairPlanText: repairPlan,
      reader: dummyReader,
      artifactWriter,
      logger
    };

    const result = await runCheckFlow(inputs);

    // Verify the ledger uses the parsed metadata
    expect(result.ledger).toBeDefined();
    expect(result.ledger.manifest).toBeDefined();
    expect(result.ledger.manifest?.taskId).toBe("parse-once-test");

    // Verify the report includes repair plan section
    const reportContent = writtenFiles.get("report.md");
    expect(reportContent).toBeDefined();
    expect(reportContent).toContain("## Repair Plan");
  });

  it("schema contract validation metadata reflects actual validation results", async () => {
    const writtenFiles = new Map<string, string>();
    const artifactWriter = async (relativePath: string, content: string): Promise<void> => {
      writtenFiles.set(relativePath, content);
    };

    const inputs = {
      runId: "validation-pass-test",
      taskText: "Test validation metadata",
      taskAllowsMutation: false,
      evidences: {},
      manifestText: JSON.stringify({
        version: "0.5",
        taskId: "validation-pass-test",
        normProfile: "software-completion-v0",
        mode: "no-mutation",
        allowsMutation: false,
        goal: "Test validation metadata",
        workspace: ".",
        verification: { required: false, commands: [] }
      }),
      reader: dummyReader,
      artifactWriter,
      logger
    };

    const result = await runCheckFlow(inputs);

    expect(result.ledger).toBeDefined();
    expect(result.ledger.schemaContracts).toBeDefined();

    // Find ledger validation result - should pass because runtime builds valid ledger
    const ledgerValidation = result.ledger.schemaContracts.validationResults.find(
      (r) => r.artifactPath === "ledger.json"
    );

    expect(ledgerValidation).toBeDefined();
    expect(ledgerValidation?.status).toBe("pass");

    // Verify contract metadata is present
    expect(result.ledger.schemaContracts.version).toBeDefined();
    expect(result.ledger.schemaContracts.ledger).toBeDefined();
  });
});
