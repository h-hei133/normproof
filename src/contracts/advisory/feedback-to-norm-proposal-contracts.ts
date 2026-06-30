export const FEEDBACK_TO_NORM_PROPOSAL_VERSION = "0.1.0";

export type InputSummary = {
  proofGapCount: number;
  feedbackSignalCount: number;
  artifactIds: string[];
  obligationIds: string[];
  gateIds: string[];
};

export type ProposedChange = {
  changeId: string;
  kind: string;
  target: string;
  reason: string;
  evidencePointers: string[];
  expectedEffect: string;
  riskLevel: "low" | "medium";
  requiresHumanApproval: true;
};

export type RejectedSignal = {
  signalId: string;
  reason: string;
};

export type ProposalStatus = "proposed" | "empty" | "rejected";

export type FeedbackToNormProposalV0 = {
  version: string;
  proposalId: string;
  runId: string;
  sourceReviewId: string;
  sourceTaskId: string;
  generatedAt: string;
  inputSummary: InputSummary;
  status: ProposalStatus;
  proposedChanges: ProposedChange[];
  rejectedSignals: RejectedSignal[];
  safetyNotes: string[];
};

const TOP_KEYS = new Set(["version", "proposalId", "runId", "sourceReviewId", "sourceTaskId",
  "generatedAt", "inputSummary", "status", "proposedChanges", "rejectedSignals", "safetyNotes"]);

const INPUT_SUMMARY_KEYS = new Set(["proofGapCount", "feedbackSignalCount", "artifactIds", "obligationIds", "gateIds"]);

const CHANGE_KEYS = new Set(["changeId", "kind", "target", "reason", "evidencePointers",
  "expectedEffect", "riskLevel", "requiresHumanApproval"]);

const REJECTED_KEYS = new Set(["signalId", "reason"]);

const VALID_STATUSES = new Set(["proposed", "empty", "rejected"]);
const VALID_RISK = new Set(["low", "medium"]);

const FORBIDDEN_SENTINELS = [
  "RAW_DATASET_SENTINEL", "RAW_PAPER_BODY_SENTINEL",
  "Host final answer body", "diff --git", "terminalVerdictStatus",
  "normproof.context-bundle", "openObligationCards"
];

function requireNonEmptyString(v: unknown, name: string): string {
  if (typeof v !== "string" || v.length === 0) throw new Error(`${name} must be non-empty string`);
  return v;
}

function requireNonNegInt(v: unknown, name: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || !Number.isInteger(v) || v < 0) throw new Error(`${name} must be non-negative integer`);
  return v;
}

function requireBool(v: unknown, name: string): boolean {
  if (typeof v !== "boolean") throw new Error(`${name} must be boolean`);
  return v;
}

function requireStringArray(v: unknown, name: string): void {
  if (!Array.isArray(v)) throw new Error(`${name} must be array`);
  for (let i = 0; i < v.length; i++) {
    if (typeof v[i] !== "string") throw new Error(`${name}[${i}] must be string`);
  }
}

