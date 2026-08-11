import { describe, expect, it } from "vitest";
import {
  validateInitInput,
  validateInitOutput,
  validateCaptureBeforeInput,
  validateCaptureBeforeOutput,
  validateCaptureAfterInput,
  validateCaptureAfterOutput,
  validateVerifyInput,
  validateVerifyOutput,
  validateCheckInput,
  validateCheckOutput,
  validateAsyncVerifyInput,
  validateAsyncVerifyOutput,
  validateAsyncCheckInput,
  validateAsyncCheckOutput,
  validateEventStreamMessage,
  readEvidenceContent,
  readEvidenceContentTyped
} from "../../src/contracts/base/interface-contracts.js";
import { validateInterfacePayload } from "../../src/contracts/artifacts/artifact-contracts.js";

describe("interface contracts validators", () => {
  it("preserves immutable evidence pointers during transient content reads", async () => {
    const pointer = Object.freeze({
      id: "verification_output",
      path: "verification/output.txt",
      present: true,
      byteSize: 5,
      contentLoaded: false
    });
    const inputs = Object.freeze({
      runId: "run_immutable_read",
      taskText: "Read without mutating the pointer.",
      evidences: Object.freeze({ verification_output: pointer })
    });

    expect(await readEvidenceContentTyped(
      inputs,
      "verification_output",
      async () => ({ content: "proof" }),
      "immutable_read"
    )).toEqual({ status: "loaded", content: "proof" });
    expect(await readEvidenceContentTyped(
      inputs,
      "verification_output",
      async () => ({ content: null, error: "hash_mismatch" }),
      "immutable_read"
    )).toEqual({ status: "unreadable", error: "hash_mismatch" });
    expect(pointer).toEqual({
      id: "verification_output",
      path: "verification/output.txt",
      present: true,
      byteSize: 5,
      contentLoaded: false
    });
  });

  it("preserves mutable evidence read annotations for proof-gap derivation", async () => {
    const pointer = {
      id: "verification_output",
      path: "verification/output.txt",
      present: true,
      byteSize: 5,
      contentLoaded: false
    };
    const inputs = {
      runId: "run_mutable_read",
      taskText: "Preserve unreadable evidence causes.",
      evidences: { verification_output: pointer }
    };

    expect(await readEvidenceContentTyped(
      inputs,
      "verification_output",
      async () => ({ content: null, error: "evidence_hash_mismatch" }),
      "mutable_read"
    )).toEqual({ status: "unreadable", error: "evidence_hash_mismatch" });
    expect(pointer).toMatchObject({
      contentLoaded: true,
      error: "evidence_hash_mismatch"
    });

    const readable = { ...pointer, contentLoaded: false, error: undefined };
    expect(await readEvidenceContent(
      { ...inputs, evidences: { verification_output: readable } },
      "verification_output",
      async () => ({ content: "proof" }),
      "mutable_read"
    )).toBe("proof");
    expect(readable.contentLoaded).toBe(true);
  });

  it("validates init payloads correctly", async () => {
    const validInitInput = {
      taskId: "test-task",
      workspace: "/path/to/workspace",
      goal: "Test goal",
      allowsMutation: true,
      includePatterns: ["src/**/*.ts"],
      excludePatterns: ["test/**/*.ts"]
    };

    const parsedInput = validateInitInput(validInitInput);
    expect(parsedInput.taskId).toBe("test-task");
    expect(parsedInput.includePatterns).toEqual(["src/**/*.ts"]);

    const validInitOutput = {
      manifest: {
        version: "0.5" as const,
        taskId: "test-task",
        mode: "software-dev" as const,
        goal: "Test goal",
        workspace: "/path/to/workspace",
        allowsMutation: true,
        verification: { required: false, commands: [] }
      }
    };
    expect(validateInitOutput(validInitOutput).manifest.taskId).toBe("test-task");

    expect(() => validateInitInput({ taskId: "" })).toThrow();

    // Schema validator check
    const validation = validateInterfacePayload(validInitInput, "initInput");
    expect(validation.status).toBe("pass");
    expect(validation.errors).toEqual([]);
  });

  it("validates captureBefore payloads correctly", async () => {
    const validBeforeInput = { workspace: "/path/to/workspace" };
    expect(validateCaptureBeforeInput(validBeforeInput).workspace).toBe("/path/to/workspace");

    const validBeforeOutput = {
      gitStatusBefore: "nothing to commit",
      gitDiffBefore: "some diff"
    };
    expect(validateCaptureBeforeOutput(validBeforeOutput).gitStatusBefore).toBe("nothing to commit");
  });

  it("validates captureAfter payloads correctly", async () => {
    const validAfterInput = { workspace: "/path/to/workspace" };
    expect(validateCaptureAfterInput(validAfterInput).workspace).toBe("/path/to/workspace");

    const validAfterOutput = {
      gitStatusAfter: "modified files",
      gitDiffAfter: "some diff after",
      changedFiles: ["src/fix.ts"]
    };
    expect(validateCaptureAfterOutput(validAfterOutput).changedFiles).toEqual(["src/fix.ts"]);
  });

  it("validates verify payloads correctly", async () => {
    const validVerifyInput = { command: ["npm", "test"] };
    expect(validateVerifyInput(validVerifyInput).command).toEqual(["npm", "test"]);

    const validVerifyOutput = {
      command: ["npm", "test"],
      exitCode: 0,
      output: "All ok"
    };
    expect(validateVerifyOutput(validVerifyOutput).exitCode).toBe(0);
  });

  it("validates check payloads correctly", async () => {
    const validCheckInput = {
      inputs: {
        runId: "run-1",
        taskText: "goal",
        taskAllowsMutation: true,
        evidences: {}
      }
    };
    expect(validateCheckInput(validCheckInput).inputs.runId).toBe("run-1");

    const validCheckOutput = {
      verdict: {
        runId: "run-1",
        status: "proven" as const,
        obligations: [],
        evidence: [],
        summary: "all ok"
      },
      ledger: {
        version: "0.8" as const,
        runId: "run-1",
        generatedAt: "2026-06-11",
        schemaContracts: {
          version: "0.8.1",
          ledger: { artifactPath: "ledger.json", schemaId: "id", schemaVersion: "0.8", validationStatus: "pass" },
          validationResults: []
        },
        evidenceRegistry: { version: "0.8" as const, items: [], summary: { presentCount: 0, missingCount: 0, byAuthority: {} } },
        obligations: [],
        evidenceBindings: [],
        proofGaps: [],
        summary: { statusCounts: { satisfied: 0, open: 0, failed: 0, not_proven: 0, waived: 0 }, openCount: 0, failedCount: 0, proofGapCount: 0, obligationFirings: {} },
        derivation: { verdictStatus: "proven" as const, blockingProblemCount: 0, failedBlockingObligationCount: 0, missingBlockingObligationCount: 0, blockingProofGapCount: 0, failedBlockingProofGapCount: 0, summary: "ok", ledgerStatus: "satisfied" as const, inputVerdictStatus: "proven" as const }
      },
      enforcement: {
        enforcementVersion: "0.10" as const,
        runId: "run-1",
        mode: "shadow" as const,
        sourceVerdict: "proven" as const,
        wouldBlock: false,
        didBlock: false,
        exitCode: 0,
        reason: "ok",
        openBlockingObligationCount: 0,
        openBlockingObligations: [],
        proofGapSummary: [],
        repairPlanAvailable: false,
        createdAt: "2026-06-11"
      },
      summary: {
        summaryVersion: "0.10.1" as const,
        runId: "run-1",
        sourceVerdict: "proven" as const,
        enforcementMode: "shadow" as const,
        wouldBlock: false,
        didBlock: false,
        openBlockingObligationCount: 0,
        openBlockingObligations: [],
        topProofGaps: [],
        nextEvidenceNeeded: [],
        repairItemSummaries: [],
        artifactPaths: {},
        scopeHints: { capacityStatus: "healthy" as const, totalGapsCount: 0, totalObligationsCount: 0, totalRepairItemsCount: 0, isTruncated: false, message: "ok" },
        tokenBudgetHint: { estimatedCategory: "low" as const, recommendedLimit: 2000, contextSizeRecommendation: "ok" },
        createdAt: "2026-06-11"
      },
      report: "report body"
    };
    expect(validateCheckOutput(validCheckOutput).report).toBe("report body");
  });

  it("validates async verify, check, and event stream payloads correctly", async () => {
    const validAsyncVerifyInput = {
      taskId: "task-123",
      command: ["npm", "run", "test"],
      runDir: "/runs/1"
    };
    expect(validateAsyncVerifyInput(validAsyncVerifyInput).taskId).toBe("task-123");

    const validAsyncVerifyOutput = {
      taskId: "task-123",
      command: ["npm", "run", "test"],
      status: "completed" as const,
      exitCode: 0,
      output: "ok"
    };
    expect(validateAsyncVerifyOutput(validAsyncVerifyOutput).status).toBe("completed");

    const validAsyncCheckInput = {
      inputs: {
        runId: "run-1",
        taskText: "goal",
        taskAllowsMutation: true,
        evidences: {}
      }
    };
    expect(validateAsyncCheckInput(validAsyncCheckInput).inputs.runId).toBe("run-1");

    // Negative tests for forbidden fields in inputs
    const invalidCheckInput = {
      inputs: {
        runId: "run-1",
        taskText: "goal",
        finalAnswer: "done"
      }
    };
    expect(() => validateCheckInput(invalidCheckInput)).toThrow("forbidden field");
    expect(() => validateAsyncCheckInput(invalidCheckInput)).toThrow("forbidden field");

    const validAsyncCheckOutput = {
      runId: "run-1",
      status: "completed" as const,
      report: "ok"
    };
    expect(validateAsyncCheckOutput(validAsyncCheckOutput).status).toBe("completed");

    const validEvent = {
      timestamp: "2026-06-11T00:00:00.000Z",
      level: "info" as const,
      source: "check-run",
      message: "hello"
    };
    expect(validateEventStreamMessage(validEvent).source).toBe("check-run");
  });
});
