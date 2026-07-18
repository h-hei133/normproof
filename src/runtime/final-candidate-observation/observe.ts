import { relative } from "node:path";
import {
  buildAndStoreGateResult,
  loadLatestGateRecord,
  validateTrustedGateBinding
} from "../agent-gate/index.js";
import { loadCurrentCompletionClaim } from "../agent-completion/index.js";
import { loadStoredTaskRecord } from "../agent-task/index.js";
import {
  createStoredCheckpoint,
  loadCheckpointRecordsOrdered
} from "../checkpoint/checkpoint-store.js";
import {
  captureWorkspaceRevision,
  revisionsEqual
} from "../checkpoint/workspace-revision.js";
import type { PathPolicy } from "../checkpoint/workspace-observation.js";
import {
  fingerprintRunNormValue,
  confirmRunNormContextSource,
  type RunNormContext
} from "../run-norm-context/index.js";
import { loadStoredRunNormContext } from "../run-norm-context/store.js";
import type { VerificationAllowlist } from "../verification/index.js";
import { runAndStoreVerification } from "../verification/verification-store.js";
import { buildFinalCandidateObservation, type FinalCandidateObservation } from "./model.js";
import {
  loadFinalCandidateObservations,
  storeFinalCandidateObservation
} from "./store.js";

export type ObserveFinalCandidateInput = {
  runRoot: string;
  workspaceRoot: string;
  runId: string;
  manifestHash: string;
  expectedNormContext: Readonly<RunNormContext>;
  profileResourceRoot: string;
  allowlist: VerificationAllowlist;
  pathPolicy: PathPolicy;
  confirmCurrentManifest: () => Promise<boolean>;
};

export type ObserveFinalCandidateResult =
  | {
      operation: "final_candidate_observation";
      status: "stored" | "reused";
      reason: string;
      message: string;
      observation: FinalCandidateObservation;
      mutationPerformed: boolean;
      proofEvidence: false;
      proofTruth: false;
      finalizationAllowed: false;
    }
  | {
      operation: "final_candidate_observation";
      status: "failed";
      reason: string;
      message: string;
      mutationPerformed: boolean;
      proofEvidence: false;
      proofTruth: false;
      finalizationAllowed: false;
    };