export function validateFeedbackToNormProposal(data: unknown): FeedbackToNormProposalV0 {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error("must be object");
  const obj = data as Record<string, unknown>;

  for (const k of TOP_KEYS) { if (!(k in obj)) throw new Error(`missing required field: ${k}`); }
  for (const k of Object.keys(obj)) { if (!TOP_KEYS.has(k)) throw new Error(`unknown field: ${k}`); }

  if (obj.version !== FEEDBACK_TO_NORM_PROPOSAL_VERSION) throw new Error(`version must be ${FEEDBACK_TO_NORM_PROPOSAL_VERSION}`);
  requireNonEmptyString(obj.proposalId, "proposalId");
  requireNonEmptyString(obj.runId, "runId");
  requireNonEmptyString(obj.sourceReviewId, "sourceReviewId");
  requireNonEmptyString(obj.sourceTaskId, "sourceTaskId");
  requireNonEmptyString(obj.generatedAt, "generatedAt");

  if (!VALID_STATUSES.has(obj.status as string)) throw new Error(`status must be proposed/empty/rejected, got: ${obj.status}`);

  if (!Array.isArray(obj.safetyNotes)) throw new Error("safetyNotes must be array");
  for (let i = 0; i < obj.safetyNotes.length; i++) {
    if (typeof obj.safetyNotes[i] !== "string" || !obj.safetyNotes[i]) throw new Error(`safetyNotes[${i}] must be non-empty string`);
  }

  // Validate inputSummary
  const is = obj.inputSummary as Record<string, unknown>;
  if (typeof is !== "object" || is === null) throw new Error("inputSummary must be object");
  for (const k of INPUT_SUMMARY_KEYS) { if (!(k in is)) throw new Error(`inputSummary missing: ${k}`); }
  for (const k of Object.keys(is)) { if (!INPUT_SUMMARY_KEYS.has(k)) throw new Error(`inputSummary unknown: ${k}`); }
  requireNonNegInt(is.proofGapCount, "inputSummary.proofGapCount");
  requireNonNegInt(is.feedbackSignalCount, "inputSummary.feedbackSignalCount");
  requireStringArray(is.artifactIds, "inputSummary.artifactIds");
  for (const id of is.artifactIds as string[]) { if (!id) throw new Error("inputSummary.artifactIds element must not be empty"); }
  requireStringArray(is.obligationIds, "inputSummary.obligationIds");
  for (const id of is.obligationIds as string[]) { if (!id) throw new Error("inputSummary.obligationIds element must not be empty"); }
  requireStringArray(is.gateIds, "inputSummary.gateIds");
  for (const id of is.gateIds as string[]) { if (!id) throw new Error("inputSummary.gateIds element must not be empty"); }

  // Validate proposedChanges
  if (!Array.isArray(obj.proposedChanges)) throw new Error("proposedChanges must be array");
  for (let i = 0; i < obj.proposedChanges.length; i++) {
    const ch = (obj.proposedChanges as unknown[])[i] as Record<string, unknown>;
    if (typeof ch !== "object" || ch === null) throw new Error(`proposedChanges[${i}] must be object`);
    for (const k of CHANGE_KEYS) { if (!(k in ch)) throw new Error(`proposedChanges[${i}] missing: ${k}`); }
    for (const k of Object.keys(ch)) { if (!CHANGE_KEYS.has(k)) throw new Error(`proposedChanges[${i}] unknown: ${k}`); }

    requireNonEmptyString(ch.changeId, `proposedChanges[${i}].changeId`);
    requireNonEmptyString(ch.kind, `proposedChanges[${i}].kind`);
    requireNonEmptyString(ch.target, `proposedChanges[${i}].target`);
    requireNonEmptyString(ch.reason, `proposedChanges[${i}].reason`);
    requireStringArray(ch.evidencePointers, `proposedChanges[${i}].evidencePointers`);
    for (const ep of ch.evidencePointers as string[]) { if (!ep) throw new Error(`proposedChanges[${i}].evidencePointers element must not be empty`); }
    requireNonEmptyString(ch.expectedEffect, `proposedChanges[${i}].expectedEffect`);
    if (!VALID_RISK.has(ch.riskLevel as string)) throw new Error(`proposedChanges[${i}].riskLevel must be low/medium`);
    if (ch.requiresHumanApproval !== true) throw new Error(`proposedChanges[${i}].requiresHumanApproval must be true`);
  }

  // Validate rejectedSignals
  if (!Array.isArray(obj.rejectedSignals)) throw new Error("rejectedSignals must be array");
  for (let i = 0; i < obj.rejectedSignals.length; i++) {
    const rs = (obj.rejectedSignals as unknown[])[i] as Record<string, unknown>;
    if (typeof rs !== "object" || rs === null) throw new Error(`rejectedSignals[${i}] must be object`);
    for (const k of REJECTED_KEYS) { if (!(k in rs)) throw new Error(`rejectedSignals[${i}] missing: ${k}`); }
    for (const k of Object.keys(rs)) { if (!REJECTED_KEYS.has(k)) throw new Error(`rejectedSignals[${i}] unknown: ${k}`); }
    requireNonEmptyString(rs.signalId, `rejectedSignals[${i}].signalId`);
    requireNonEmptyString(rs.reason, `rejectedSignals[${i}].reason`);
  }

  const json = JSON.stringify(obj);
  if (json.length > 100_000) throw new Error("must be compact (<100KB)");
  for (const s of FORBIDDEN_SENTINELS) { if (json.includes(s)) throw new Error(`must not contain: ${s}`); }

  return obj as unknown as FeedbackToNormProposalV0;
}
