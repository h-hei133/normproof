import type { EvidenceCaptureMetadata } from "../contracts/sidecar/evidence-envelope.js";
import type { GraphBudgets } from "../contracts/sidecar/graph-budget.js";
import {
  SIDECAR_ARTIFACT_PATHS,
  SIDECAR_CONTRACT,
  validateSidecarCheckInput,
  validateSidecarCheckOutput,
  type ContextCostTelemetry,
  type SidecarCheckInput,
  type SidecarCheckOutput
} from "../contracts/sidecar/sidecar-contracts.js";
import type { EvidenceAuthority, EvidenceContentReader, EvidenceMap } from "../contracts/base/types.js";
import { EventLogger } from "../utils/event-logger.js";
import { buildContextBundleFromSidecarResult } from "./context-bundle.js";
import {
  runCheckFlow,
  type CheckRunRuntimeResult,
  type SidecarRuntimeOutput
} from "./check-run.js";
import { buildNormReviewResult } from "../engine/artifacts/norm-review-result.js";
import type { NormReviewInput } from "../contracts/artifacts/norm-review-result-contracts.js";
import { validateNormReviewResult } from "../contracts/artifacts/norm-review-result-contracts.js";
import { buildTaskIR } from "../engine/task/task-ir-builder.js";
import { compileArtifactRequirements } from "../engine/artifacts/artifact-requirement-compiler.js";
import type { CompilerObligationMeta } from "../engine/artifacts/artifact-requirement-compiler.js";
import {
  buildTaskIRBuiltEvent,
  buildArtifactRequirementCompiledEvent,
  buildProofSummaryAttachedEvent,
  buildReviewResultBuiltEvent
} from "../engine/artifacts/norm-review-result.js";
import {
  serializeTraceStoreRecords,
  validateTraceStoreRecord,
  convertTraceEventToRecord
} from "../contracts/artifacts/trace-store-contracts.js";
import { buildFeedbackToNormProposal } from "../engine/advisory/feedback-to-norm-proposal-builder.js";
import { validateFeedbackToNormProposal } from "../contracts/advisory/feedback-to-norm-proposal-contracts.js";

export type SidecarCheckServices = {
  captureMetadata?: EvidenceCaptureMetadata;
  graphBudgets?: GraphBudgets;
  reader: EvidenceContentReader;
  artifactWriter: (relativePath: string, content: string) => Promise<void>;
  logger?: EventLogger;
  /**
   * The authority each collected fact carries, keyed by evidence id.
   *
   * Supplied by the collection layer alongside the reader, deliberately not by the validated input:
   * a run being judged must not be able to declare the trust level of its own evidence. Absent when
   * pointers were supplied pre-built, in which case an obligation asserting over authority does not
   * hold rather than silently passing.
   */
  authorities?: Readonly<Record<string, EvidenceAuthority>>;
  /**
   * Root under which the norm pack is resolved, when it is not one of the shipped packs.
   *
   * On `services` rather than on the validated input for the same reason `authorities` is: the input
   * describes the run being judged, and a run must not choose where its own norms come from. The
   * adapter that knows which workspace is under judgement is what supplies this.
   */
  profileRootDir?: string;
};

export type SidecarCheckOptions = {
  /**
   * Also write the audit and advisory artifacts: context bundle, norm review result, trace store
   * records, and the feedback-to-norm proposal.
   *
   * Off by default. The judgement path writes only the proof and diagnostic artifacts, because it
   * is invoked per checkpoint and must stay cheap. Regression and review callers that need the
   * complete artifact set opt in explicitly.
   *
   * These artifacts are audit and advisory surfaces. They never carried proof authority and this
   * option does not change that.
   */
  includeAuditArtifacts?: boolean;
};

export type { SidecarRuntimeOutput } from "./check-run.js";

type TelemetryGap = {
  obligationId?: string;
  kind?: string;
  reason?: string;
  evidenceId?: string;
  requiredEvidenceId?: string;
  requiredEvidenceIds?: string[];
  requiredEvidenceKind?: string;
};

type TelemetryLedger = {
  summary?: {
    openCount?: number;
    failedCount?: number;
    proofGapCount?: number;
  };
  proofGaps?: TelemetryGap[];
};

type TelemetrySummary = {
  nextEvidenceNeeded?: string[];
};

function pointerMetadataBytes(pointer: EvidenceMap[string]): number {
  const metadata = {
    id: pointer.id,
    path: pointer.path,
    present: pointer.present,
    byteSize: pointer.byteSize,
    contentLoaded: pointer.contentLoaded,
    ...(pointer.hash !== undefined ? { hash: pointer.hash } : {}),
    ...(pointer.modifiedTime !== undefined ? { modifiedTime: pointer.modifiedTime } : {}),
    ...(pointer.error !== undefined ? { error: pointer.error } : {})
  };
  return Buffer.byteLength(JSON.stringify(metadata), "utf8");
}