function failed(reason: string, message: string, mutationPerformed: boolean): ObserveFinalCandidateResult {
  return {
    operation: "final_candidate_observation",
    status: "failed",
    reason,
    message,
    mutationPerformed,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

function nextCreatedAt(prior: string | undefined): string | null {
  const priorMs = prior === undefined ? 0 : Date.parse(prior);
  const candidate = Math.max(Date.now(), priorMs + (prior === undefined ? 0 : 1));
  const maximum = Date.parse("9999-12-31T23:59:59.999Z");
  return Number.isFinite(candidate) && candidate <= maximum
    ? new Date(candidate).toISOString()
    : null;
}

async function confirmContextAndTask(input: ObserveFinalCandidateInput) {
  const context = await loadStoredRunNormContext({ runRoot: input.runRoot, runId: input.runId });
  if (context.status === "absent") {
    return { status: "failed" as const, reason: "run_norm_context_missing", message: "stored run norm context is required" };
  }
  if (context.status !== "ok") return context;
  if (JSON.stringify(context.context) !== JSON.stringify(input.expectedNormContext)
      || context.context.manifestHash !== input.manifestHash) {
    return { status: "failed" as const, reason: "run_norm_context_mismatch", message: "stored run norm context does not match the active session" };
  }
  const source = await confirmRunNormContextSource({
    rootDir: input.profileResourceRoot,
    context: context.context
  });
  if (source.status !== "ok") return source;
  const task = await loadStoredTaskRecord(input.runRoot);
  if (task.status !== "ok") {
    return {
      status: "failed" as const,
      reason: task.status === "missing" ? "task_record_missing" : task.reason,
      message: task.status === "missing" ? "stored task record is required" : task.message
    };
  }
  if (task.meta.runId !== input.runId
      || task.meta.manifestHash !== input.manifestHash
      || JSON.stringify(task.meta.commandMappings) !== JSON.stringify(context.context.verificationPlan.commandMappings)
      || JSON.stringify(task.packet.requiredEvidenceIds)
        !== JSON.stringify(context.context.verificationPlan.requiredFinalCommandIds)) {
    return { status: "failed" as const, reason: "task_norm_context_mismatch", message: "stored task record does not match the immutable run norm context" };
  }
  return { status: "ok" as const, context: context.context, task };
}

async function currentClaim(input: ObserveFinalCandidateInput) {
  const loaded = await loadCurrentCompletionClaim({ runRoot: input.runRoot, runId: input.runId });
  if (loaded.status !== "ok") return loaded;
  if (loaded.record === null) {
    return { status: "failed" as const, reason: "completion_claim_required", message: "one current candidate-bound CompletionClaim is required" };
  }
  return { status: "ok" as const, record: loaded.record };
}

async function currentWorkspace(input: ObserveFinalCandidateInput) {
  const ignoredPathPrefixes = [relative(input.workspaceRoot, input.runRoot).replaceAll("\\", "/")];
  return captureWorkspaceRevision(input.workspaceRoot, { ignoredPathPrefixes });
}

export async function observeFinalCandidate(
  input: ObserveFinalCandidateInput
): Promise<ObserveFinalCandidateResult> {
  if (!(await input.confirmCurrentManifest())) {
    return failed("manifest_changed", "manifest bytes do not match the active run", false);
  }
  const initialBinding = await confirmContextAndTask(input);
  if (initialBinding.status !== "ok") return failed(initialBinding.reason, initialBinding.message, false);
  const initialClaim = await currentClaim(input);
  if (initialClaim.status !== "ok") return failed(initialClaim.reason, initialClaim.message, false);

  const observations = await loadFinalCandidateObservations({ runRoot: input.runRoot, runId: input.runId });
  if (observations.status !== "ok") return failed(observations.reason, observations.message, false);
  const existing = observations.records.find(
    ({ candidateIdentity }) => candidateIdentity === initialClaim.record.meta.candidateIdentity
  );
  if (!existing && observations.records.length > 0) {
    return failed(
      "final_observation_conflict",
      "stored final observation belongs to another completion candidate",
      false
    );
  }
  if (existing) {
    const workspace = await currentWorkspace(input);
    const gate = await validateTrustedGateBinding({
      runRoot: input.runRoot,
      runId: input.runId,
      gateId: existing.finalGateId,
      expectedCheckpointId: existing.finalCheckpointId
    });
    if (workspace.status !== "ok"
        || !revisionsEqual(workspace.revision, existing.finalWorkspaceRevision)
        || gate.status !== "ok"
        || gate.record.packet.checkpointId !== existing.finalCheckpointId
        || gate.checkpoint.kind !== "final"
        || gate.checkpoint.taskManifestHash !== existing.manifestHash
        || !revisionsEqual(gate.checkpoint.workspaceRevision, existing.finalWorkspaceRevision)
        || JSON.stringify(gate.record.meta.selectedVerificationRecordIds)
          !== JSON.stringify(existing.finalVerificationRecordIds)
        || existing.manifestHash !== input.manifestHash
        || existing.normContextIdentity !== initialBinding.context.normContextIdentity
        || existing.completionClaimRecordId !== initialClaim.record.meta.recordId) {
      return failed("final_observation_conflict", "stored final observation no longer matches current canonical state", false);
    }
    if (!(await input.confirmCurrentManifest())) {
      return failed("manifest_changed", "manifest bytes changed during final observation reuse", false);
    }
    const finalBinding = await confirmContextAndTask(input);
    if (finalBinding.status !== "ok") {
      return failed(finalBinding.reason, finalBinding.message, false);
    }
    const finalClaim = await currentClaim(input);
    if (finalClaim.status !== "ok") return failed(finalClaim.reason, finalClaim.message, false);
    const finalWorkspace = await currentWorkspace(input);
    const finalGate = await validateTrustedGateBinding({
      runRoot: input.runRoot,
      runId: input.runId,
      gateId: existing.finalGateId,
      expectedCheckpointId: existing.finalCheckpointId
    });
    if (finalClaim.record.meta.recordId !== initialClaim.record.meta.recordId
        || finalClaim.record.meta.candidateIdentity !== initialClaim.record.meta.candidateIdentity
        || finalBinding.context.normContextIdentity !== existing.normContextIdentity
        || finalWorkspace.status !== "ok"
        || !revisionsEqual(finalWorkspace.revision, existing.finalWorkspaceRevision)
        || finalGate.status !== "ok"
        || JSON.stringify(finalGate.record.meta) !== JSON.stringify(gate.record.meta)
        || JSON.stringify(finalGate.record.packet) !== JSON.stringify(gate.record.packet)) {
      return failed("final_observation_conflict", "canonical state changed during final observation reuse", false);
    }
    return {
      operation: "final_candidate_observation",
      status: "reused",
      reason: "final_observation_reused",
      message: "existing final candidate observation matches current canonical state",
      observation: existing,
      mutationPerformed: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
  }

  const priorCheckpoints = await loadCheckpointRecordsOrdered(input.runRoot, input.runId);
  if (priorCheckpoints.status !== "ok") {
    return failed(priorCheckpoints.reason, priorCheckpoints.message, false);
  }
  const priorCreatedAt = priorCheckpoints.records.at(-1)?.createdAt;
  const createdAt = nextCreatedAt(priorCreatedAt);
  if (createdAt === null) {
    return failed("final_checkpoint_time_invalid", "final checkpoint time cannot follow prior records", false);
  }
  const checkpoint = await createStoredCheckpoint({
    runId: input.runId,
    workspaceRoot: input.workspaceRoot,
    runRoot: input.runRoot,
    taskManifestHash: input.manifestHash,
    kind: "final",
    createdAt,
    pathPolicy: input.pathPolicy
  });
  if (checkpoint.status !== "ok") return failed(checkpoint.reason, checkpoint.message, false);
  const mutationPerformed = true;
  const verificationRecordIds: string[] = [];
  let verificationFailure: { reason: string; message: string } | null = null;
  for (const commandId of initialBinding.context.verificationPlan.requiredFinalCommandIds) {
    const recordId = `final_verify_${fingerprintRunNormValue({
      checkpointId: checkpoint.record.checkpointId,
      commandId
    })}`;
    const captured = await runAndStoreVerification({
      runId: input.runId,
      workspaceRoot: input.workspaceRoot,
      runRoot: input.runRoot,
      commandId,
      allowlist: input.allowlist,
      taskManifestHash: input.manifestHash,
      pathPolicy: input.pathPolicy,
      checkpointId: checkpoint.record.checkpointId,
      recordId
    });
    if (captured.status !== "ok") {
      verificationFailure ??= { reason: captured.reason, message: captured.message };
      continue;
    }
    if (captured.capture.packet.checkpointId !== checkpoint.record.checkpointId) {
      verificationFailure ??= {
        reason: "final_verification_checkpoint_mismatch",
        message: "final verification record is bound to another checkpoint"
      };
      continue;
    }
    verificationRecordIds.push(captured.capture.meta.recordId);
  }
  if (verificationFailure) {
    return failed(verificationFailure.reason, verificationFailure.message, mutationPerformed);
  }

  const finalGateId = `gate_final_${fingerprintRunNormValue(checkpoint.record.checkpointId)}`;
  const priorGate = await loadLatestGateRecord(input.runRoot);
  if (priorGate.status === "failed") return failed(priorGate.reason, priorGate.message, mutationPerformed);
  const priorGateCreatedAt = priorGate.status === "ok" ? priorGate.record.meta.createdAt : undefined;
  const gateCreatedAt = nextCreatedAt(priorGateCreatedAt);
  if (gateCreatedAt === null) {
    return failed("final_gate_time_invalid", "final Gate time cannot follow prior records", mutationPerformed);
  }
  const gate = await buildAndStoreGateResult({
    runId: input.runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: initialBinding.context.verificationPlan.requiredFinalCommandIds,
    runRoot: input.runRoot,
    workspaceRoot: input.workspaceRoot,
    gateId: finalGateId,
    createdAt: gateCreatedAt
  });
  if (gate.status !== "ok") return failed(gate.reason, gate.message, mutationPerformed);
  const gateWorkspace = await currentWorkspace(input);
  if (gateWorkspace.status !== "ok"
      || !revisionsEqual(gateWorkspace.revision, checkpoint.record.workspaceRevision)) {
    return failed("final_workspace_changed", "workspace changed during final candidate observation", mutationPerformed);
  }
  const storedGate = await validateTrustedGateBinding({
    runRoot: input.runRoot,
    runId: input.runId,
    gateId: finalGateId,
    expectedCheckpointId: checkpoint.record.checkpointId
  });
  if (storedGate.status !== "ok"
      || storedGate.record.packet.checkpointId !== checkpoint.record.checkpointId
      || storedGate.checkpoint.kind !== "final"
      || storedGate.checkpoint.taskManifestHash !== input.manifestHash
      || !revisionsEqual(storedGate.checkpoint.workspaceRevision, checkpoint.record.workspaceRevision)
      || JSON.stringify(storedGate.record.meta.selectedVerificationRecordIds)
        !== JSON.stringify(verificationRecordIds)) {
    return failed("final_gate_binding_invalid", "final Gate does not bind exactly the fresh final verification records", mutationPerformed);
  }

  const finalWorkspace = await currentWorkspace(input);
  if (finalWorkspace.status !== "ok"
      || !revisionsEqual(finalWorkspace.revision, checkpoint.record.workspaceRevision)) {
    return failed("final_workspace_changed", "workspace changed during final candidate observation", mutationPerformed);
  }
  if (!(await input.confirmCurrentManifest())) {
    return failed("manifest_changed", "manifest bytes changed during final candidate observation", mutationPerformed);
  }
  const finalBinding = await confirmContextAndTask(input);
  if (finalBinding.status !== "ok") return failed(finalBinding.reason, finalBinding.message, mutationPerformed);
  const finalClaim = await currentClaim(input);
  if (finalClaim.status !== "ok") return failed(finalClaim.reason, finalClaim.message, mutationPerformed);
  if (finalClaim.record.meta.recordId !== initialClaim.record.meta.recordId
      || finalClaim.record.meta.candidateIdentity !== initialClaim.record.meta.candidateIdentity) {
    return failed("completion_candidate_changed", "completion candidate or CompletionClaim changed during final observation", mutationPerformed);
  }

  const observation = buildFinalCandidateObservation({
    runId: input.runId,
    manifestHash: input.manifestHash,
    normContextIdentity: finalBinding.context.normContextIdentity,
    completionClaimRecordId: finalClaim.record.meta.recordId,
    loopId: finalClaim.record.meta.loopId,
    committedSequence: finalClaim.record.meta.committedSequence,
    roundStorageId: finalClaim.record.meta.roundStorageId,
    roundNumber: finalClaim.record.meta.roundNumber,
    candidateGateId: finalClaim.record.meta.gateId,
    candidateGateDecisionId: finalClaim.record.meta.gateDecisionId,
    candidateIdentity: finalClaim.record.meta.candidateIdentity,
    sourceCandidateCheckpointId: finalClaim.record.meta.checkpointId,
    finalCheckpointId: checkpoint.record.checkpointId,
    finalWorkspaceRevision: checkpoint.record.workspaceRevision,
    finalVerificationRecordIds: verificationRecordIds,
    finalGateId,
    finalGateStatus: storedGate.record.packet.status
  });
  const stored = await storeFinalCandidateObservation({ runRoot: input.runRoot, observation });
  if (stored.status !== "ok") return failed(stored.reason, stored.message, mutationPerformed);
  return {
    operation: "final_candidate_observation",
    status: stored.reused ? "reused" : "stored",
    reason: stored.reused ? "final_observation_reused" : "final_observation_stored",
    message: stored.reused ? "final candidate observation reused" : "final candidate observation stored",
    observation: stored.record,
    mutationPerformed,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}
