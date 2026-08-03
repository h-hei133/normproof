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
import type { SupervisorOperation } from "./command/command-model.js";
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
  type RepairControlActionResult,
  type RepairControlOperation
} from "./repair-control/action.js";
import type { RepairControlPolicy } from "../../runtime/repair-control/index.js";
import { deriveHandoffRepairBinding } from "../../runtime/operator-handoff/index.js";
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
import type { AgentSessionTransport } from "./session-lifecycle/agent-session/session.js";
import type { RunNormContext } from "../../runtime/run-norm-context/index.js";
import {
  executeFinalCandidateObservation
} from "./final-candidate-observation/execution.js";
import type { ObserveFinalCandidateResult } from "../../runtime/final-candidate-observation/index.js";
import {
  executeSupervisorAdmission,
  type SupervisorAdmissionExecutionResult
} from "./supervisor-admission/execution.js";
import {
  executeSupervisorProofPreview,
  type SupervisorProofPreviewResult
} from "./proof-preview/execution.js";
import {
  executeSupervisorPublish,
  executeSupervisorRecoverPublication,
  type AgentSessionSettlementHooks,
  type SupervisorPublicationCommandResult
} from "./proof-publication/execution.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import {
  executeConfirmHandoff,
  executePrepareHandoff,
  type HandoffActionResult
} from "./operator-handoff/execution.js";
import { inspectHandoffStatus } from "./operator-handoff/status.js";

export type VerificationConfig = {
  allowlist: VerificationAllowlist;
  requiredEvidenceIds: string[];
};

export type ControlActionOptions = {
  workspaceRoot?: string;
  runRoot?: string;
  taskManifestHash?: string;
  taskManifest?: TaskManifest;
  manifestPath?: string;
  runNormContext?: Readonly<RunNormContext>;
  profileResourceRoot?: string;
  pathPolicy?: PathPolicy;
  verification?: VerificationConfig;
  verificationAliases?: VerificationCommandAlias[];
  repairControlPolicy?: Readonly<RepairControlPolicy>;
  deliveryOwnership?: DeliveryOwnershipState | null;
  childStdin?: Writable | null;
  childSettlementSignal?: AbortSignal;
  childInputAvailable?: boolean;
  agentSessionTransport?: AgentSessionTransport | null;
  /** Internal only: bounded child write deadline for delivery settlement tests. */
  writeDeadlineMs?: number;
  /** Lifecycle hooks to settle the active Agent session before final proof publication. */
  agentSessionSettlement?: AgentSessionSettlementHooks;
};

type ManualRepairControlActionResult = {
  [Operation in RepairControlOperation]: { operation: Operation } & (
    | {
        output: "completed";
        result: Extract<RepairControlActionResult, { operation: Operation }>;
      }
    | { output: "missing" }
  )
}[RepairControlOperation];

export type ControlActionResult =
  | { operation: "status"; output: "completed" }
  | { operation: "preview"; output: "completed"; result: SupervisorProofPreviewResult }
