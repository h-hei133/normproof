import type { RunInputs, EvidenceContentReader } from "../../../contracts/base/types.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import type { CompiledObligation, EvaluatedObligation } from "../compiled-obligations.js";
import { isEvidencePresent } from "../../../core/evidence-helpers.js";

export async function evaluateEvidencePresenceOnly(
  compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  _reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const evidenceIds = compiled.requiredEvidence;
  const missingEvidence: string[] = [];
  const presentEvidence: string[] = [];

  for (const evId of evidenceIds) {
    const isPresent = isEvidencePresent(inputs, evId);
    if (isPresent) {
      presentEvidence.push(evId);
    } else {
      missingEvidence.push(evId);
    }
  }

  if (missingEvidence.length > 0) {
    return {
      status: "missing",
      evidenceIds: presentEvidence,
      reason: `Required evidence [${missingEvidence.join(", ")}] is missing for obligation ${compiled.id}.`,
      proofGap: {
        kind: "missing_evidence",
        reason: `Required evidence [${missingEvidence.join(", ")}] is missing for obligation ${compiled.id}.`,
        requiredEvidenceId: missingEvidence[0]
      }
    };
  }

  return {
    status: "satisfied",
    evidenceIds: presentEvidence,
    reason: `Required evidence [${evidenceIds.join(", ")}] for ${compiled.id} is present.`
  };
}
