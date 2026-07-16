import { createHash } from "node:crypto";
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
import { deriveTrustedGateDecision, hashRepairControlValue } from "../repair-control/identity.js";
import { observeRepairControlLoop } from "../repair-control/observation.js";
import { restoreRepairControlLoop } from "../repair-control/restoration.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";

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

export type CompletionCandidateBinding = {
  runId: string;
  loopId: string;
  committedSequence: number;
  roundStorageId: string;
  roundNumber: number;
  gateId: string;
  gateDecisionId: string;
  checkpointId: string;
};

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

function failed(status: "blocked" | "failed", reason: string, message: string): CompletionClaimIntakeResult {
  return {
    operation: "completion_claim_intake",
    status,
    reason,
    message,
    mutationPerformed: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

export function hashCanonicalCompletionClaim(claim: CompletionClaim): string {
  return createHash("sha256").update(JSON.stringify(claim)).digest("hex");
}

export function deriveCompletionCandidateIdentity(binding: CompletionCandidateBinding): string {
  return hashRepairControlValue(binding);
}

function recordIdFor(candidateIdentity: string): string {
  return `completion_claim_${candidateIdentity}`;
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
    recordIdFor(meta.candidateIdentity) !== meta.recordId
  ) {
    return { status: "failed", reason: "completion_claim_record_mismatch", message: "completion claim and metadata are inconsistent" };
  }
  return { status: "ok", record: { claim, meta, ...paths } };
}

export async function loadCompletionClaimRecords(
  runRoot: string,
  runId: string
): Promise<
  | { status: "ok"; records: LoadedCompletionClaimRecord[] }
  | { status: "failed"; reason: string; message: string }
> {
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
  if (records.length > 0) {
    const observed = await observeRepairControlLoop({ runRoot, runId });
    if (observed.status !== "ok") {
      return {
        status: "failed",
        reason: "completion_claim_binding_invalid",
        message: "completion claim records require one valid repair control loop"
      };
    }
    const restored = await restoreRepairControlLoop({ runRoot, runId, loopId: observed.loopId });
    if (restored.status !== "ok") {
      return { status: "failed", reason: restored.reason, message: restored.message };
    }
    for (const record of records) {
      const transition = restored.restored.transitions.find(
        (entry) => entry.sequence === record.meta.committedSequence
      );
      const state = transition?.nextState;
      if (
        record.meta.loopId !== observed.loopId ||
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
      const gate = await deriveTrustedGateDecision({ runRoot, runId, gateId: record.meta.gateId });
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
  const restored = await restoreRepairControlLoop({ ...input, loopId: observed.loopId });
  if (restored.status !== "ok") return { status: "failed", reason: restored.reason, message: restored.message };
  const state = restored.restored.state;
  if (state.kind !== "completion_candidate") {
    return { status: "blocked", reason: "completion_candidate_required", message: "completion claim intake requires canonical completion_candidate state" };
  }
  const gate = await deriveTrustedGateDecision({ runRoot: input.runRoot, runId: input.runId, gateId: state.gateId });
  if (gate.status !== "ok") return { status: "failed", reason: gate.reason, message: gate.message };
  if (gate.decision.decisionId !== state.gateDecisionId) {
    return { status: "failed", reason: "completion_candidate_gate_mismatch", message: "completion candidate Gate decision binding is invalid" };
  }
  const binding: CompletionCandidateBinding = {
    runId: input.runId,
    loopId: state.loopId,
    committedSequence: restored.restored.committedSequence,
    roundStorageId: state.roundStorageId,
    roundNumber: state.roundNumber,
    gateId: state.gateId,
    gateDecisionId: state.gateDecisionId,
    checkpointId: gate.decision.checkpointId
  };
  return { status: "ok", binding, candidateIdentity: deriveCompletionCandidateIdentity(binding) };
}

export async function loadCurrentCompletionClaim(input: {
  runRoot: string;
  runId: string;
}): Promise<
  | { status: "ok"; record: LoadedCompletionClaimRecord | null }
  | { status: "blocked" | "failed"; reason: string; message: string }
> {
  const candidate = await restoreCurrentCandidate(input);
  if (candidate.status !== "ok") return candidate;
  const loaded = await loadCompletionClaimRecords(input.runRoot, input.runId);
  if (loaded.status !== "ok") return loaded;
  const current = loaded.records.filter((record) => record.meta.candidateIdentity === candidate.candidateIdentity);
  if (current.length > 1) {
    return { status: "failed", reason: "completion_claim_store_ambiguous", message: "more than one claim is bound to the current completion candidate" };
  }
  return { status: "ok", record: current[0] ?? null };
}

export async function storeCompletionClaim(input: {
  runRoot: string;
  runId: string;
  sessionId: string;
  claim: CompletionClaim;
  sourceFileHash: string;
  receivedAt?: string;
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
    return failed("failed", "completion_claim_invalid", "completion claim intake fields are invalid");
  }
  if (claim.runId !== input.runId) {
    return failed("blocked", "completion_claim_run_mismatch", "completion claim belongs to another run");
  }
  const candidate = await restoreCurrentCandidate(input);
  if (candidate.status !== "ok") return failed(candidate.status, candidate.reason, candidate.message);
  const loaded = await loadCompletionClaimRecords(input.runRoot, input.runId);
  if (loaded.status !== "ok") return failed("failed", loaded.reason, loaded.message);
  const canonicalClaimHash = hashCanonicalCompletionClaim(claim);
  const recordId = recordIdFor(candidate.candidateIdentity);
  const sameCandidate = loaded.records.find((record) => record.meta.candidateIdentity === candidate.candidateIdentity);
  const sameClaimElsewhere = loaded.records.find(
    (record) => record.meta.claimId === claim.claimId && record.meta.candidateIdentity !== candidate.candidateIdentity
  );
  if (sameClaimElsewhere !== undefined) {
    return failed("blocked", "completion_claim_conflict", "completion claim id is already bound to another candidate");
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
    return failed("blocked", "completion_claim_conflict", "completion candidate already has different claim content");
  }
  const fresh = await restoreCurrentCandidate(input);
  if (fresh.status !== "ok") return failed(fresh.status, fresh.reason, fresh.message);
  if (fresh.candidateIdentity !== candidate.candidateIdentity) {
    return failed("blocked", "completion_candidate_changed", "completion candidate changed before persistence");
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
  try {
    await writeContainedJsonFileExclusive(input.runRoot, paths.claimPath, claim);
    await writeContainedJsonFileExclusive(input.runRoot, paths.metaPath, meta);
  } catch {
    return failed(
      "failed",
      "completion_claim_write_failed",
      "completion claim record could not be written exclusively"
    );
  }
  const confirmed = await loadCompletionClaimRecord({ runRoot: input.runRoot, runId: input.runId, recordId });
  if (confirmed.status !== "ok") {
    return failed(
      "failed",
      confirmed.status === "failed" ? confirmed.reason : "completion_claim_write_failed",
      confirmed.status === "failed" ? confirmed.message : "stored completion claim could not be confirmed"
    );
  }
  const finalCandidate = await restoreCurrentCandidate(input);
  if (finalCandidate.status !== "ok" || finalCandidate.candidateIdentity !== candidate.candidateIdentity) {
    return {
      operation: "completion_claim_intake",
      status: "failed",
      reason: "completion_candidate_changed",
      message: "completion candidate changed before confirmed persistence",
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
