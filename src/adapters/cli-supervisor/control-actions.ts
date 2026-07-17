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
import {
  operationControlInput,
  type SupervisorOperation
} from "./command/command-model.js";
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

export type ControlActionResult =
  | { operation: "status" }
  | { operation: "checkpoint"; result?: CreateStoredCheckpointResult }
  | { operation: "verify"; verificationConfigured: false }
  | { operation: "verify"; verificationConfigured: true; result?: RunVerificationResult }
  | { operation: "gate"; verificationConfigured: false }
  | { operation: "gate"; verificationConfigured: true; result?: StoreGateResultResult }
  | { operation: "repair"; result?: StoreRepairPacketResult }
  | { operation: "send"; packetType: "task" | "repair"; result?: PacketSendResult }
  | { operation: "intake_repair"; result?: StoreRepairResultResult }
  | { operation: "intake_completion"; result?: CompletionClaimIntakeResult }
  | { operation: "reconcile_repair"; result?: ReconcileRepairResult }
  | {
      operation: "start" | "next" | "approve" | "stop";
      result?: RepairControlActionResult;
    }
  | { operation: "execute"; result?: RepairControlIntentExecution }
  | { operation: "run"; result?: RepairControlDriverExecution }
  | { operation: "exit" };

export async function executeControlAction(
  session: SupervisorSession,
  operation: SupervisorOperation,
  options: ControlActionOptions
): Promise<ControlActionResult> {
  const verificationConfigured = Boolean(options.verification);
  const workspaceRoot = session.workspaceRoot ?? options.workspaceRoot;
  const runRoot =
    workspaceRoot == null
      ? null
      : session.runRoot ??
        options.runRoot ??
        resolveRunRoot({ workspaceRoot, runId: session.runId });
  const repairControlRunRoot = session.runRoot ?? options.runRoot ?? runRoot;

  switch (operation.kind) {
    case "status":
      return { operation: "status" };
    case "exit":
      return { operation: "exit" };
    case "start":
    case "next":
    case "approve":
    case "stop": {
      const result = await executeRepairControlAction({
        control: operationControlInput(operation),
        runRoot: repairControlRunRoot,
        runId: session.runId,
        policy: options.repairControlPolicy
      });
      return { operation: operation.kind, ...(result === undefined ? {} : { result }) };
    }
    case "execute": {
      const result = await executeRepairControlIntent({
        control: operationControlInput(operation),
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
      return { operation: "execute", ...(result === undefined ? {} : { result }) };
    }
    case "run": {
      const result = await runRepairControlDriver({
        control: operationControlInput(operation),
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
      return { operation: "run", result };
    }
    case "checkpoint": {
      let result: CreateStoredCheckpointResult;
      if (!workspaceRoot || !runRoot) {
        result = {
          status: "failed",
          reason: "workspace_root_missing",
          message: "workspaceRoot is required for checkpoint storage",
          proofEvidence: false
        };
      } else if (!options.taskManifestHash) {
        result = {
          status: "failed",
          reason: "task_manifest_hash_missing",
          message: "taskManifestHash is required for checkpoint storage",
          proofEvidence: false
        };
      } else {
        result = await createStoredCheckpoint({
          runId: session.runId,
          workspaceRoot,
          runRoot,
          taskManifestHash: options.taskManifestHash,
          pathPolicy: options.pathPolicy,
          kind: "turn_end"
        });
      }
      return { operation: "checkpoint", result };
    }
    case "verify": {
      if (!verificationConfigured) {
        return { operation: "verify", verificationConfigured: false };
      }
      const resolved = resolveVerificationAlias(
        operation.commandId,
        options.verificationAliases ?? []
      );
      if (resolved.status === "failed") {
        return {
          operation: "verify",
          verificationConfigured: true,
          result: {
            status: "failed",
            reason: resolved.reason,
            message: resolved.message,
            proofEvidence: false
          }
        };
      }
      const commandId = resolved.commandId;
      if (workspaceRoot && runRoot && options.verification && options.taskManifestHash) {
        return {
          operation: "verify",
          verificationConfigured: true,
          result: await runAndStoreVerification({
            runId: session.runId,
            workspaceRoot,
            runRoot,
            commandId,
            allowlist: options.verification.allowlist,
            taskManifestHash: options.taskManifestHash,
            pathPolicy: options.pathPolicy,
            checkpointId: session.lastCheckpoint?.id
          })
        };
      }
      if (!workspaceRoot || !runRoot) {
        return {
          operation: "verify",
          verificationConfigured: true,
          result: {
            status: "failed",
            reason: "workspace_root_missing",
            message: "workspaceRoot is required for verification capture",
            proofEvidence: false
          }
        };
      }
      if (!options.taskManifestHash) {
        return {
          operation: "verify",
          verificationConfigured: true,
          result: {
            status: "failed",
            reason: "task_manifest_hash_missing",
            message: "taskManifestHash is required for verification capture",
            proofEvidence: false
          }
        };
      }
      return { operation: "verify", verificationConfigured: true };
    }
    case "gate": {
      if (!verificationConfigured) return { operation: "gate", verificationConfigured: false };
      let result: StoreGateResultResult;
      if (!workspaceRoot || !runRoot || !options.verification) {
        result = {
          status: "failed",
          reason: "workspace_root_missing",
          message: "workspaceRoot is required for gate results",
          proofEvidence: false
        };
      } else if (!session.lastCheckpoint) {
        result = {
          status: "failed",
          reason: "checkpoint_missing",
          message: "a stored checkpoint is required for gate construction",
          proofEvidence: false
        };
      } else {
        result = await buildAndStoreGateResult({
          runId: session.runId,
          checkpointId: session.lastCheckpoint.id,
          requiredEvidenceIds: options.verification.requiredEvidenceIds,
          runRoot,
          workspaceRoot
        });
      }
      return { operation: "gate", verificationConfigured: true, result };
    }
    case "repair": {
      let result: StoreRepairPacketResult;
      if (!workspaceRoot || !runRoot) {
        result = {
          status: "failed",
          reason: "workspace_root_missing",
          message: "workspaceRoot is required for repair packets",
          proofEvidence: false
        };
      } else {
        result = await buildAndStoreRepairFromLatestGate({
          runId: session.runId,
          runRoot,
          workspaceRoot
        });
      }
      return { operation: "repair", result };
    }
    case "intake_completion": {
      let result: CompletionClaimIntakeResult;
      if (!workspaceRoot || !runRoot) {
        result = {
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
          relativePath: operation.claimFile,
          pathPolicy: options.pathPolicy
        });
        result = source.status === "ok"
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
      return { operation: "intake_completion", result };
    }
    case "intake_repair": {
      let result: StoreRepairResultResult;
      if (!workspaceRoot || !runRoot) {
        result = {
          status: "failed",
          reason: "workspace_root_missing",
          message: "workspaceRoot is required for repair result intake",
          proofEvidence: false
        };
      } else {
        const source = await readRepairResultFile({
          workspaceRoot,
          relativePath: operation.resultFile,
          pathPolicy: options.pathPolicy
        });
        result = source.status !== "ok"
          ? {
              status: "failed",
              reason: source.reason,
              message: source.message,
              proofEvidence: false
            }
          : await storeRepairResult({
              runRoot,
              runId: session.runId,
              sessionId: session.sessionId,
              deliveryId: operation.deliveryId,
              result: source.result,
              sourceFileHash: source.sourceFileHash
            });
      }
      return { operation: "intake_repair", result };
    }
    case "reconcile_repair": {
      let result: ReconcileRepairResult;
      if (!workspaceRoot || !runRoot || !options.taskManifestHash || !options.verification) {
        result = {
          status: "failed",
          reason: "reconciliation_not_configured",
          message:
            "workspace, manifest hash, and verification configuration are required for reconciliation",
          proofEvidence: false
        };
      } else {
        result = await reconcileRepairResult({
          runRoot,
          workspaceRoot,
          runId: session.runId,
          resultRecordId: operation.resultRecordId,
          taskManifestHash: options.taskManifestHash,
          pathPolicy: options.pathPolicy,
          allowlist: options.verification.allowlist,
          requiredEvidenceIds: options.verification.requiredEvidenceIds
        });
      }
      return { operation: "reconcile_repair", result };
    }
    case "send": {
      let result: PacketSendResult;
      if (!workspaceRoot || !runRoot || !options.taskManifestHash) {
        result = {
          status: "failed",
          reason: "delivery_not_configured",
          message: "workspace, run root, and task manifest hash are required for delivery",
          proofEvidence: false
        };
      } else {
        result = await sendPacketToChild({
          packetType: operation.packetType,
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
      return { operation: "send", packetType: operation.packetType, result };
    }
  }
}
