import { readdir } from "node:fs/promises";
import {
  validateCompletionClaim,
  type CompletionClaim
} from "../../contracts/v2/agent-protocol/index.js";
import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj
} from "../../contracts/v2/common.js";
import { deriveTrustedGateDecision } from "../repair-control/identity.js";
import { observeRepairControlLoop } from "../repair-control/observation.js";
import type { RestoredRepairControlLoop } from "../repair-control/restoration.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";
import {
  completionClaimRecordId,
  deriveCompletionCandidateFromSnapshot,
  deriveCompletionCandidateIdentity,
  hashCanonicalCompletionClaim,
  selectCurrentCompletionClaim,
  type CompletionCandidateBinding
} from "./candidate.js";

const META_KEYS = new Set([
  "recordId",
  "claimId",
  "runId",
  "sourceSessionId",
  "sourceFileHash",
  "canonicalClaimHash",
  "candidateIdentity",
  "loopId",
  "committedSequence",
  "roundStorageId",
  "roundNumber",
  "gateId",
  "gateDecisionId",
  "checkpointId",
  "receivedAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

export type CompletionClaimRecordMeta = CompletionCandidateBinding & {
  recordId: string;
  claimId: string;
  sourceSessionId: string;
  sourceFileHash: string;
  canonicalClaimHash: string;
  candidateIdentity: string;
  receivedAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type LoadedCompletionClaimRecord = {
  claim: CompletionClaim;
  meta: CompletionClaimRecordMeta;
  claimPath: string;
  metaPath: string;
};

export type CompletionClaimIntakeResult =
  | {
      operation: "completion_claim_intake";
      status: "stored" | "reused";
      reason: string;
      message: string;
      recordId: string;
      claimId: string;
      committedSequence: number;
      gateId: string;
      checkpointId: string;
      mutationPerformed: boolean;
      proofEvidence: false;
      proofTruth: false;
      finalizationAllowed: false;
    }
  | {
      operation: "completion_claim_intake";
      status: "blocked" | "failed";
      reason: string;
      message: string;
      mutationPerformed: boolean;
      proofEvidence: false;
      proofTruth: false;
      finalizationAllowed: false;
    };

export type CompletionClaimStoreBoundary =
  | "before_storage_validation"
  | "after_claim_write"
  | "after_record_write"
  | "after_storage_validation";

function failed(
  status: "blocked" | "failed",
  reason: string,
  mutationPerformed = false
): CompletionClaimIntakeResult {
  return {
    operation: "completion_claim_intake",
    status,
    reason,
    message: "completion claim intake failed; inspect reason",
    mutationPerformed,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

export function validateCompletionClaimRecordMeta(data: unknown): CompletionClaimRecordMeta {
  rejectRawAndSecretCarriers(data, "CompletionClaimRecordMeta");
  const obj = requireObj(data, "CompletionClaimRecordMeta");
  rejectUnknown(obj, META_KEYS, "CompletionClaimRecordMeta");
  const meta: CompletionClaimRecordMeta = {
    recordId: requireCompactId(obj.recordId, "CompletionClaimRecordMeta.recordId"),
    claimId: requireCompactId(obj.claimId, "CompletionClaimRecordMeta.claimId"),
    runId: requireCompactId(obj.runId, "CompletionClaimRecordMeta.runId"),
    sourceSessionId: requireCompactId(obj.sourceSessionId, "CompletionClaimRecordMeta.sourceSessionId"),
    sourceFileHash: requireHash(obj.sourceFileHash, "CompletionClaimRecordMeta.sourceFileHash"),
    canonicalClaimHash: requireHash(obj.canonicalClaimHash, "CompletionClaimRecordMeta.canonicalClaimHash"),
    candidateIdentity: requireHash(obj.candidateIdentity, "CompletionClaimRecordMeta.candidateIdentity"),
    loopId: requireCompactId(obj.loopId, "CompletionClaimRecordMeta.loopId"),
    committedSequence: requireInt(obj.committedSequence, "CompletionClaimRecordMeta.committedSequence"),
    roundStorageId: requireCompactId(obj.roundStorageId, "CompletionClaimRecordMeta.roundStorageId"),
    roundNumber: requireInt(obj.roundNumber, "CompletionClaimRecordMeta.roundNumber"),
    gateId: requireCompactId(obj.gateId, "CompletionClaimRecordMeta.gateId"),
    gateDecisionId: requireCompactId(obj.gateDecisionId, "CompletionClaimRecordMeta.gateDecisionId"),
    checkpointId: requireCompactId(obj.checkpointId, "CompletionClaimRecordMeta.checkpointId"),
    receivedAt: requireIsoTimestamp(obj.receivedAt, "CompletionClaimRecordMeta.receivedAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "CompletionClaimRecordMeta.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "CompletionClaimRecordMeta.proofTruth"),
    finalizationAllowed: requireFalse(obj.finalizationAllowed, "CompletionClaimRecordMeta.finalizationAllowed")
  };
  if (meta.committedSequence < 0 || meta.roundNumber < 1) {
    throw new Error("CompletionClaimRecordMeta sequence and round must be bounded positive values");
  }
  return meta;
}

function recordPaths(runRoot: string, recordId: string) {
  return {
    claimPath: resolveContainedRecordPath(runRoot, "completion-claim", `${recordId}.json`),
    metaPath: resolveContainedRecordPath(runRoot, "completion-claim", `${recordId}.meta.json`)
  };
}

async function loadCompletionClaimRecord(input: {
  runRoot: string;
  runId: string;
  recordId: string;
}): Promise<
  | { status: "ok"; record: LoadedCompletionClaimRecord }
  | { status: "missing" }
  | { status: "failed"; reason: string; message: string }
> {
  let paths;
  try {
    paths = recordPaths(input.runRoot, input.recordId);
  } catch {
    return { status: "failed", reason: "completion_claim_record_invalid", message: "completion claim record id is invalid" };
  }
  const claimRead = await readContainedValidatedJsonFile(input.runRoot, paths.claimPath, validateCompletionClaim);
  const metaRead = await readContainedValidatedJsonFile(input.runRoot, paths.metaPath, validateCompletionClaimRecordMeta);
  if (claimRead.status === "missing" && metaRead.status === "missing") return { status: "missing" };
  if (claimRead.status !== "ok" || metaRead.status !== "ok") {
    return { status: "failed", reason: "completion_claim_record_invalid", message: "completion claim record is partial or invalid" };
  }
  const claim = claimRead.value;
  const meta = metaRead.value;
  const binding: CompletionCandidateBinding = {
    runId: meta.runId,
    loopId: meta.loopId,
    committedSequence: meta.committedSequence,
    roundStorageId: meta.roundStorageId,
    roundNumber: meta.roundNumber,
    gateId: meta.gateId,
    gateDecisionId: meta.gateDecisionId,
    checkpointId: meta.checkpointId
  };
  if (
    meta.recordId !== input.recordId ||
    meta.runId !== input.runId ||
    claim.runId !== meta.runId ||
    claim.claimId !== meta.claimId ||
    hashCanonicalCompletionClaim(claim) !== meta.canonicalClaimHash ||
    deriveCompletionCandidateIdentity(binding) !== meta.candidateIdentity ||
    completionClaimRecordId(meta.candidateIdentity) !== meta.recordId
  ) {
    return { status: "failed", reason: "completion_claim_record_mismatch", message: "completion claim and metadata are inconsistent" };
  }
  return { status: "ok", record: { claim, meta, ...paths } };
}

export type CompletionClaimRecordLoadResult =
  | { status: "ok"; records: LoadedCompletionClaimRecord[] }
  | { status: "failed"; reason: string; message: string };

export async function loadCompletionClaimRecordFiles(
  runRoot: string,
  runId: string
): Promise<CompletionClaimRecordLoadResult> {
  const directory = resolveContainedRecordPath(runRoot, "completion-claim");
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, directory);
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "ENOENT"
    ) {
      return { status: "ok", records: [] };
    }
    return { status: "failed", reason: "completion_claim_store_invalid", message: "completion claim directory is unreadable" };
  }
  if (entries.some((entry) => !entry.isFile() || !entry.name.endsWith(".json"))) {
    return { status: "failed", reason: "completion_claim_store_invalid", message: "completion claim directory has an invalid layout" };
  }
  const ids = entries
    .filter((entry) => !entry.name.endsWith(".meta.json"))
    .map((entry) => entry.name.slice(0, -5))
    .sort();
  const metaIds = new Set(entries
    .filter((entry) => entry.name.endsWith(".meta.json"))
    .map((entry) => entry.name.slice(0, -10)));
  if (ids.some((id) => !metaIds.delete(id)) || metaIds.size > 0) {
    return { status: "failed", reason: "completion_claim_store_invalid", message: "completion claim directory has a partial record" };
  }
  const records: LoadedCompletionClaimRecord[] = [];
  for (const recordId of ids) {
    const loaded = await loadCompletionClaimRecord({ runRoot, runId, recordId });
    if (loaded.status !== "ok") {
      return {
        status: "failed",
        reason: loaded.status === "failed" ? loaded.reason : "completion_claim_store_invalid",
        message: loaded.status === "failed" ? loaded.message : "completion claim directory has a partial record"
      };
    }
    records.push(loaded.record);
  }
  return { status: "ok", records };
}

export async function validateCompletionClaimRecords(input: {
  runRoot: string;
  runId: string;
  records: LoadedCompletionClaimRecord[];
  repairControl: RestoredRepairControlLoop | null;
}): Promise<CompletionClaimRecordLoadResult> {
  const { records } = input;
  if (records.length > 0) {
    if (input.repairControl === null) {
      return {
        status: "failed",
        reason: "completion_claim_binding_invalid",
        message: "completion claim records require one valid repair control loop"
      };
    }
    for (const record of records) {
      const transition = input.repairControl.transitions.find(
        (entry) => entry.sequence === record.meta.committedSequence
      );
      const state = transition?.nextState;
      if (
        record.meta.loopId !== input.repairControl.definition.loopId ||
        state?.kind !== "completion_candidate" ||
        state.loopId !== record.meta.loopId ||
        state.roundStorageId !== record.meta.roundStorageId ||
        state.roundNumber !== record.meta.roundNumber ||
        state.gateId !== record.meta.gateId ||
        state.gateDecisionId !== record.meta.gateDecisionId
      ) {
        return {
          status: "failed",
          reason: "completion_claim_binding_invalid",
          message: "completion claim candidate binding is not present in canonical durable history"
        };
      }
      const gate = await deriveTrustedGateDecision({
        runRoot: input.runRoot,
        runId: input.runId,
        gateId: record.meta.gateId
      });
      if (
        gate.status !== "ok" ||
        gate.decision.decisionId !== record.meta.gateDecisionId ||
        gate.decision.checkpointId !== record.meta.checkpointId
      ) {
        return {
          status: "failed",
          reason: "completion_claim_binding_invalid",
          message: "completion claim Gate and checkpoint binding is invalid"
        };
      }
    }
  }
  const candidateIds = new Set<string>();
  const claimCandidates = new Map<string, string>();
  for (const record of records) {
    if (candidateIds.has(record.meta.candidateIdentity)) {
      return { status: "failed", reason: "completion_claim_store_ambiguous", message: "more than one claim is bound to a completion candidate" };
    }
    candidateIds.add(record.meta.candidateIdentity);
    const previousCandidate = claimCandidates.get(record.meta.claimId);
    if (previousCandidate !== undefined && previousCandidate !== record.meta.candidateIdentity) {
      return { status: "failed", reason: "completion_claim_store_ambiguous", message: "one claim id is bound to different completion candidates" };
    }
    claimCandidates.set(record.meta.claimId, record.meta.candidateIdentity);
  }
  return { status: "ok", records };
}

export async function loadCompletionClaimRecords(
  runRoot: string,
  runId: string
): Promise<CompletionClaimRecordLoadResult> {
  const loaded = await loadCompletionClaimRecordFiles(runRoot, runId);
  if (loaded.status !== "ok" || loaded.records.length === 0) return loaded;
  const observed = await observeRepairControlLoop({ runRoot, runId });
  return validateCompletionClaimRecords({
    runRoot,
    runId,
    records: loaded.records,
    repairControl: observed.status === "ok" ? observed.snapshot : null
  });
}

async function restoreCurrentCandidate(input: {
  runRoot: string;
  runId: string;
}): Promise<
  | { status: "ok"; binding: CompletionCandidateBinding; candidateIdentity: string }
  | { status: "blocked" | "failed"; reason: string; message: string }
> {
  const observed = await observeRepairControlLoop(input);
  if (observed.status === "absent") {
    return { status: "blocked", reason: "completion_candidate_absent", message: "completion claim intake requires one canonical repair control loop" };
  }
  if (observed.status !== "ok") {
    return { status: "failed", reason: observed.reason, message: observed.message };
  }
  const state = observed.snapshot.state;
  if (state.kind !== "completion_candidate") {
    return deriveCompletionCandidateFromSnapshot({
      runId: input.runId,
      repairControl: observed.snapshot,
      trustedGate: {
        status: "failed",
        reason: "completion_candidate_required",
        message: "completion claim intake requires canonical completion_candidate state"
      }
    });
  }
  const trustedGate = await deriveTrustedGateDecision({
    runRoot: input.runRoot,
    runId: input.runId,
    gateId: state.gateId
  });
  return deriveCompletionCandidateFromSnapshot({
    runId: input.runId,
    repairControl: observed.snapshot,
    trustedGate
  });
}

export async function loadCurrentCompletionClaim(input: {
  runRoot: string;
  runId: string;
}): Promise<
  | { status: "ok"; record: LoadedCompletionClaimRecord | null }
  | { status: "blocked" | "failed"; reason: string; message: string }
> {
  const observed = await observeRepairControlLoop(input);
  if (observed.status === "absent") {
    return { status: "blocked", reason: "completion_candidate_absent", message: "completion claim intake requires one canonical repair control loop" };
  }
  if (observed.status !== "ok") return observed;
  const state = observed.snapshot.state;
  const trustedGate = state.kind === "completion_candidate"
    ? await deriveTrustedGateDecision({
        runRoot: input.runRoot,
        runId: input.runId,
        gateId: state.gateId
      })
    : {
        status: "failed" as const,
        reason: "completion_candidate_required",
        message: "completion claim intake requires canonical completion_candidate state"
      };
  const candidate = deriveCompletionCandidateFromSnapshot({
    runId: input.runId,
    repairControl: observed.snapshot,
    trustedGate
  });
  if (candidate.status !== "ok") return candidate;
  const loaded = await loadCompletionClaimRecordFiles(input.runRoot, input.runId);
  if (loaded.status !== "ok") return loaded;
  const validated = await validateCompletionClaimRecords({
    ...input,
    records: loaded.records,
    repairControl: observed.snapshot
  });
  if (validated.status !== "ok") return validated;
  return selectCurrentCompletionClaim({
    records: validated.records,
    candidateIdentity: candidate.candidateIdentity
  });
}

export async function storeCompletionClaim(input: {
  runRoot: string;
  runId: string;
  sessionId: string;
  claim: CompletionClaim;
  sourceFileHash: string;
  receivedAt?: string;
  onBoundary?: (boundary: CompletionClaimStoreBoundary) => void | Promise<void>;
}): Promise<CompletionClaimIntakeResult> {
  let claim: CompletionClaim;
  let sourceFileHash: string;
  let receivedAt: string;
  try {
    claim = validateCompletionClaim(input.claim);
    requireCompactId(input.runId, "runId");
    requireCompactId(input.sessionId, "sessionId");
    sourceFileHash = requireHash(input.sourceFileHash, "sourceFileHash");
    receivedAt = input.receivedAt ?? new Date().toISOString();
    requireIsoTimestamp(receivedAt, "receivedAt");
  } catch {
    return failed("failed", "completion_claim_invalid");
  }
  if (claim.runId !== input.runId) {
    return failed("blocked", "completion_claim_run_mismatch");
  }
  const candidate = await restoreCurrentCandidate(input);
  if (candidate.status !== "ok") return failed(candidate.status, candidate.reason);
  const loaded = await loadCompletionClaimRecords(input.runRoot, input.runId);
  if (loaded.status !== "ok") return failed("failed", loaded.reason);
  const canonicalClaimHash = hashCanonicalCompletionClaim(claim);
  const recordId = completionClaimRecordId(candidate.candidateIdentity);
  const sameCandidate = loaded.records.find((record) => record.meta.candidateIdentity === candidate.candidateIdentity);
  const sameClaimElsewhere = loaded.records.find(
    (record) => record.meta.claimId === claim.claimId && record.meta.candidateIdentity !== candidate.candidateIdentity
  );
  if (sameClaimElsewhere !== undefined) {
    return failed("blocked", "completion_claim_conflict");
  }
  if (sameCandidate !== undefined) {
    if (sameCandidate.meta.recordId === recordId && sameCandidate.meta.canonicalClaimHash === canonicalClaimHash) {
      return {
        operation: "completion_claim_intake",
        status: "reused",
        reason: "completion_claim_reused",
        message: "canonical completion claim already stored",
        recordId: sameCandidate.meta.recordId,
        claimId: sameCandidate.meta.claimId,
        committedSequence: sameCandidate.meta.committedSequence,
        gateId: sameCandidate.meta.gateId,
        checkpointId: sameCandidate.meta.checkpointId,
        mutationPerformed: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      };
    }
    return failed("blocked", "completion_claim_conflict");
  }
  await input.onBoundary?.("before_storage_validation");
  const fresh = await restoreCurrentCandidate(input);
  if (fresh.status !== "ok") return failed(fresh.status, fresh.reason);
  if (fresh.candidateIdentity !== candidate.candidateIdentity) {
    return failed("blocked", "completion_candidate_changed");
  }
  const meta: CompletionClaimRecordMeta = {
    ...candidate.binding,
    recordId,
    claimId: claim.claimId,
    sourceSessionId: input.sessionId,
    sourceFileHash,
    canonicalClaimHash,
    candidateIdentity: candidate.candidateIdentity,
    receivedAt,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
  const paths = recordPaths(input.runRoot, recordId);
  let mutationPerformed = false;
  try {
    await writeContainedJsonFileExclusive(input.runRoot, paths.claimPath, claim);
    mutationPerformed = true;
    await input.onBoundary?.("after_claim_write");
    await writeContainedJsonFileExclusive(input.runRoot, paths.metaPath, meta);
    await input.onBoundary?.("after_record_write");
  } catch {
    return failed("failed", "completion_claim_write_failed", mutationPerformed);
  }
  const confirmed = await loadCompletionClaimRecord({ runRoot: input.runRoot, runId: input.runId, recordId });
  if (confirmed.status !== "ok") {
    return failed(
      "failed",
      confirmed.status === "failed" ? confirmed.reason : "completion_claim_write_failed",
      true
    );
  }
  await input.onBoundary?.("after_storage_validation");
  const finalCandidate = await restoreCurrentCandidate(input);
  if (finalCandidate.status !== "ok" || finalCandidate.candidateIdentity !== candidate.candidateIdentity) {
    return {
      operation: "completion_claim_intake",
      status: "failed",
      reason: "completion_candidate_changed",
      message: "completion claim intake failed; inspect reason",
      mutationPerformed: true,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
  }
  return {
    operation: "completion_claim_intake",
    status: "stored",
    reason: "completion_claim_stored",
    message: "canonical completion claim stored",
    recordId: confirmed.record.meta.recordId,
    claimId: confirmed.record.meta.claimId,
    committedSequence: confirmed.record.meta.committedSequence,
    gateId: confirmed.record.meta.gateId,
    checkpointId: confirmed.record.meta.checkpointId,
    mutationPerformed: true,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}
