import {
  buildAndStoreGateResult,
  type StoreGateResultResult
} from "../../runtime/agent-gate/index.js";
import {
  buildAndStoreRepairFromLatestGate,
  type StoreRepairPacketResult
} from "../../runtime/agent-repair/index.js";
import {
  createStoredCheckpoint,
  resolveRunRoot,
  type CreateStoredCheckpointResult,
  type PathPolicy
} from "../../runtime/checkpoint/index.js";
import {
  runAndStoreVerification,
  type RunVerificationResult,
  type VerificationAllowlist
} from "../../runtime/verification/index.js";
import {
  storeRepairResult,
  reconcileRepairResult,
  type ReconcileRepairResult,
  type StoreRepairResultResult
} from "../../runtime/agent-reconciliation/index.js";
import {
  storeCompletionClaim,
  type CompletionClaimIntakeResult
} from "../../runtime/agent-completion/index.js";
import type { ControlInputClass } from "./input-classifier.js";
import type { SupervisorSession } from "./session.js";
import { sendPacketToChild, type PacketSendResult } from "./packet-delivery/send.js";
import {
  resolveVerificationAlias,
  type VerificationCommandAlias
} from "./verification-control/aliases.js";
import { readRepairResultFile } from "./repair-result/file-reader.js";
import { readCompletionClaimFile } from "./completion-claim/file-reader.js";
import {
  executeRepairControlAction,
  type RepairControlActionResult
} from "./repair-control/action.js";
import type { RepairControlPolicy } from "../../runtime/repair-control/index.js";
import {
  executeRepairControlIntent,
  type RepairControlIntentExecution
} from "./repair-control/execution.js";
import {
  runRepairControlDriver,
  type RepairControlDriverExecution
} from "./repair-control/driver.js";
import type { Writable } from "node:stream";
import type { DeliveryOwnershipState } from "../../runtime/agent-delivery/index.js";

export type VerificationConfig = {
  allowlist: VerificationAllowlist;
  requiredEvidenceIds: string[];
};

export type ControlActionOptions = {
  workspaceRoot?: string;
  runRoot?: string;
  taskManifestHash?: string;
  pathPolicy?: PathPolicy;
  verification?: VerificationConfig;
  verificationAliases?: VerificationCommandAlias[];
  repairControlPolicy?: Readonly<RepairControlPolicy>;
  deliveryOwnership?: DeliveryOwnershipState | null;
  childStdin?: Writable | null;
  childSettlementSignal?: AbortSignal;
  childInputAvailable?: boolean;
  /** Internal only: bounded child write deadline for delivery settlement tests. */
  writeDeadlineMs?: number;
};

export type ControlActionResults = {
  checkpointResult?: CreateStoredCheckpointResult;
  verificationResult?: RunVerificationResult;
  gateResult?: StoreGateResultResult;
  repairResult?: StoreRepairPacketResult;
  deliveryResult?: PacketSendResult;
  repairIntakeResult?: StoreRepairResultResult;
  completionClaimIntakeResult?: CompletionClaimIntakeResult;
  reconciliationResult?: ReconcileRepairResult;
  repairControlActionResult?: RepairControlActionResult;
  repairControlExecution?: RepairControlIntentExecution;
  repairControlDriver?: RepairControlDriverExecution;
  verificationConfigured: boolean;
};

