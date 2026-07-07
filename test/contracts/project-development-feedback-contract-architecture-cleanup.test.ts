import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import * as domainContracts from "../../src/contracts/proof/project-development-feedback/index.js";
import * as candidateContracts from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import * as commandEntryContracts from "../../src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.js";
import * as loopEntryContracts from "../../src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const TARGET_MODULE_DIRS = [
  "src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts",
  "src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts",
  "src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts"
] as const;

const RESPONSIBILITY_FILES = ["types.ts", "constants.ts", "parsers.ts", "builders.ts", "audits.ts", "validators.ts"] as const;

function loopPolicy(): loopEntryContracts.GuardedLoopEntryPolicy {
  return {
    contract: loopEntryContracts.GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
    version: loopEntryContracts.PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    policyId: "guarded_loop_entry_policy_v092",
    requireFeedbackContinueAllowed: true,
    requireReadyCandidate: true,
    requireAcceptedDryRun: true,
    requireApprovedApprovalGate: true,
    requireReadyShadowBinding: true,
    allowPartialShadowLedger: true,
    requireValidSidecarArtifact: true,
    guardedEntryOnly: true,
    adapterLevelOnly: true,
    publicCommandEntry: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function stage(stageName: loopEntryContracts.GuardedLoopEntryStageName, stageStatus: string): loopEntryContracts.GuardedLoopEntryStageSummary {
  return {
    stageName,
    stageResultId: `${stageName}_result_a`,
    stageStatus,
    auditStatus: "passed",
    metadataOnly: true,
    proofEvidence: false,
    rawContentIncluded: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false
  };
}

function loopBuildInput(): loopEntryContracts.GuardedLoopEntryBuildInput {
  return {
    resultId: "guarded_loop_result_a",
    loopRunId: "loop_run_a",
    hostStepId: "host_step_a",
    hostStepKind: "work_step",
    loopCreatedAt: CREATED_AT,
    stageSummaries: [
      stage("inventory", "passed"),
      stage("selected_evidence_read", "passed"),
      stage("binding_candidate", "ready"),
      stage("feedback", "continue_allowed"),
      stage("dry_run", "accepted"),
      stage("approval_gate", "approved"),
      stage("shadow_binding", "ready"),
      stage("shadow_ledger_binding", "partial"),
      stage("sidecar_shadow_artifact", "valid")
    ],
    repairItems: [],
    blockedReasons: [],
    unsafeMetadataIds: [],
    rawContentCarrierIds: [],
    artifactSummaryMismatchIds: []
  };
}

function commandPolicy(): commandEntryContracts.GuardedCommandEntryPolicy {
  return {
    contract: commandEntryContracts.GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: commandEntryContracts.PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    policyId: "guarded_command_entry_policy_v093",
    allowStdout: true,
    deterministicJson: true,
    requireSingleObservationFlow: true,
    publicCommandEntry: true,
    guardedEntryOnly: true,
    commandOutputOnly: true,
    proofEvidence: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function commandInput(): commandEntryContracts.GuardedCommandEntryInput {
  return {
    contract: commandEntryContracts.GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: commandEntryContracts.PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    commandRunId: "guarded_command_run_a",
    outputMode: "object_only",
    createdAt: CREATED_AT,
    loopInput: {
      loopRunId: "loop_run_a",
      hostStepId: "host_step_a"
    }
  };
}

function candidatePolicy(): candidateContracts.ProofOwnedEvidenceBindingCandidatePolicy {
  return {
    contract: candidateContracts.PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: candidateContracts.PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    policyId: "binding_candidate_policy_v085",
    allowedAuthorities: ["A0", "A1"],
    allowedEvidenceKinds: ["source_file"],
    requireAcceptedSelectedRead: true,
    requireHashMetadata: true,
    requireSourceInventoryMatch: true,
    requireTargetEvidenceMatch: true,
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

describe("project-development feedback contract architecture cleanup", () => {
  it("keeps split-module key exports available from old paths, domain barrel, and central barrel", () => {
    const expectedExports = [
      "validateProofOwnedEvidenceBindingCandidatePolicy",
      "buildProofOwnedEvidenceBindingCandidateResult",
      "auditProofOwnedEvidenceBindingCandidates",
      "parseProofOwnedEvidenceBindingCandidatePolicyText",
      "validateGuardedLoopEntryPolicy",
      "buildGuardedLoopEntryResult",
      "auditGuardedLoopEntryResult",
      "parseGuardedLoopEntryResultText",
      "validateGuardedCommandEntryPolicy",
      "buildGuardedCommandEntryOutput",
      "auditGuardedCommandEntryOutput",
      "parseGuardedCommandEntryOutputText"
    ] as const;

    for (const exportName of expectedExports) {
      expect(domainContracts[exportName]).toBe(centralContracts[exportName]);
    }
    expect(domainContracts.validateProofOwnedEvidenceBindingCandidatePolicy).toBe(candidateContracts.validateProofOwnedEvidenceBindingCandidatePolicy);
    expect(domainContracts.validateGuardedLoopEntryPolicy).toBe(loopEntryContracts.validateGuardedLoopEntryPolicy);
    expect(domainContracts.validateGuardedCommandEntryPolicy).toBe(commandEntryContracts.validateGuardedCommandEntryPolicy);
  });

  it("keeps validator, parser, builder, and audit behavior stable for guarded loop and command fixtures", () => {
    const builtLoop = loopEntryContracts.buildGuardedLoopEntryResult(loopPolicy(), loopBuildInput());
    const loopAudit = domainContracts.auditGuardedLoopEntryResult(loopPolicy(), builtLoop);
    const builtCommand = commandEntryContracts.buildGuardedCommandEntryOutput(commandPolicy(), commandInput(), {
      guardedLoopEntryResult: builtLoop,
      guardedLoopEntryAudit: loopAudit,
      feedbackResult: {
        status: "continue_allowed",
        inventoryResultId: "inventory_result_a",
        selectedReadResultId: "selected_evidence_read_result_a",
        candidateResultId: "binding_candidate_result_a"
      }
    });
    const commandAudit = domainContracts.auditGuardedCommandEntryOutput(commandPolicy(), builtCommand);

    expect(domainContracts.validateGuardedLoopEntryResult(builtLoop).status).toBe("guarded_continue");
    expect(domainContracts.parseGuardedLoopEntryResultText(JSON.stringify(builtLoop))).toEqual(builtLoop);
    expect(loopAudit.status).toBe("passed");
    expect(domainContracts.validateGuardedCommandEntryOutput(builtCommand).summary.guardedStatus).toBe("guarded_continue");
    expect(domainContracts.parseGuardedCommandEntryOutputText(JSON.stringify(builtCommand))).toEqual(builtCommand);
    expect(commandAudit.status).toBe("passed");
  });

  it("keeps candidate policy validation and parsing stable through all export surfaces", () => {
    const policy = candidatePolicy();
    expect(candidateContracts.validateProofOwnedEvidenceBindingCandidatePolicy(policy)).toEqual(policy);
    expect(domainContracts.validateProofOwnedEvidenceBindingCandidatePolicy(policy)).toEqual(policy);
    expect(centralContracts.parseProofOwnedEvidenceBindingCandidatePolicyText(JSON.stringify(policy))).toEqual(policy);
  });

  it("keeps the new domain barrel free from forbidden layer imports", async () => {
    const barrelSource = await readFile("src/contracts/proof/project-development-feedback/index.ts", "utf8");
    const importTargets = [...barrelSource.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
    for (const target of importTargets) {
      expect(target).not.toMatch(/(^|\/|\.\.\/)(adapters|runtime|engine|core|policy|manifest)(\/|$)/);
    }
  });

  it("keeps target split modules free from forbidden layer imports", async () => {
    for (const dir of TARGET_MODULE_DIRS) {
      for (const file of RESPONSIBILITY_FILES) {
        const source = await readFile(`${dir}/${file}`, "utf8");
        const importTargets = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
        for (const target of importTargets) {
          expect(target, `${dir}/${file}`).not.toMatch(/(^|\/|\.\.\/)(adapters|runtime|engine|core|policy|manifest)(\/|$)/);
        }
      }
    }
  });

  it("keeps Stage 2 responsibility in split files instead of validator re-export shells", async () => {
    for (const dir of TARGET_MODULE_DIRS) {
      for (const file of ["types.ts", "constants.ts", "parsers.ts", "builders.ts", "audits.ts"] as const) {
        const source = await readFile(`${dir}/${file}`, "utf8");
        expect(source, `${dir}/${file}`).not.toMatch(/export\s+(?:type\s+)?\{[\s\S]*\}\s+from\s+["']\.\/validators\.js["']/);
      }

      const validatorsSource = await readFile(`${dir}/validators.ts`, "utf8");
      expect(validatorsSource, `${dir}/validators.ts`).not.toMatch(/^export function parse[A-Z][A-Za-z0-9_]*Text/m);
      expect(validatorsSource, `${dir}/validators.ts`).not.toMatch(/^export function build(?:Proof|Guarded)[A-Za-z0-9_]*/m);
      expect(validatorsSource, `${dir}/validators.ts`).not.toMatch(/^export function audit(?:Proof|Guarded)[A-Za-z0-9_]*/m);
    }
  });
});
