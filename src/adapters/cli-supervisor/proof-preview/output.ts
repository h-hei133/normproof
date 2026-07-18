import type { SupervisorProofPreviewResult } from "./execution.js";

const MAX_OUTPUT_IDENTITIES = 64;
const MAX_SCALAR_BYTES = 256;
const MAX_IDENTITY_BYTES = 128;
const MAX_IDENTITY_LIST_BYTES = 1_536;
const MAX_OUTPUT_BYTES = 8_192;

function truncateUtf8(input: string, maxBytes: number, sanitize = true): string {
  const normalized = sanitize
    ? input.replace(/[\u0000-\u001f\u007f]/gu, "?")
    : input;
  if (Buffer.byteLength(normalized, "utf8") <= maxBytes) return normalized;
  const suffix = "...";
  let output = "";
  for (const character of normalized) {
    if (Buffer.byteLength(`${output}${character}${suffix}`, "utf8") > maxBytes) break;
    output += character;
  }
  return `${output}${suffix}`;
}

function value(input: string | null): string {
  return truncateUtf8(input ?? "none", MAX_SCALAR_BYTES);
}

function identities(input: readonly string[]): string {
  const seen = new Set<string>();
  let output = "";
  for (const identity of [...new Set(input)].sort((left, right) => left.localeCompare(right))) {
    const bounded = truncateUtf8(identity, MAX_IDENTITY_BYTES);
    if (seen.has(bounded)) continue;
    const candidate = output === "" ? bounded : `${output},${bounded}`;
    if (Buffer.byteLength(candidate, "utf8") > MAX_IDENTITY_LIST_BYTES) break;
    output = candidate;
    seen.add(bounded);
    if (seen.size >= MAX_OUTPUT_IDENTITIES) break;
  }
  return output;
}

export function renderSupervisorProofPreviewResult(
  result: SupervisorProofPreviewResult
): string {
  const rendered = [
    "normproof proof preview",
    `previewStatus=${result.status}`,
    `previewReason=${value(result.reason)}`,
    `mutationPerformed=${result.mutationPerformed}`,
    `proofArtifactsWritten=${result.proofArtifactsWritten}`,
    `finalizationAllowed=${result.finalizationAllowed}`,
    `quarantineRequired=${result.quarantineRequired}`,
    `previewId=${value(result.previewId)}`,
    `runId=${value(result.runId)}`,
    `admissionSourceId=${value(result.admissionSourceId)}`,
    `admissionAttemptId=${value(result.admissionAttemptId)}`,
    `projectedEvidenceCount=${result.projectedEvidenceCount}`,
    `blockedEvidenceCount=${result.blockedEvidenceCount}`,
    `baselineVerdictStatus=${value(result.baselineVerdictStatus)}`,
    `integratedVerdictStatus=${value(result.integratedVerdictStatus)}`,
    `newlySatisfiedObligationIds=${identities(result.newlySatisfiedObligationIds)}`,
    `stillOpenObligationIds=${identities(result.stillOpenObligationIds)}`,
    `regressedObligationIds=${identities(result.regressedObligationIds)}`,
    `previewAuditStatus=${result.previewAuditStatus}`
  ].join("\n");
  return truncateUtf8(rendered, MAX_OUTPUT_BYTES, false);
}
