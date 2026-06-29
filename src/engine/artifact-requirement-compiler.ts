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

export type CompilerInput = {
  taskIR: TaskIR;
  evidence: CompilerEvidenceInput[];
  obligations: CompilerObligationMeta[];
};

function evidencePresent(evidence: CompilerEvidenceInput[], evidenceId: string): boolean {
  return evidence.some((e) => e.evidenceId === evidenceId && e.present);
}

function evidenceAuthority(evidence: CompilerEvidenceInput[], evidenceId: string): EvidenceAuthority | undefined {
  return evidence.find((e) => e.evidenceId === evidenceId)?.authority;
}

/**
 * Compiles artifact requirements from a compact Task IR and existing norm profile obligation metadata.
 * Treats requiredEvidenceIds as artifact ids for v0.30.
 * Present evidence → present. Missing or present-false → missing.
 * Artifact requirements are diagnostics, not proof sources.
 * They do not close obligations or decide terminal truth.
 */
export function compileArtifactRequirements(input: CompilerInput): ArtifactRequirement[] {
  const { taskIR, evidence, obligations } = input;
  const requirements: ArtifactRequirement[] = [];

  for (const artifactId of taskIR.requiredArtifactIds) {
    const present = evidencePresent(evidence, artifactId);
    const authority = evidenceAuthority(evidence, artifactId);

    // Find related obligations
    const relatedObligations = obligations.filter((o) => o.requiredEvidenceId === artifactId);
    const relatedObligationIds = relatedObligations.map((o) => o.obligationId);
    const requiredAuthority = relatedObligations.length > 0
      ? relatedObligations[0].requiredAuthority
      : "A0";

    // Related gates: start with task's required gate ids; narrow later
    const relatedGateIds = taskIR.requiredGateIds.filter(() => true);

    let status: ArtifactRequirementStatus;
    let reason: string;

    if (!present) {
      status = "missing";
      reason = `Evidence ${artifactId} is missing or not present`;
    } else if (authority && INSUFFICIENT_AUTHORITIES.has(authority)) {
      status = "invalid";
      reason = `Evidence ${artifactId} has insufficient authority ${authority}`;
    } else {
      status = "present";
      reason = `Evidence ${artifactId} is present`;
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

const INSUFFICIENT_AUTHORITIES: ReadonlySet<EvidenceAuthority> = new Set(["A3", "A4"]);
