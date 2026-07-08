import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import type { EvaluatedCompiledRun } from "../../src/engine/proof/norm-engine.js";
import { buildAgentPromptProjection } from "../../src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  buildPostWorkReconciliationResult,
  defaultAgentResultIntakePolicy
} from "../../src/contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import {
  main,
  runProjectDevelopmentSelfDevelopmentWorkflowCommand,
  runProjectDevelopmentSelfDevelopmentWorkflowCommandText
} from "../../src/adapters/project-development-feedback/self-development-workflow-command/index.js";
import {
  CREATED_AT,
  PACKAGE_PATH,
  SOURCE_PATH,
  admissionPayload,
  baselineRunInputs,
  commandInput,
  compiled,
  guardedOutput,
  intake,
  intakePayload,
  ledger,
  packet,
  preparePayload,
  reevaluationPayload,
  selected,
  task,
  verdict
} from "../fixtures/project-development-feedback/self-development-workflow-command.js";

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function localPreviewTask() {
  return {
    ...task(),
    verification: { required: true, commands: [["npm", "run", "typecheck"]] }
  };
}

function localPreviewCompiled() {
  return {
    profile: { id: "project_development_preview", version: "0.1.0" },
    obligations: [{
      id: "verification_passed_if_required",
      templateId: "verification_passed_if_required",
      title: "Verification passed",
      source: "norm-profile",
      type: "verification",
      severity: "blocking",
      status: "missing",
      reason: "Not evaluated.",
      requiredWhen: "task.verification.commands.length > 0",
      requiredEvidence: ["verification_command", "verification_output", "verification_exit_code"],
      evidenceRefs: [],
      requiredAuthority: "A0",
      profile: { id: "project_development_preview", version: "0.1.0" },
      closureId: "verification_passed"
    }],
    sourceSummary: { "norm-profile": 1 }
  };
}

function localPreviewInput(baseDir: string) {
  return {
    evidenceBaseDir: baseDir,
    compiledObligations: localPreviewCompiled(),
    task: localPreviewTask(),
    readerPolicy: {
      allowFileRead: true,
      maxFileBytes: 2048,
      allowedRelativePaths: [
        "verification-command.txt",
        "verification-output.txt",
        "verification-exit-code.txt"
      ]
    }
  };
}

function localAdmittedPointers() {
  const projection = {
    projectionKind: "metadata_only",
    mayConvertLater: true,
    mutatesRunInputs: false,
    writesVerdict: false,
    writesLedger: false,
    closesObligations: false,
    runsProofReevaluation: false
  };
  return [
    {
      admittedEvidencePointerId: "admitted_verification_command",
      targetEvidenceId: "verification_command",
      sourceSelectedReadItemId: "selected_verification_command",
      sourceEvidenceReturnId: "return_verification_command",
      normalizedPath: "verification-command.txt",
      authority: "A0",
      byteSize: 17,
      hashStrategy: "sha256",
      hashValue: sha256("npm run typecheck"),
      admissionReason: "accepted_observed_selected_read",
      runInputsProjection: projection
    },
    {
      admittedEvidencePointerId: "admitted_verification_output",
      targetEvidenceId: "verification_output",
      sourceSelectedReadItemId: "selected_verification_output",
      sourceEvidenceReturnId: "return_verification_output",
      normalizedPath: "verification-output.txt",
      authority: "A0",
      byteSize: 28,
      hashStrategy: "sha256",
      hashValue: sha256("LOCAL_OUTPUT_SHOULD_NOT_LEAK"),
      admissionReason: "accepted_observed_selected_read",
      runInputsProjection: projection
    },
    {
      admittedEvidencePointerId: "admitted_verification_exit_code",
      targetEvidenceId: "verification_exit_code",
      sourceSelectedReadItemId: "selected_verification_exit_code",
      sourceEvidenceReturnId: "return_verification_exit_code",
      normalizedPath: "verification-exit-code.txt",
      authority: "A0",
      byteSize: 1,
      hashStrategy: "sha256",
      hashValue: sha256("0"),
      admissionReason: "accepted_observed_selected_read",
      runInputsProjection: projection
    }
  ];
}

