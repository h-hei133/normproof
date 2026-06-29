import type { EvidenceAuthority } from "../contracts/types.js";
import type { TaskIR } from "../contracts/task-ir-contracts.js";

/** Artifact requirement status mirroring evidence presence in the compact input set. */
export type ArtifactRequirementStatus = "required" | "present" | "missing" | "invalid";

export type ArtifactRequirement = {
  artifactId: string;
  kind: string;
  requiredEvidenceId: string;
  requiredAuthority: EvidenceAuthority;
  relatedGateIds: string[];
  relatedObligationIds: string[];
  status: ArtifactRequirementStatus;
  reason: string;
};

/** Compact evidence presence input for the compiler. */
export type CompilerEvidenceInput = {
  evidenceId: string;
  present: boolean;
  authority: EvidenceAuthority;
};

/** Compact obligation metadata extracted from an existing norm profile. */
export type CompilerObligationMeta = {
  obligationId: string;
  requiredEvidenceId: string;
  requiredAuthority: EvidenceAuthority;
};

/** Explicit compact validation failure metadata — the ONLY source of `invalid` status. */
export type CompilerValidationMeta = {
  evidenceId: string;
  valid: boolean;
  reason?: string;
};

export type CompilerInput = {
  taskIR: TaskIR;
  evidence: CompilerEvidenceInput[];
  obligations: CompilerObligationMeta[];
  validationMeta?: CompilerValidationMeta[];
};

function evidencePresent(evidence: CompilerEvidenceInput[], evidenceId: string): boolean {
  return evidence.some((e) => e.evidenceId === evidenceId && e.present);
}

function findValidationMeta(meta: CompilerValidationMeta[], evidenceId: string): CompilerValidationMeta | undefined {
  return meta.find((m) => m.evidenceId === evidenceId);
}

/**
 * Compiles artifact requirements from a compact Task IR and existing norm profile obligation metadata.
 * Treats requiredEvidenceIds as artifact ids for v0.30.
 * Present evidence → present. Missing or present-false → missing.
 * invalid only from explicit compact validation failure metadata (never from A3/A4 authority).
 * Artifact requirements are diagnostics, not proof sources.
 * They do not close obligations or decide terminal truth.
 */
export function compileArtifactRequirements(input: CompilerInput): ArtifactRequirement[] {
  const { taskIR, evidence, obligations, validationMeta = [] } = input;
  const requirements: ArtifactRequirement[] = [];

  for (const artifactId of taskIR.requiredArtifactIds) {
    const present = evidencePresent(evidence, artifactId);

    // Find related obligations
    const relatedObligations = obligations.filter((o) => o.requiredEvidenceId === artifactId);
    const relatedObligationIds = relatedObligations.map((o) => o.obligationId);
    const requiredAuthority = relatedObligations.length > 0
      ? relatedObligations[0].requiredAuthority
      : "A0";

    // Related gates from task IR
    const relatedGateIds = [...taskIR.requiredGateIds];

    let status: ArtifactRequirementStatus;
    let reason: string;

    if (!present) {
      status = "missing";
      reason = `Evidence ${artifactId} is missing or not present`;
    } else {
      // Check explicit validation failure metadata for invalid status
      const validation = findValidationMeta(validationMeta, artifactId);
      if (validation && !validation.valid) {
        status = "invalid";
        reason = validation.reason ?? `Validation failed for ${artifactId}`;
      } else {
        status = "present";
        reason = `Evidence ${artifactId} is present`;
      }
    }

    requirements.push({
      artifactId,
      kind: "evidence",
      requiredEvidenceId: artifactId,
      requiredAuthority,
      relatedGateIds,
      relatedObligationIds,
      status,
      reason
    });
  }

  return requirements;
}