export function buildContextCostTelemetry(inputs: {
  taskText: string;
  evidences: EvidenceMap;
  ledger: TelemetryLedger;
  openObligationsSummary?: TelemetrySummary;
  artifactByteSizes: Record<string, number>;
}): ContextCostTelemetry {
  const pointers = Object.values(inputs.evidences);
  const taskTextBytes = Buffer.byteLength(inputs.taskText, "utf8");
  const evidencePointerMetadataBytes = pointers.reduce((sum, pointer) => sum + pointerMetadataBytes(pointer), 0);
  const declaredEvidenceContentBytes = pointers.reduce((sum, pointer) => sum + pointer.byteSize, 0);
  const presentEvidenceCount = pointers.filter((pointer) => pointer.present).length;
  const missingEvidenceCount = pointers.length - presentEvidenceCount;
  const openObligationCount = inputs.ledger.summary?.openCount ?? 0;
  const failedObligationCount = inputs.ledger.summary?.failedCount ?? 0;
  const proofGapCount = inputs.ledger.summary?.proofGapCount ?? inputs.ledger.proofGaps?.length ?? 0;
  const reportArtifactBytes = inputs.artifactByteSizes[SIDECAR_ARTIFACT_PATHS.report] ?? 0;
  const ledgerArtifactBytes = inputs.artifactByteSizes[SIDECAR_ARTIFACT_PATHS.ledger] ?? 0;
  const contextBundleArtifactBytes = inputs.artifactByteSizes[SIDECAR_ARTIFACT_PATHS.contextBundle] ?? 0;

  const minimalEvidenceIds = new Set<string>();
  for (const gap of inputs.ledger.proofGaps ?? []) {
    if (gap.evidenceId) minimalEvidenceIds.add(gap.evidenceId);
    if (gap.requiredEvidenceId) minimalEvidenceIds.add(gap.requiredEvidenceId);
    for (const evidenceId of gap.requiredEvidenceIds ?? []) {
      minimalEvidenceIds.add(evidenceId);
    }
    if (gap.requiredEvidenceKind) minimalEvidenceIds.add(gap.requiredEvidenceKind);
  }
  for (const evidenceId of inputs.openObligationsSummary?.nextEvidenceNeeded ?? []) {
    minimalEvidenceIds.add(evidenceId);
  }

  const minimalEvidenceBytes = pointers
    .filter((pointer) => minimalEvidenceIds.has(pointer.id))
    .reduce((sum, pointer) => sum + pointerMetadataBytes(pointer) + pointer.byteSize, 0);

  const obligationTelemetryBytes = (openObligationCount + failedObligationCount + proofGapCount) * 64;
  const fullContextEstimatedBytes =
    taskTextBytes +
    evidencePointerMetadataBytes +
    declaredEvidenceContentBytes +
    reportArtifactBytes +
    ledgerArtifactBytes +
    obligationTelemetryBytes;
  const minimalContextEstimatedBytes =
    taskTextBytes + minimalEvidenceBytes + Math.min(ledgerArtifactBytes, obligationTelemetryBytes);
  const omittedEstimatedBytes = Math.max(0, fullContextEstimatedBytes - minimalContextEstimatedBytes);

  return {
    taskTextBytes,
    evidencePointerCount: pointers.length,
    evidencePointerMetadataBytes,
    declaredEvidenceContentBytes,
    presentEvidenceCount,
    missingEvidenceCount,
    openObligationCount,
    failedObligationCount,
    proofGapCount,
    reportArtifactBytes,
    ledgerArtifactBytes,
    contextBundleArtifactBytes,
    fullContextEstimatedBytes,
    minimalContextEstimatedBytes,
    omittedEstimatedBytes
  };
}

