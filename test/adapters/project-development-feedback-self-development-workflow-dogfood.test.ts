import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

import type { RunInputs } from "../../src/contracts/base/types.js";
import type { ControlledProofReevaluationResult } from "../../src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/index.js";
import type { SelfDevelopmentWorkflowCommandResult } from "../../src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/index.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import type { EvaluatedCompiledRun } from "../../src/engine/proof/norm-engine.js";
import {
  runProjectDevelopmentSelfDevelopmentWorkflowCommand,
  runProjectDevelopmentSelfDevelopmentWorkflowCommandText
} from "../../src/adapters/project-development-feedback/self-development-workflow-command/index.js";
import {
  PACKAGE_PATH,
  SOURCE_PATH,
  admissionPayload,
  baselineRunInputs,
  commandInput,
  compiled,
  intakePayload,
  ledger,
  preparePayload,
  reevaluationPayload,
  task,
  verdict
} from "../fixtures/project-development-feedback/self-development-workflow-command.js";

function assertLockedBoundary(result: SelfDevelopmentWorkflowCommandResult): void {
  expect(result.noArtifactWrite).toBe(true);
  expect(result.currentBehaviorUnchanged).toBe(true);
  expect(result.proofSurfaceBehaviorUnchanged).toBe(true);
  expect(result.proofBoundary.publicCommandOnly).toBe(true);
  expect(result.proofBoundary.stepModeOnly).toBe(true);
  expect(result.proofBoundary.proofEvidence).toBe(false);
  expect(result.proofBoundary.canExecuteAgent).toBe(false);
  expect(result.proofBoundary.canExecuteCommand).toBe(false);
  expect(result.proofBoundary.canPatchLedger).toBe(false);
  expect(result.proofBoundary.canWriteLedger).toBe(false);
  expect(result.proofBoundary.canWriteVerdict).toBe(false);
  expect(result.proofBoundary.canWriteProofArtifacts).toBe(false);
  expect(result.proofBoundary.canCloseObligationsByCommand).toBe(false);
  expect(result.proofBoundary.canMutateBaselineRunInputs).toBe(false);
  expect(result.proofBoundary.canValidateCommandOutput).toBe(false);
  expect(result.proofBoundary.canValidateDiff).toBe(false);
  expect(result.proofBoundary.canInvokeContinuousIntegration).toBe(false);
  expect(result.proofBoundary.rawContentIncluded).toBe(false);
  expect(result.proofBoundary.rawContentAllowed).toBe(false);
}

describe("project-development self-development workflow dogfood", () => {
  it("runs the v1 self-development workflow through explicit command modes", async () => {
    const preparedText = await runProjectDevelopmentSelfDevelopmentWorkflowCommandText(
      JSON.stringify(commandInput("prepare_agent_work", preparePayload()))
    );
    const prepared = JSON.parse(preparedText) as SelfDevelopmentWorkflowCommandResult;
    const packet = prepared.resultPayload.agentWorkPacket as Record<string, unknown>;
    const promptProjection = prepared.resultPayload.promptProjection as Record<string, unknown>;

    const reconciled = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(
      commandInput("intake_agent_result", intakePayload(packet, promptProjection))
    );
    const admitted = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(
      commandInput("admit_evidence", admissionPayload(
        reconciled.resultPayload.agentResultIntake as Record<string, unknown>,
        reconciled.resultPayload.postWorkReconciliationResult as Record<string, unknown>
      ))
    );

    const baseline = baselineRunInputs();
    const baselineSnapshot = JSON.stringify(baseline);
    const proofPayload = reevaluationPayload(admitted.resultPayload.admissionSet as Record<string, unknown>, baseline);
    const blocked = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("reevaluate_proof", proofPayload));
    const proofInputs: RunInputs[] = [];
    let ledgerCalls = 0;
    const reevaluated = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("reevaluate_proof", proofPayload), {
      proofRuntime: {
        reader: async () => ({ content: null, error: "not_loaded" }),
        evaluateProof: async (inputs): Promise<EvaluatedCompiledRun> => {
          proofInputs.push(inputs);
          const hasProjectedEvidence = inputs.evidences?.evidence_typecheck !== undefined;
          return {
            verdict: hasProjectedEvidence ? verdict("proven", "satisfied") : verdict("not_proven", "missing"),
            compiledObligations: compiled()
          };
        },
        buildLedger: async (): Promise<ProofObligationLedger> => {
          ledgerCalls += 1;
          return ledger();
        }
      }
    });
    const preview = reevaluated.resultPayload.controlledProofReevaluationResult as ControlledProofReevaluationResult;

    expect(preparedText).toBe(`${JSON.stringify(prepared, null, 2)}\n`);
    expect([prepared.status, reconciled.status, admitted.status, blocked.status, reevaluated.status]).toEqual([
      "prepared",
      "reconciled",
      "admitted",
      "blocked",
      "reevaluated"
    ]);
    expect(blocked.blockedReasonIds).toContain("proof_runtime_helpers_missing");
    expect(preview.status).toBe("integrated");
    expect(preview.delta).toMatchObject({
      verdictChanged: true,
      newlySatisfiedObligationIds: ["verification_passed"],
      newlyBoundEvidenceIds: ["evidence_typecheck"]
    });
    expect(proofInputs).toHaveLength(2);
    expect(proofInputs[0]).toEqual(baseline);
    expect(proofInputs[1]?.evidences?.evidence_typecheck).toMatchObject({ id: "evidence_typecheck", present: true });
    expect(ledgerCalls).toBe(2);
    expect(JSON.stringify(baseline)).toBe(baselineSnapshot);

    for (const result of [prepared, reconciled, admitted, blocked, reevaluated]) {
      assertLockedBoundary(result);
    }
  });

  it("keeps public script and adapter imports inside v1 limits", async () => {
    const packageJson = JSON.parse(await readFile(PACKAGE_PATH, "utf8")) as { scripts: Record<string, string> };
    const source = await readFile(SOURCE_PATH, "utf8");
    const importTargets = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]).sort();
    const projectDevelopmentScripts = Object.keys(packageJson.scripts)
      .filter((scriptName) => scriptName.startsWith("project-development:"))
      .sort();

    expect(packageJson.scripts["project-development:self-dev"]).toBe("tsx src/adapters/project-development-feedback/self-development-workflow-command/index.ts");
    expect(projectDevelopmentScripts).toEqual(["project-development:guarded-loop", "project-development:self-dev"]);
    expect(source).not.toMatch(/\bwriteFile\b|\bappendFile\b|createWriteStream/);
    expect(source).not.toMatch(/\bspawn\b|\bexec\b|child_process/);
    expect(source).not.toMatch(/verdict\.json|ledger\.json/);
    expect(source).not.toContain("canPatchLedger: true");
    expect(source).not.toContain("canWriteLedger: true");
    expect(source).not.toContain("canWriteProofArtifacts: true");
    expect(source).not.toContain("canCloseObligationsByCommand: true");
    expect(source).not.toContain("canExecuteAgent: true");
    expect(source).not.toContain("canExecuteCommand: true");
    expect(source).not.toContain("canValidateCommandOutput: true");
    expect(source).not.toContain("canValidateDiff: true");
    expect(source).not.toContain("canInvokeContinuousIntegration: true");
    expect(importTargets.some((target) => /child_process|continuous-integration|ci-runner|github-actions|proof-artifact|ledger-patch/.test(target))).toBe(false);
  });
});