export async function executeControlAction(
  session: SupervisorSession,
  control: ControlInputClass,
  options: ControlActionOptions
): Promise<ControlActionResults> {
  const verificationConfigured = Boolean(options.verification);
  const results: ControlActionResults = { verificationConfigured };
  const workspaceRoot = session.workspaceRoot ?? options.workspaceRoot;
  const runRoot =
    workspaceRoot == null
      ? null
      : session.runRoot ??
        options.runRoot ??
        resolveRunRoot({ workspaceRoot, runId: session.runId });
  const repairControlRunRoot = session.runRoot ?? options.runRoot ?? runRoot;

  results.repairControlActionResult = await executeRepairControlAction({
    control,
    runRoot: repairControlRunRoot,
    runId: session.runId,
    policy: options.repairControlPolicy
  });
  if (control.command === "/np" && control.args[0] === "execute") {
    results.repairControlExecution = await executeRepairControlIntent({
      control,
      runRoot: repairControlRunRoot,
      runId: session.runId,
      workspaceRoot: workspaceRoot ?? null,
      taskManifestHash: options.taskManifestHash,
      verification: options.verification,
      pathPolicy: options.pathPolicy,
      session,
      deliveryOwnership: options.deliveryOwnership ?? null,
      childStdin: options.childStdin ?? null,
      childSettlementSignal: options.childSettlementSignal,
      childInputAvailable: options.childInputAvailable ?? false,
      writeDeadlineMs: options.writeDeadlineMs
    });
  }
  if (control.command === "/np" && control.args[0] === "run") {
    results.repairControlDriver = await runRepairControlDriver({
      control,
      runRoot: repairControlRunRoot,
      runId: session.runId,
      workspaceRoot: workspaceRoot ?? null,
      taskManifestHash: options.taskManifestHash,
      verification: options.verification,
      pathPolicy: options.pathPolicy,
      session,
      deliveryOwnership: options.deliveryOwnership ?? null,
      childStdin: options.childStdin ?? null,
      childSettlementSignal: options.childSettlementSignal,
      childInputAvailable: options.childInputAvailable ?? false,
      writeDeadlineMs: options.writeDeadlineMs
    });
  }

  if (control.command === "/np" && control.args[0] === "checkpoint") {
    if (!workspaceRoot || !runRoot) {
      results.checkpointResult = {
        status: "failed",
        reason: "workspace_root_missing",
        message: "workspaceRoot is required for checkpoint storage",
        proofEvidence: false
      };
    } else if (!options.taskManifestHash) {
      results.checkpointResult = {
        status: "failed",
        reason: "task_manifest_hash_missing",
        message: "taskManifestHash is required for checkpoint storage",
        proofEvidence: false
      };
    } else {
      results.checkpointResult = await createStoredCheckpoint({
        runId: session.runId,
        workspaceRoot,
        runRoot,
        taskManifestHash: options.taskManifestHash,
        pathPolicy: options.pathPolicy,
        kind: "turn_end"
      });
    }
  }

  if (control.command === "/np" && control.args[0] === "verify" && verificationConfigured) {
    const commandInput = control.args[1];
    const resolved =
      commandInput === undefined
        ? null
        : resolveVerificationAlias(commandInput, options.verificationAliases ?? []);
    if (resolved?.status === "failed") {
      results.verificationResult = {
        status: "failed",
        reason: resolved.reason,
        message: resolved.message,
        proofEvidence: false
      };
      return results;
    }
    const commandId = resolved?.commandId;
    if (commandId && workspaceRoot && runRoot && options.verification && options.taskManifestHash) {
      results.verificationResult = await runAndStoreVerification({
        runId: session.runId,
        workspaceRoot,
        runRoot,
        commandId,
        allowlist: options.verification.allowlist,
        taskManifestHash: options.taskManifestHash,
        pathPolicy: options.pathPolicy,
        checkpointId: session.lastCheckpoint?.id
      });
    } else if (commandId && (!workspaceRoot || !runRoot)) {
      results.verificationResult = {
        status: "failed",
        reason: "workspace_root_missing",
        message: "workspaceRoot is required for verification capture",
        proofEvidence: false
      };
    } else if (commandId && !options.taskManifestHash) {
      results.verificationResult = {
        status: "failed",
        reason: "task_manifest_hash_missing",
        message: "taskManifestHash is required for verification capture",
        proofEvidence: false
      };
    }
  }

  if (control.command === "/np" && control.args[0] === "gate" && verificationConfigured) {
    if (!workspaceRoot || !runRoot || !options.verification) {
      results.gateResult = {
        status: "failed",
        reason: "workspace_root_missing",
        message: "workspaceRoot is required for gate results",
        proofEvidence: false
      };
    } else if (!session.lastCheckpoint) {
      results.gateResult = {
        status: "failed",
        reason: "checkpoint_missing",
        message: "a stored checkpoint is required for gate construction",
        proofEvidence: false
      };
    } else {
      results.gateResult = await buildAndStoreGateResult({
        runId: session.runId,
        checkpointId: session.lastCheckpoint.id,
        requiredEvidenceIds: options.verification.requiredEvidenceIds,
        runRoot,
        workspaceRoot
      });
    }
  }

  if (control.command === "/np" && control.args[0] === "repair") {
    if (!workspaceRoot || !runRoot) {
      results.repairResult = {
        status: "failed",
        reason: "workspace_root_missing",
        message: "workspaceRoot is required for repair packets",
        proofEvidence: false
      };
    } else {
      results.repairResult = await buildAndStoreRepairFromLatestGate({
        runId: session.runId,
        runRoot,
        workspaceRoot
      });
    }
  }

  if (
    control.command === "/np" &&
    control.args[0] === "intake" &&
    control.args[1] === "completion" &&
    control.args.length === 3
  ) {
    if (!workspaceRoot || !runRoot) {
      results.completionClaimIntakeResult = {
        operation: "completion_claim_intake",
        status: "failed",
        reason: "workspace_root_missing",
        message: "completion claim intake failed; inspect reason",
        mutationPerformed: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      };
    } else {
      const source = await readCompletionClaimFile({
        workspaceRoot,
        relativePath: control.args[2]!,
        pathPolicy: options.pathPolicy
      });
      results.completionClaimIntakeResult = source.status === "ok"
        ? await storeCompletionClaim({
            runRoot,
            runId: session.runId,
            sessionId: session.sessionId,
            claim: source.claim,
            sourceFileHash: source.sourceFileHash
          })
        : {
            operation: "completion_claim_intake",
            status: "failed",
            reason: source.reason,
            message: "completion claim intake failed; inspect reason",
            mutationPerformed: false,
            proofEvidence: false,
            proofTruth: false,
            finalizationAllowed: false
          };
    }
  }

  if (
    control.command === "/np" &&
    control.args[0] === "intake" &&
    control.args[1] === "repair" &&
    control.args.length === 4
  ) {
    if (!workspaceRoot || !runRoot) {
      results.repairIntakeResult = {
        status: "failed",
        reason: "workspace_root_missing",
        message: "workspaceRoot is required for repair result intake",
        proofEvidence: false
      };
    } else {
      const source = await readRepairResultFile({
        workspaceRoot,
        relativePath: control.args[3]!,
        pathPolicy: options.pathPolicy
      });
      if (source.status !== "ok") {
        results.repairIntakeResult = {
          status: "failed",
          reason: source.reason,
          message: source.message,
          proofEvidence: false
        };
      } else {
        results.repairIntakeResult = await storeRepairResult({
          runRoot,
          runId: session.runId,
          sessionId: session.sessionId,
          deliveryId: control.args[2]!,
          result: source.result,
          sourceFileHash: source.sourceFileHash
        });
      }
    }
  }

  if (
    control.command === "/np" &&
    control.args[0] === "reconcile" &&
    control.args[1] === "repair" &&
    control.args.length === 3
  ) {
    if (!workspaceRoot || !runRoot || !options.taskManifestHash || !options.verification) {
      results.reconciliationResult = {
        status: "failed",
        reason: "reconciliation_not_configured",
        message: "workspace, manifest hash, and verification configuration are required for reconciliation",
        proofEvidence: false
      };
    } else {
      results.reconciliationResult = await reconcileRepairResult({
        runRoot,
        workspaceRoot,
        runId: session.runId,
        resultRecordId: control.args[2]!,
        taskManifestHash: options.taskManifestHash,
        pathPolicy: options.pathPolicy,
        allowlist: options.verification.allowlist,
        requiredEvidenceIds: options.verification.requiredEvidenceIds
      });
    }
  }

  if (
    control.command === "/np" &&
    control.args[0] === "send" &&
    control.args.length === 2 &&
    (control.args[1] === "task" || control.args[1] === "repair")
  ) {
    if (!workspaceRoot || !runRoot || !options.taskManifestHash) {
      results.deliveryResult = {
        status: "failed",
        reason: "delivery_not_configured",
        message: "workspace, run root, and task manifest hash are required for delivery",
        proofEvidence: false
      };
    } else {
      results.deliveryResult = await sendPacketToChild({
        packetType: control.args[1],
        session,
        runRoot,
        workspaceRoot,
        manifestHash: options.taskManifestHash,
        ownership: options.deliveryOwnership ?? null,
        stdin: options.childStdin ?? null,
        settlementSignal: options.childSettlementSignal,
        childInputAvailable: options.childInputAvailable ?? false,
        writeDeadlineMs: options.writeDeadlineMs
      });
    }
  }

  return results;
}
