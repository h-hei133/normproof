import {
  auditSidecarShadowBindingArtifact,
  buildSidecarShadowBindingArtifact,
  stringifySidecarShadowBindingArtifact,
  validateSidecarShadowBindingArtifact,
  validateSidecarShadowBindingArtifactAuditResult,
  type SidecarShadowBindingArtifact,
  type SidecarShadowBindingArtifactAuditResult,
  type SidecarShadowBindingArtifactPolicy
} from "../../../contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.js";
import {
  type ProofOwnedShadowBindingAuditResult,
  type ProofOwnedShadowBindingResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import {
  type ShadowLedgerBindingAuditResult,
  type ShadowLedgerBindingResult
} from "../../../contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";

export type ProjectDevelopmentSidecarShadowBindingArtifactOutputInput = {
  policy: SidecarShadowBindingArtifactPolicy;
  shadowBindingResult: ProofOwnedShadowBindingResult;
  shadowBindingAudit: ProofOwnedShadowBindingAuditResult;
  shadowLedgerBindingResult: ShadowLedgerBindingResult;
  shadowLedgerBindingAudit: ShadowLedgerBindingAuditResult;
};

export type ProjectDevelopmentSidecarShadowBindingArtifactOutput = {
  artifactName: typeof import("../../../contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.js").SIDECAR_SHADOW_BINDING_ARTIFACT_NAME;
  artifact: SidecarShadowBindingArtifact;
  artifactText: string;
  artifactAudit: SidecarShadowBindingArtifactAuditResult;
};

export function buildProjectDevelopmentSidecarShadowBindingArtifactOutput(
  input: ProjectDevelopmentSidecarShadowBindingArtifactOutputInput
): ProjectDevelopmentSidecarShadowBindingArtifactOutput {
  const artifact = validateSidecarShadowBindingArtifact(
    buildSidecarShadowBindingArtifact(
      input.policy,
      input.shadowBindingResult,
      input.shadowBindingAudit,
      input.shadowLedgerBindingResult,
      input.shadowLedgerBindingAudit
    )
  );
  const artifactAudit = validateSidecarShadowBindingArtifactAuditResult(auditSidecarShadowBindingArtifact(input.policy, artifact));
  return {
    artifactName: artifact.artifactName,
    artifact,
    artifactText: stringifySidecarShadowBindingArtifact(artifact),
    artifactAudit
  };
}