export async function runSidecarCheck(
  rawInput: unknown,
  services: SidecarCheckServices,
  options: SidecarCheckOptions = {}
): Promise<SidecarRuntimeOutput> {
  const input: SidecarCheckInput = validateSidecarCheckInput(rawInput);

  // A judgement requires a norm profile, and the manifest is what names it. Refusing here reports the
  // missing input at the boundary that has the context to name it, rather than letting the check flow
  // reject the same input one layer down.
  if (input.taskManifest === undefined) {
    throw Object.assign(
      new Error("sidecar check requires taskManifest so a norm profile can be compiled"),
      { code: "norm_profile_required" }
    );
  }

  const artifactByteSizes: Record<string, number> = {};
  const logger = services.logger ?? new EventLogger();

  const result = await runCheckFlow({
    runId: input.runId,
    taskText: input.taskText,
    taskAllowsMutation: input.taskAllowsMutation,
    evidences: input.evidences,
    manifestText: JSON.stringify(input.taskManifest),
    runMetadataJson: input.runMetadata ? JSON.stringify(input.runMetadata) : undefined,
    allowMutationOption: input.allowMutation,
    enforcementModeOption: input.enforcementMode,
    generatedAt: input.generatedAt,
    reader: services.reader,
    captureMetadata: services.captureMetadata,
    graphBudgets: services.graphBudgets,
    ...(services.authorities !== undefined ? { authorities: services.authorities } : {}),
    ...(services.profileRootDir !== undefined ? { profileRootDir: services.profileRootDir } : {}),
    artifactWriter: async (relativePath, content) => {
      artifactByteSizes[relativePath] = Buffer.byteLength(content, "utf8");
      await services.artifactWriter(relativePath, content);
    },
    logger
  });

  if (!result.openObligationsSummary) {
    throw new Error("sidecar check-run did not produce open obligation summary");
  }

  const buildSidecarOutput = (): SidecarRuntimeOutput =>
    validateSidecarCheckOutput({
      contract: SIDECAR_CONTRACT,
      verdict: result.verdict,
      ledger: result.ledger,
      enforcement: result.enforcement,
      openObligationsSummary: result.openObligationsSummary,
      artifactPaths: SIDECAR_ARTIFACT_PATHS,
      validationMetadata: result.ledger.schemaContracts,
      contextCostTelemetry: buildContextCostTelemetry({
        taskText: input.taskText,
        evidences: input.evidences,
        ledger: result.ledger,
        openObligationsSummary: result.openObligationsSummary,
        artifactByteSizes
      }),
      hostClaim: {
        completionClaimed: input.completionClaimed ?? false,
        acceptedAsProof: false
      },
      errors: []
    }) as SidecarRuntimeOutput;

  const buildContextBundleContent = (output: SidecarRuntimeOutput): string =>
    JSON.stringify(
      buildContextBundleFromSidecarResult({
        sidecar: output,
        sidecarInput: input
      }),
      null,
      2
    ) + "\n";

  // The judgement path stops here. Everything below is audit and advisory output, opted into by
  // callers that need the complete artifact set.
  if (options.includeAuditArtifacts !== true) {
    return buildSidecarOutput();
  }

  let sidecarOutput = buildSidecarOutput();
  let contextBundleContent = buildContextBundleContent(sidecarOutput);
  artifactByteSizes[SIDECAR_ARTIFACT_PATHS.contextBundle] = Buffer.byteLength(contextBundleContent, "utf8");
  sidecarOutput = buildSidecarOutput();
  contextBundleContent = buildContextBundleContent(sidecarOutput);
  artifactByteSizes[SIDECAR_ARTIFACT_PATHS.contextBundle] = Buffer.byteLength(contextBundleContent, "utf8");
  sidecarOutput = buildSidecarOutput();
  await services.artifactWriter(SIDECAR_ARTIFACT_PATHS.contextBundle, contextBundleContent);

  // Write norm-review-result.json — metadata-only audit artifact from compact runtime state.
  // Does not close obligations or decide terminal truth.
  // Derives artifact requirement evidence IDs from ledger obligations, not raw evidence pointer keys.
  // Evidence pointers are used only for presence and observed authority.

  const requiredEvidenceIds = [...new Set(
    result.ledger.obligations.flatMap((o) => o.evidenceIds)
  )];
  const compilationObligations: CompilerObligationMeta[] = result.ledger.obligations
    .filter((o) => o.evidenceIds.length > 0)
    .flatMap((o) =>
      o.evidenceIds.map((evidenceId) => ({
        obligationId: o.id,
        requiredEvidenceId: evidenceId,
        requiredAuthority: o.requiredAuthority
      }))
    );

  const normReviewInput: NormReviewInput = {
    reviewId: `review-${input.runId}`,
    taskIR: buildTaskIR({
      taskId: input.runId,
      domain: input.taskManifest?.mode ?? "software",
      mode: input.taskManifest?.mode ?? "read_only",
      mutationAllowed: input.taskAllowsMutation,
      normProfileId: input.taskManifest?.normProfile ?? "unknown",
      requiredEvidenceIds
    }),
    artifactRequirements: compileArtifactRequirements({
      taskIR: buildTaskIR({
        taskId: input.runId,
        domain: input.taskManifest?.mode ?? "software",
        mode: input.taskManifest?.mode ?? "read_only",
        mutationAllowed: input.taskAllowsMutation,
        normProfileId: input.taskManifest?.normProfile ?? "unknown",
        requiredEvidenceIds
      }),
      evidence: requiredEvidenceIds.map((evidenceId) => {
        const pointer = input.evidences[evidenceId];
        return {
          evidenceId,
          present: pointer?.present ?? false,
          authority: pointer ? "A0" : "A0"
        };
      }),
      obligations: compilationObligations
    }),
    proofSummary: {
      status: sidecarOutput.verdict.status === "proven" ? "proof_proven" : sidecarOutput.verdict.status === "failed" ? "proof_failed" : "proof_not_proven",
      verdictStatus: sidecarOutput.verdict.status,
      gapCount: result.ledger.summary?.proofGapCount ?? 0
    },
    proofGaps: result.ledger.proofGaps.map((gap) => {
      const obligation = result.ledger.obligations.find((item) => item.id === gap.obligationId);
      return {
        obligationId: gap.obligationId,
        kind: gap.kind,
        reason: gap.reason,
        ...(gap.requiredEvidenceIds !== undefined ? { requiredEvidenceIds: gap.requiredEvidenceIds } : {}),
        ...(gap.requiredEvidenceId !== undefined ? { requiredEvidenceId: gap.requiredEvidenceId } : {}),
        ...(gap.requiredEvidenceKind !== undefined ? { requiredEvidenceKind: gap.requiredEvidenceKind } : {}),
        terminalBlocking: obligation?.blocking === true && obligation.status !== "satisfied"
      };
    }),
    repairEvidenceIds: result.openObligationsSummary.nextEvidenceNeeded,
    traceEvents: []
  };
  // Build first 3 trace events (review_result_built needs the actual NormReviewResult status,
  // which is derived from proofSummary in the same way as buildNormReviewResult).
  const builtTaskIR = normReviewInput.taskIR;
  const proofSummary = normReviewInput.proofSummary!;
  const reviewStatus = proofSummary.status; // proof summary controls review status
  const rawTraceEvents = [
    buildTaskIRBuiltEvent(builtTaskIR),
    buildArtifactRequirementCompiledEvent(builtTaskIR, requiredEvidenceIds[0] ?? "unknown"),
    buildProofSummaryAttachedEvent(builtTaskIR, proofSummary),
    buildReviewResultBuiltEvent(normReviewInput.reviewId, reviewStatus, builtTaskIR)
  ];

  // Convert to validated Trace Store records
  const traceRecords = rawTraceEvents.map((ev) => convertTraceEventToRecord(ev));
  for (const record of traceRecords) {
    validateTraceStoreRecord(record);
  }

  // Connect NormReviewResult traceEventIds to Trace Store event ids
  const traceEventIds = traceRecords.map((r) => r.eventId);
  const normReviewInputWithTrace: NormReviewInput = {
    ...normReviewInput,
    traceEvents: traceEventIds.map((eventId) => ({ eventId }))
  };
  const normReviewResult = buildNormReviewResult(normReviewInputWithTrace);

  // Validate the result is structurally correct and metadata-only before writing
  try {
    validateNormReviewResult(normReviewResult);
  } catch (err) {
    throw new Error(`NormReviewResult validation failed; sidecar output blocked: ${(err as Error).message}`);
  }

  const normReviewContent = JSON.stringify(normReviewResult, null, 2) + "\n";
  await services.artifactWriter(SIDECAR_ARTIFACT_PATHS.normReviewResult, normReviewContent);

  // Write validated Trace Store records as JSONL
  const traceJsonl = serializeTraceStoreRecords(traceRecords);
  await services.artifactWriter(SIDECAR_ARTIFACT_PATHS.runTrace, traceJsonl);

  // Write feedback-to-norm-proposal.json — advisory only, requires human approval.
  // Does not mutate norm packs, close obligations, or decide terminal truth.
  const proposal = buildFeedbackToNormProposal({
    runId: input.runId,
    sourceReviewId: normReviewResult.reviewId,
    sourceTaskId: normReviewInput.taskIR.taskId,
    generatedAt: input.generatedAt ?? `generated-from-${input.runId}`,
    proofGaps: result.ledger.proofGaps.map((g) => ({
      kind: g.kind,
      reason: g.reason,
      obligationId: g.obligationId,
      requiredEvidenceIds: (g as { requiredEvidenceIds?: string[] }).requiredEvidenceIds ?? []
    })),
    artifactIds: requiredEvidenceIds,
    obligationIds: result.ledger.obligations.map((o) => o.id),
    gateIds: []
  });
  validateFeedbackToNormProposal(proposal);
  const proposalContent = JSON.stringify(proposal, null, 2) + "\n";
  await services.artifactWriter(SIDECAR_ARTIFACT_PATHS.feedbackToNormProposal, proposalContent);

  return sidecarOutput;
}
