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
  verdict
} from "../fixtures/project-development-feedback/self-development-workflow-command.js";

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