| { operation: "publish"; output: "completed"; result: SupervisorPublicationCommandResult }
| { operation: "recover_publication"; output: "completed"; result: SupervisorPublicationCommandResult }
  | ({ operation: "checkpoint" } & (
      | { output: "completed"; result: CreateStoredCheckpointResult }
      | { output: "missing" }
    ))
  | { operation: "verify"; verificationConfigured: false; output: "completed" }
  | ({ operation: "verify"; verificationConfigured: true } & (
      | { output: "completed"; result: RunVerificationResult }
      | { output: "missing" }
    ))
  | { operation: "gate"; verificationConfigured: false; output: "completed" }
  | ({ operation: "gate"; verificationConfigured: true } & (
      | { output: "completed"; result: StoreGateResultResult }
      | { output: "missing" }
    ))
  | ({ operation: "repair" } & (
      | { output: "completed"; result: StoreRepairPacketResult }
      | { output: "missing" }
    ))
  | ({ operation: "send"; packetType: "task" | "repair" } & (
      | { output: "completed"; result: PacketSendResult }
      | { output: "missing" }
    ))
  | ({ operation: "prepare_handoff"; handoffKind: "task" | "repair" } & (
      | { output: "completed"; result: HandoffActionResult }
      | { output: "missing" }
    ))
  | ({ operation: "confirm_handoff"; handoffId: string } & (
      | { output: "completed"; result: HandoffActionResult }
      | { output: "missing" }
    ))
  | ({ operation: "intake_repair" } & (
      | { output: "completed"; result: StoreRepairResultResult }
      | { output: "missing" }
    ))
  | ({ operation: "intake_completion" } & (
      | { output: "completed"; result: CompletionClaimIntakeResult }
      | { output: "missing" }
    ))
  | ({ operation: "reconcile_repair" } & (
      | { output: "completed"; result: ReconcileRepairResult }
      | { output: "missing" }
    ))
  | ({ operation: "observe_final" } & (
      | { output: "completed"; result: ObserveFinalCandidateResult }
      | { output: "missing" }
    ))
  | { operation: "admit"; output: "completed"; result: SupervisorAdmissionExecutionResult }
  | ManualRepairControlActionResult
  | ({ operation: "execute" } & (
      | { output: "completed"; result: RepairControlIntentExecution }
      | { output: "missing" }
    ))
  | ({ operation: "run" } & (
      | { output: "completed"; result: RepairControlDriverExecution }
      | { output: "missing" }
    ))
  | { operation: "exit"; output: "completed" };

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
      return { operation: "status", output: "completed" };
    case "preview": {
      const result = await executeSupervisorProofPreview({
        session,
        ownership: options.deliveryOwnership ?? null,
        manifestPath: options.manifestPath,
        taskManifest: options.taskManifest,
        taskManifestHash: options.taskManifestHash,
        runNormContext: options.runNormContext
      });
      return { operation: "preview", output: "completed", result };
    }
    case "publish": {
      const result = await executeSupervisorPublish({
        session,
        ownership: options.deliveryOwnership ?? null,
        manifestPath: options.manifestPath,
        taskManifest: options.taskManifest,
        taskManifestHash: options.taskManifestHash,
        runNormContext: options.runNormContext,
        agentSessionSettlement: options.agentSessionSettlement
      });
      return { operation: "publish", output: "completed", result };
    }
    case "recover_publication": {
      const result = await executeSupervisorRecoverPublication({
        session,
        ownership: options.deliveryOwnership ?? null,
        manifestPath: options.manifestPath,
        taskManifest: options.taskManifest,
        taskManifestHash: options.taskManifestHash,
        runNormContext: options.runNormContext,
        agentSessionSettlement: options.agentSessionSettlement
      });
      return { operation: "recover_publication", output: "completed", result };
    }
    case "exit":
      return { operation: "exit", output: "completed" };
    case "observe_final": {
      const result = await executeFinalCandidateObservation({
        runId: session.runId,
        workspaceRoot: workspaceRoot ?? undefined,
        runRoot: runRoot ?? undefined,
        manifestPath: options.manifestPath,
        manifestHash: options.taskManifestHash,
        normContext: options.runNormContext,
        profileResourceRoot: options.profileResourceRoot,
        allowlist: options.verification?.allowlist,
        pathPolicy: options.pathPolicy
      });
      return { operation: "observe_final", output: "completed", result };
    }
    case "admit": {
      const result = await executeSupervisorAdmission({
        session,
        ownership: options.deliveryOwnership ?? null
      });
      return { operation: "admit", output: "completed", result };
    }
    case "start":
    case "next":
    case "approve":
    case "stop": {
      const result = await executeRepairControlAction({
        operation,
        runRoot: repairControlRunRoot,
        runId: session.runId,
        sessionId: session.sessionId,
        policy: options.repairControlPolicy ?? session.repairControlPolicy ?? undefined
      });
      switch (result.operation) {
        case "start":
          return { operation: "start", output: "completed", result };
        case "next":
          return { operation: "next", output: "completed", result };
        case "approve":
          return { operation: "approve", output: "completed", result };
        case "stop":
          return { operation: "stop", output: "completed", result };
      }
    }
    case "execute": {
      const result = await executeRepairControlIntent({
        operation,
        runRoot: repairControlRunRoot,
        runId: session.runId,
        workspaceRoot: workspaceRoot ?? null,
        taskManifestHash: options.taskManifestHash,
        verification: options.verification,
        pathPolicy: options.pathPolicy,
        session,
        agentSessionTransport: options.agentSessionTransport,
        deliveryOwnership: options.deliveryOwnership ?? null,
        childStdin: options.childStdin ?? null,
        childSettlementSignal: options.childSettlementSignal,
        childInputAvailable: options.childInputAvailable ?? false,
        writeDeadlineMs: options.writeDeadlineMs
      });
      return { operation: "execute", output: "completed", result };
    }
    case "run": {
      const result = await runRepairControlDriver({
        operation,
        runRoot: repairControlRunRoot,
        runId: session.runId,
        workspaceRoot: workspaceRoot ?? null,
        taskManifestHash: options.taskManifestHash,
        verification: options.verification,
        pathPolicy: options.pathPolicy,
        session,
        agentSessionTransport: options.agentSessionTransport,
        deliveryOwnership: options.deliveryOwnership ?? null,
        childStdin: options.childStdin ?? null,
        childSettlementSignal: options.childSettlementSignal,
        childInputAvailable: options.childInputAvailable ?? false,
        writeDeadlineMs: options.writeDeadlineMs
      });
      return { operation: "run", output: "completed", result };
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
      return { operation: "checkpoint", output: "completed", result };
    }
    case "verify": {
      if (!verificationConfigured) {
        return { operation: "verify", verificationConfigured: false, output: "completed" };
      }
      const resolved = resolveVerificationAlias(
        operation.commandId,
        options.verificationAliases ?? []
      );
      if (resolved.status === "failed") {
        return {
          operation: "verify",
          verificationConfigured: true,
          output: "completed",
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
          output: "completed",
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
          output: "completed",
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
          output: "completed",
          result: {
            status: "failed",
            reason: "task_manifest_hash_missing",
            message: "taskManifestHash is required for verification capture",
            proofEvidence: false
          }
        };
      }
      return { operation: "verify", verificationConfigured: true, output: "missing" };
    }
    case "gate": {
      if (!verificationConfigured) return { operation: "gate", verificationConfigured: false, output: "completed" };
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
      return { operation: "gate", verificationConfigured: true, output: "completed", result };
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
      return { operation: "repair", output: "completed", result };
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
      return { operation: "intake_completion", output: "completed", result };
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
              ...( "dispatch" in operation
                ? {
                    dispatch: operation.dispatch,
                    ...(session.repairControlLoopId !== null
                    && session.repairControlActiveRoundNumber !== null
                    && session.currentRepairRoundId !== null
                      ? {
                          expectedRepairBinding: deriveHandoffRepairBinding({
                            loopId: session.repairControlLoopId,
                            roundNumber: session.repairControlActiveRoundNumber,
                            repairRoundId: session.currentRepairRoundId
                          })
                        }
                      : {})
                  }
                : { deliveryId: operation.deliveryId }),
              result: source.result,
              sourceFileHash: source.sourceFileHash
            });
      }
      return { operation: "intake_repair", output: "completed", result };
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
      return { operation: "reconcile_repair", output: "completed", result };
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
        const handoff = await inspectHandoffStatus({
          runRoot,
          session,
          taskManifestHash: options.taskManifestHash
        });
        const entry = operation.packetType === "task" ? handoff.task : handoff.repair;
        if (entry.state === "confirmed" || entry.state === "conflicting") {
          result = {
            status: "failed",
            reason: "handoff_dispatch_conflict",
            message: "a current operator handoff confirmation already owns this packet; direct Supervisor delivery is blocked",
            proofEvidence: false
          };
        } else if (entry.state === "invalid") {
          result = {
            status: "failed",
            reason: "handoff_state_invalid",
            message: "operator handoff state cannot be validated before direct delivery",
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
      }
      return { operation: "send", packetType: operation.packetType, output: "completed", result };
    }
    case "prepare_handoff": {
      const result = await executePrepareHandoff({
        session,
        runRoot,
        taskManifestHash: options.taskManifestHash,
        runNormContext: options.runNormContext,
        handoffKind: operation.handoffKind
      });
      return {
        operation: "prepare_handoff",
        handoffKind: operation.handoffKind,
        output: "completed",
        result
      };
    }
    case "confirm_handoff": {
      const result = await executeConfirmHandoff({
        session,
        runRoot,
        taskManifestHash: options.taskManifestHash,
        runNormContext: options.runNormContext,
        handoffId: operation.handoffId
      });
      return {
        operation: "confirm_handoff",
        handoffId: operation.handoffId,
        output: "completed",
        result
      };
    }
  }
}