describe("project-development self-development workflow command adapter", () => {
  it("prepare_agent_work calls existing v0.94 and v0.95 surfaces", async () => {
    const output = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("prepare_agent_work", preparePayload()));

    expect(output.status).toBe("prepared");
    expect(output.resultPayload.runtimeAdmissionEnvelope).toMatchObject({ envelopeId: "runtime_envelope_a" });
    expect(output.resultPayload.agentWorkPacket).toMatchObject({ packetId: "agent_work_packet_a" });
    expect(output.resultPayload.promptProjection).toMatchObject({ packetId: "agent_work_packet_a" });
    expect(output.noArtifactWrite).toBe(true);
  });

  it("intake_agent_result calls existing v0.96 reconciliation surface", async () => {
    const currentPacket = packet();
    const output = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("intake_agent_result", intakePayload(
      currentPacket,
      buildAgentPromptProjection(currentPacket)
    )));

    expect(output.status).toBe("reconciled");
    expect(output.resultPayload.agentResultIntake).toMatchObject({ intakeId: "agent_result_intake_a" });
    expect(output.resultPayload.postWorkReconciliationResult).toMatchObject({ reconciliationId: "post_work_reconciliation_a" });
    expect(output.resultPayload.postWorkReconciliationAudit).toMatchObject({ status: "passed" });
  });

  it("admit_evidence calls existing v0.97 admission surface", async () => {
    const currentPacket = packet();
    const observed = selected();
    const currentIntake = intake(currentPacket, observed);
    const output = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("admit_evidence", admissionPayload(
      currentIntake,
      buildPostWorkReconciliationResult(defaultAgentResultIntakePolicy(), currentIntake, "post_work_reconciliation_a", CREATED_AT)
    )));

    expect(output.status).toBe("admitted");
    expect(output.resultPayload.admissionSet).toMatchObject({ admissionSetId: "admission_set_a", admissionDecision: "admitted" });
    expect(output.resultPayload.admissionAudit).toMatchObject({ status: "passed" });
  });

  it("reevaluate_proof blocks when explicit proof runtime inputs are missing and calls v0.98 when helpers are injected", async () => {
    const currentPacket = packet();
    const observed = selected();
    const currentIntake = intake(currentPacket, observed);
    const admissionOutput = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("admit_evidence", admissionPayload(
      currentIntake,
      buildPostWorkReconciliationResult(defaultAgentResultIntakePolicy(), currentIntake, "post_work_reconciliation_a", CREATED_AT)
    )));
    const payload = reevaluationPayload(admissionOutput.resultPayload.admissionSet, baselineRunInputs());
    const blocked = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("reevaluate_proof", payload));
    let proofCalls = 0;
    let ledgerCalls = 0;
    const reevaluated = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("reevaluate_proof", payload), {
      proofRuntime: {
        reader: async () => ({ content: null, error: "not_loaded" }),
        evaluateProof: async (inputs): Promise<EvaluatedCompiledRun> => {
          proofCalls += 1;
          const hasProjectedEvidence = inputs.evidences?.evidence_typecheck !== undefined;
          return { verdict: hasProjectedEvidence ? verdict("proven", "satisfied") : verdict("not_proven", "missing"), compiledObligations: compiled() };
        },
        buildLedger: async (): Promise<ProofObligationLedger> => {
          ledgerCalls += 1;
          return ledger();
        }
      }
    });

    expect(blocked.status).toBe("blocked");
    expect(blocked.blockedReasonIds).toContain("proof_runtime_helpers_missing");
    const preview = reevaluated.resultPayload.controlledProofReevaluationResult as { status: string };
    expect(reevaluated.status).toBe("reevaluated");
    expect(preview.status).toBe("integrated");
    expect(proofCalls).toBe(2);
    expect(ledgerCalls).toBe(2);
  });

  it("reevaluate_proof keeps injected helpers first even when local preview input is present", async () => {
    const admitted = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("admit_evidence", admissionPayload()));
    const payload = {
      ...reevaluationPayload(admitted.resultPayload.admissionSet),
      admissionSet: {
        ...(admitted.resultPayload.admissionSet as Record<string, unknown>),
        admittedEvidencePointers: localAdmittedPointers()
      },
      localPreviewInput: localPreviewInput("missing-local-preview-path")
    };
    let proofCalls = 0;
    let ledgerCalls = 0;

    const reevaluated = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("reevaluate_proof", payload), {
      proofRuntime: {
        reader: async () => ({ content: null, error: "injected_reader_used" }),
        evaluateProof: async (inputs): Promise<EvaluatedCompiledRun> => {
          proofCalls += 1;
          const hasProjectedEvidence = inputs.evidences?.verification_exit_code !== undefined;
          return { verdict: hasProjectedEvidence ? verdict("proven", "satisfied") : verdict("not_proven", "missing"), compiledObligations: compiled() };
        },
        buildLedger: async (): Promise<ProofObligationLedger> => {
          ledgerCalls += 1;
          return ledger();
        }
      }
    });

    expect(reevaluated.status).toBe("reevaluated");
    expect(proofCalls).toBe(2);
    expect(ledgerCalls).toBe(2);
  });

  it("reevaluate_proof uses explicit local preview input and keeps output metadata-only", async () => {
    const tmp = await mkdtemp("normproof-command-local-preview-");
    try {
      await writeFile(join(tmp, "verification-command.txt"), "npm run typecheck", "utf8");
      await writeFile(join(tmp, "verification-output.txt"), "LOCAL_OUTPUT_SHOULD_NOT_LEAK", "utf8");
      await writeFile(join(tmp, "verification-exit-code.txt"), "0", "utf8");
      const admitted = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("admit_evidence", admissionPayload()));
      const admissionSet = {
        ...(admitted.resultPayload.admissionSet as Record<string, unknown>),
        admittedEvidencePointers: localAdmittedPointers()
      };
      const baseline = baselineRunInputs();
      const baselineSnapshot = JSON.stringify(baseline);
      const payload = {
        admissionSet,
        baselineRunInputs: baseline,
        resultId: "controlled_result_a",
        augmentationId: "augmentation_a",
        localPreviewInput: localPreviewInput(tmp)
      };

      const text = await runProjectDevelopmentSelfDevelopmentWorkflowCommandText(JSON.stringify(commandInput("reevaluate_proof", payload)));
      const output = JSON.parse(text) as { status: string; resultPayload: Record<string, unknown> };
      const preview = output.resultPayload.controlledProofReevaluationResult as { status: string; delta: Record<string, unknown> };

      expect(output.status).toBe("reevaluated");
      expect(preview.status).toBe("integrated");
      expect(preview.delta).toMatchObject({
        verdictChanged: true,
        newlySatisfiedObligationIds: ["verification_passed"],
        newlyBoundEvidenceIds: ["verification_command", "verification_output", "verification_exit_code"]
      });
      expect(text).not.toContain("LOCAL_OUTPUT_SHOULD_NOT_LEAK");
      expect(JSON.stringify(baseline)).toBe(baselineSnapshot);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("returns deterministic JSON text and main reads one input path to stdout", async () => {
    const input = commandInput("prepare_agent_work", preparePayload());
    const text = await runProjectDevelopmentSelfDevelopmentWorkflowCommandText(JSON.stringify(input));
    const output = JSON.parse(text) as { commandId: string };
    const tmp = await mkdtemp(join(tmpdir(), "normproof-self-dev-"));
    const path = join(tmp, "input.json");
    const writes: string[] = [];
    const originalWrite = process.stdout.write;
    try {
      await writeFile(path, JSON.stringify(input), "utf8");
      process.stdout.write = ((chunk: string | Uint8Array) => {
        writes.push(String(chunk));
        return true;
      }) as typeof process.stdout.write;
      const code = await main([path]);
      expect(code).toBe(0);
    } finally {
      process.stdout.write = originalWrite;
      await rm(tmp, { recursive: true, force: true });
    }

    expect(text).toBe(JSON.stringify(output, null, 2) + "\n");
    expect(writes.join("")).toBe(text);
  });

  it("adds exactly one package script and keeps the adapter outside unsafe APIs", async () => {
    const packageJson = JSON.parse(await readFile(PACKAGE_PATH, "utf8")) as { scripts: Record<string, string> };
    const source = await readFile(SOURCE_PATH, "utf8");
    const importTargets = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);

    expect(packageJson.scripts["project-development:self-dev"]).toBe("tsx src/adapters/project-development-feedback/self-development-workflow-command/index.ts");
    expect(Object.keys(packageJson.scripts).filter((key) => key === "project-development:self-dev")).toHaveLength(1);
    expect(source).not.toMatch(/\bwriteFile\b|\bappendFile\b|createWriteStream/);
    expect(source).not.toMatch(/\bspawn\b|\bexec\b|child_process/);
    expect(source).not.toMatch(/verdict\.json|ledger\.json/);
    expect(source).not.toContain("canPatchLedger: true");
    expect(source).not.toContain("canWriteLedger: true");
    expect(source).not.toContain("canCloseObligationsByCommand: true");
    expect(source).not.toContain("canInvokeContinuousIntegration: true");
    expect(source).not.toContain("canValidateDiff: true");
    expect(importTargets.some((target) => /child_process|continuous-integration|ci-runner|github-actions/.test(target))).toBe(false);
    expect(resolve(SOURCE_PATH)).toContain("self-development-workflow-command");
  });
});
