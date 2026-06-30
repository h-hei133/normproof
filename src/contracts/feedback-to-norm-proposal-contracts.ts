export const FEEDBACK_TO_NORM_PROPOSAL_VERSION = "0.1.0";

export type ProposedChange = {
  changeId: string;
  target: string;
  reason: string;
  severity: "advisory";
  requiresHumanApproval: true;
  source: { kind: string; detail?: string };
};

export type FeedbackToNormProposalV0 = {
  version: string;
  proposalId: string;
  taskId: string;
  summary: string;
  proposedChanges: ProposedChange[];
};

const PROPOSAL_KEYS = new Set(["version", "proposalId", "taskId", "summary", "proposedChanges"]);
const CHANGE_KEYS = new Set(["changeId", "target", "reason", "severity", "requiresHumanApproval", "source"]);
const SOURCE_KEYS = new Set(["kind", "detail"]);
const FORBIDDEN_SENTINELS = [
  "RAW_DATASET_SENTINEL", "RAW_PAPER_BODY_SENTINEL",
  "Host final answer body", "diff --git", "terminalVerdictStatus",
  "normproof.context-bundle", "openObligationCards"
];

export function validateFeedbackToNormProposal(data: unknown): FeedbackToNormProposalV0 {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error("FeedbackToNormProposalV0 must be object");
  const obj = data as Record<string, unknown>;

  for (const k of PROPOSAL_KEYS) { if (!(k in obj)) throw new Error(`missing required field: ${k}`); }
  for (const k of Object.keys(obj)) { if (!PROPOSAL_KEYS.has(k)) throw new Error(`unknown field: ${k}`); }

  if (obj.version !== FEEDBACK_TO_NORM_PROPOSAL_VERSION) throw new Error(`version must be ${FEEDBACK_TO_NORM_PROPOSAL_VERSION}`);
  if (typeof obj.proposalId !== "string" || !obj.proposalId) throw new Error("proposalId must be non-empty string");
  if (typeof obj.taskId !== "string" || !obj.taskId) throw new Error("taskId must be non-empty string");
  if (typeof obj.summary !== "string") throw new Error("summary must be string");

  if (!Array.isArray(obj.proposedChanges)) throw new Error("proposedChanges must be array");

  for (let i = 0; i < obj.proposedChanges.length; i++) {
    const c = (obj.proposedChanges as unknown[])[i];
    if (typeof c !== "object" || c === null) throw new Error(`proposedChanges[${i}] must be object`);
    const cm = c as Record<string, unknown>;

    for (const k of CHANGE_KEYS) { if (!(k in cm)) throw new Error(`proposedChanges[${i}] missing: ${k}`); }
    for (const k of Object.keys(cm)) { if (!CHANGE_KEYS.has(k)) throw new Error(`proposedChanges[${i}] unknown: ${k}`); }

    if (typeof cm.changeId !== "string" || !cm.changeId) throw new Error(`proposedChanges[${i}].changeId`);
    if (typeof cm.target !== "string" || !cm.target) throw new Error(`proposedChanges[${i}].target`);
    if (typeof cm.reason !== "string" || !cm.reason) throw new Error(`proposedChanges[${i}].reason`);
    if (cm.severity !== "advisory") throw new Error(`proposedChanges[${i}].severity must be advisory`);
    if (cm.requiresHumanApproval !== true) throw new Error(`proposedChanges[${i}].requiresHumanApproval must be true`);

    const src = cm.source as Record<string, unknown>;
    if (typeof src !== "object" || src === null) throw new Error(`proposedChanges[${i}].source must be object`);
    for (const k of Object.keys(src)) { if (!SOURCE_KEYS.has(k)) throw new Error(`proposedChanges[${i}].source unknown: ${k}`); }
    if (typeof src.kind !== "string" || !src.kind) throw new Error(`proposedChanges[${i}].source.kind`);
  }

  const json = JSON.stringify(obj);
  if (json.length > 100_000) throw new Error("must be compact (<100KB)");
  for (const s of FORBIDDEN_SENTINELS) { if (json.includes(s)) throw new Error(`must not contain: ${s}`); }

  return obj as unknown as FeedbackToNormProposalV0;
}
