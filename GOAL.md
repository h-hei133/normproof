# v0.82 Goal: Continuous Integration Status Pointer Policy Contract

NormProof v0.82 should add a Continuous Integration status pointer policy contract for project-development feedback.

This milestone is the last planned metadata policy before proof-owned evidence binding readiness work.

This is contract and metadata audit work.

This is not real Continuous Integration invocation.

This is not command execution.

This is not command output validation.

This is not real diff validation.

This is not real file scanning.

This is not file body reading.

This does not write proof artifacts.

This does not write verdict.json.

This does not write ledger.json.

This does not write context-bundle.json.

This does not close obligations.

This does not make metadata into proof evidence.

1. Purpose

v0.81 defined verification command observation policy metadata.

The next safe step is to define Continuous Integration status pointer policy metadata.

Continuous Integration status metadata is high risk because provider status, job names, logs, artifacts, host summaries, and copied check results can look like proof without being proof-owned evidence.

The v0.82 contract must make Continuous Integration status readiness explicit without invoking Continuous Integration.

The policy must require provider id, run id, job id, check name, status evidence, conclusion evidence, commit evidence, branch evidence, optional log pointer metadata, optional artifact pointer metadata, command observation link checks, authority checks, and proof-owned boundary flags.

The policy must not invoke Continuous Integration.

The policy must not read Continuous Integration logs.

The policy must not validate real job output.

The policy must not execute commands.

The policy must not parse real diff content.

The policy must not read file bodies.

The policy must not write ledger entries.

The policy must not satisfy obligations.

The policy must not finalize completion.

2. Required Contract

Add a Continuous Integration status pointer policy contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.82
- Continuous Integration status pointer policy
- Continuous Integration status pointer descriptor
- Continuous Integration status readiness result
- Continuous Integration status policy audit result
- parser and validator functions
- pure readiness builder
- pure policy audit
- central export from src/contracts/index.ts

Suggested path:

src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts

Suggested test path:

test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts

3. Required Policy Shape

The policy should include:

- contract
- version
- policyId
- runId
- sessionId
- loopId
- commandReadinessResultId
- allowedProviderIds
- deniedProviderIds
- allowedCheckNames
- deniedCheckNames
- requiredProviderId
- requiredCiRunId
- requiredCiJobId
- requiredCheckName
- requiredStatusEvidenceId
- requiredConclusionEvidenceId
- requiredCommitShaEvidenceId
- requiredBranchEvidenceId
- requiredLogPointerId
- requiredArtifactPointerId
- maxStatusPointerCount
- rawLogAllowed
- rawArtifactAllowed
- hostSummaryAllowedAsProof
- proofOwnerRequired
- ciInvocationAllowed
- commandExecutionAllowed
- ledgerWriteAllowed
- obligationClosureAllowed
- rawContentAllowed
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Required values:

- rawLogAllowed false
- rawArtifactAllowed false
- hostSummaryAllowedAsProof false
- proofOwnerRequired true
- ciInvocationAllowed false
- commandExecutionAllowed false
- ledgerWriteAllowed false
- obligationClosureAllowed false
- rawContentAllowed false
- currentBehaviorUnchanged true
- proofSurfaceBehaviorUnchanged true
- noRuntimeProofBehavior true

4. Required Descriptor Shape

Each descriptor should include:

- descriptorId
- sourceCommandDescriptorId
- sourceCommandReadinessResultId
- providerId
- ciRunId
- ciJobId
- checkName
- statusEvidenceId
- conclusionEvidenceId
- commitShaEvidenceId
- branchEvidenceId
- logPointerId
- artifactPointerId
- ciStatusKind
- ciReadinessStatus
- blockedReason
- expectedAuthority
- pointerKind
- rawContentAllowed

Allowed ciStatusKind values:

- declared
- observed
- missing
- denied
- unknown

Allowed ciReadinessStatus values:

- ready_for_policy
- waiting_for_evidence
- blocked_by_policy
- failed_metadata_check

Allowed blockedReason values:

- none
- missing_provider_id
- missing_ci_run_id
- missing_ci_job_id
- missing_check_name
- missing_status_evidence
- missing_conclusion_evidence
- missing_commit_sha_evidence
- missing_branch_evidence
- missing_log_pointer
- missing_artifact_pointer
- provider_denied
- provider_unknown
- check_name_denied
- check_name_unknown
- command_policy_not_ready
- authority_mismatch
- unsupported_pointer_kind
- duplicate_status_pointer_id
- metadata_not_compact

Allowed expectedAuthority values:

- A0
- A1
- A2
- A3
- A4

Allowed pointerKind values:

- ci_status_pointer
- ci_conclusion_pointer
- artifact_pointer
- external_status_pointer

Validation rules:

- ready_for_policy requires blockedReason none
- ready_for_policy requires expectedAuthority A0 or A1
- ready_for_policy requires pointerKind ci_status_pointer or ci_conclusion_pointer
- waiting_for_evidence requires blockedReason not none
- blocked_by_policy requires blockedReason not none
- failed_metadata_check requires blockedReason not none
- ciStatusKind declared or observed may be ready only when required evidence ids are present
- ciStatusKind denied must be blocked_by_policy
- ciStatusKind missing must be waiting_for_evidence
- ciStatusKind unknown must not be ready
- rawContentAllowed must be false

5. Required Readiness Result Shape

The readiness result should include:

- contract
- version
- readinessResultId
- policyId
- commandReadinessResultId
- status
- descriptors
- readyDescriptorIds
- waitingDescriptorIds
- blockedDescriptorIds
- failedDescriptorIds
- providerIds
- ciRunIds
- ciJobIds
- checkNames
- statusEvidenceIds
- conclusionEvidenceIds
- commitShaEvidenceIds
- branchEvidenceIds
- logPointerIds
- artifactPointerIds
- canInvokeContinuousIntegration
- canReadContinuousIntegrationLog
- canValidateContinuousIntegrationOutput
- canBindToProof
- canWriteLedger
- canCloseObligations
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed status values:

- ready
- partial
- blocked
- failed

Required values:

- canInvokeContinuousIntegration false
- canReadContinuousIntegrationLog false
- canValidateContinuousIntegrationOutput false
- canBindToProof false
- canWriteLedger false
- canCloseObligations false

The result is compact metadata only.

The result must not invoke Continuous Integration.

The result must not read logs.

The result must not validate real job output.

The result must not write proof artifacts.

The result must not claim proof completion.

6. Required Policy Audit Shape

The audit result should include:

- auditVersion
- status
- readinessResultId
- policyId
- checkedDescriptorIds
- checkedStatusPointerIds
- missingProviderIds
- missingRunIds
- missingJobIds
- missingCheckNames
- missingStatusEvidenceIds
- missingConclusionEvidenceIds
- missingCommitShaEvidenceIds
- missingBranchEvidenceIds
- missingLogPointerIds
- missingArtifactPointerIds
- deniedProviderIds
- unknownProviderIds
- deniedCheckNameIds
- unknownCheckNameIds
- authorityMismatchDescriptorIds
- unsupportedPointerKindDescriptorIds
- duplicateStatusPointerIds
- invalidBoundaryFlagIds
- unsafeMetadataIds
- notes
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.82.

Allowed audit status values:

- passed
- partial
- blocked
- failed

The audit should return:

- passed when every descriptor is ready_for_policy, status pointer ids are unique, required evidence ids are present, provider and check name are allowed, and all boundary flags are safe
- partial when one or more descriptors are waiting_for_evidence and none are blocked or failed
- blocked when any descriptor is blocked_by_policy
- failed when shape validation fails, duplicate status pointer ids exist, required evidence is missing for ready descriptors, authority mismatch exists, unsupported pointer kind exists, unsafe metadata exists, or boundary flags are unsafe

7. Required Pure Readiness Builder

Add a pure function that builds the Continuous Integration status readiness result from:

- Continuous Integration status pointer policy
- v0.81 verification command readiness result
- v0.81 verification command policy audit result

The builder should only inspect compact metadata passed as arguments.

It should not inspect the real filesystem.

It should not scan directories.

It should not read file bodies.

It should not parse real diffs.

It should not execute commands.

It should not validate real command output.

It should not invoke Continuous Integration.

It should not read Continuous Integration logs.

It should not call runtime.

It should not call adapters.

It should not write artifacts.

Builder rules:

- ready command descriptor plus passed command audit plus required provider id plus run id plus job id plus check name plus status evidence plus conclusion evidence plus commit evidence plus branch evidence maps to ready_for_policy
- waiting command descriptor maps to waiting_for_evidence
- blocked command descriptor maps to blocked_by_policy
- failed command descriptor maps to failed_metadata_check
- expectedAuthority A2, A3, or A4 maps to blocked_by_policy with authority_mismatch
- pointerKind outside ci_status_pointer or ci_conclusion_pointer maps to blocked_by_policy with unsupported_pointer_kind
- missing provider id maps to waiting_for_evidence
- missing run id maps to waiting_for_evidence
- missing job id maps to waiting_for_evidence
- missing check name maps to waiting_for_evidence
- missing status evidence maps to waiting_for_evidence
- missing conclusion evidence maps to waiting_for_evidence
- missing commit sha evidence maps to waiting_for_evidence
- missing branch evidence maps to waiting_for_evidence
- denied provider maps to blocked_by_policy
- denied check name maps to blocked_by_policy
- unknown provider maps to waiting_for_evidence
- unknown check name maps to waiting_for_evidence
- duplicate status pointer id maps to failed_metadata_check
- every descriptor keeps rawContentAllowed false
- result keeps canInvokeContinuousIntegration false
- result keeps canReadContinuousIntegrationLog false
- result keeps canValidateContinuousIntegrationOutput false
- result keeps canBindToProof false
- result keeps canWriteLedger false
- result keeps canCloseObligations false

8. Required Pure Policy Audit

Add a pure audit for the Continuous Integration status readiness result.

The audit should check:

- policy validates
- readiness result validates
- descriptor ids are unique
- status pointer ids are unique
- each sourceCommandDescriptorId exists in v0.81 command readiness result
- each ready descriptor has provider id
- each ready descriptor has run id
- each ready descriptor has job id
- each ready descriptor has check name
- each ready descriptor has status evidence id
- each ready descriptor has conclusion evidence id
- each ready descriptor has commit sha evidence id
- each ready descriptor has branch evidence id
- each ready descriptor has expectedAuthority A0 or A1
- each ready descriptor has pointerKind ci_status_pointer or ci_conclusion_pointer
- denied providers are blocked
- unknown providers are not ready
- denied check names are blocked
- unknown check names are not ready
- canInvokeContinuousIntegration is false
- canReadContinuousIntegrationLog is false
- canValidateContinuousIntegrationOutput is false
- canBindToProof is false
- canWriteLedger is false
- canCloseObligations is false
- metadata flags remain true
- no raw log is present
- no raw artifact is present
- no host summary is accepted as proof
- no raw content is present
- no metadata claims proof evidence
- no metadata claims obligation closure
- no metadata claims real task completion

9. Capability Map Update

Update the capability map minimally.

Add Continuous Integration status pointer policy contract as implemented with contract-level.

Add Continuous Integration status readiness builder as implemented with metadata-only.

Add Continuous Integration status policy audit as implemented with metadata-only.

Keep verification command observation policy contract implemented.

Keep deterministic diff evidence policy contract implemented.

Keep proof-owned evidence pointer handoff contract implemented.

Keep production active runtime loop not implemented.

Keep real command execution adapter not implemented.

Keep real file scanning adapter not implemented.

Keep real file reading adapter not implemented.

Keep real diff validation adapter not implemented.

Keep real Continuous Integration invocation not implemented.

Keep feedback metadata as proof evidence not implemented.

Keep controlled scaffold metadata as proof evidence not implemented.

Keep source-pack metadata as proof evidence not implemented.

Keep alignment metadata as proof evidence not implemented.

Keep dogfood v2 metadata as proof evidence not implemented.

Keep context budget metadata as proof evidence not implemented.

Keep metadata verifier output as proof evidence not implemented.

Keep metadata verifier completion finalization not implemented.

Keep full database-development source pack not implemented.

Keep full academic-research source pack not implemented.

Keep full reverse-research source pack not implemented.

10. System Map Update

Update docs/architecture/current-implementation-system-map.md minimally.

Add v0.82 to the current metadata chain.

Add Continuous Integration status pointer policy contract, readiness builder, and policy audit rows after the v0.81 verification command observation policy audit row.

Keep the next direction section accurate.

The next likely direction after v0.82 should be proof-owned evidence binding readiness rule.

Do not describe real Continuous Integration invocation as implemented.

Do not describe command execution as implemented.

Do not describe command output validation as implemented.

Do not describe real diff validation as implemented.

Do not describe proof evidence binding as implemented.

Do not describe ledger writing as implemented.

Do not describe obligation closure as implemented.

Do not describe real file scanning as implemented.

Do not describe file body reading as implemented.

11. Required Tests

Add focused tests proving:

- valid Continuous Integration status pointer policy validates
- valid Continuous Integration status descriptor validates
- valid Continuous Integration status readiness result validates
- valid Continuous Integration status policy audit result validates
- parser functions validate JSON text
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid status values are rejected
- invalid provider ids are rejected when denied
- invalid check names are rejected when denied
- invalid pointerKind values are rejected
- invalid expectedAuthority values are rejected
- invalid blockedReason values are rejected
- rawLogAllowed true is rejected
- rawArtifactAllowed true is rejected
- hostSummaryAllowedAsProof true is rejected
- proofOwnerRequired false is rejected
- ciInvocationAllowed true is rejected
- commandExecutionAllowed true is rejected
- ledgerWriteAllowed true is rejected
- obligationClosureAllowed true is rejected
- rawContentAllowed true is rejected
- canInvokeContinuousIntegration true is rejected
- canReadContinuousIntegrationLog true is rejected
- canValidateContinuousIntegrationOutput true is rejected
- canBindToProof true is rejected
- canWriteLedger true is rejected
- canCloseObligations true is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- raw Continuous Integration log carrier field names are rejected
- raw artifact carrier field names are rejected
- raw content sentinels are rejected
- proof evidence claims are rejected
- obligation closure claims are rejected
- real task completion claims are rejected
- ready descriptor with blockedReason not none is rejected
- ready descriptor with expectedAuthority A2 is rejected
- ready descriptor with expectedAuthority A3 is rejected
- ready descriptor with expectedAuthority A4 is rejected
- ready descriptor with unsupported pointerKind is rejected
- denied provider with blockedReason none is rejected
- denied check name with blockedReason none is rejected
- missing Continuous Integration status cannot be ready
- unknown Continuous Integration status cannot be ready
- pure builder returns ready
- pure builder returns partial for missing conclusion evidence
- pure builder returns partial for missing branch evidence
- pure builder returns blocked for denied provider
- pure builder returns blocked for denied check name
- pure builder returns blocked for authority mismatch
- pure builder returns blocked for unsupported pointer kind
- pure builder returns failed for duplicate status pointer ids
- pure builder returns failed for failed command policy audit
- pure audit returns passed
- pure audit returns partial
- pure audit returns blocked
- pure audit returns failed for duplicate status pointer ids
- pure audit returns failed for missing evidence on ready descriptor
- pure audit returns failed for unsafe boundary flags
- Continuous Integration status metadata is not proof evidence
- capability map marks Continuous Integration status pointer policy contract implemented
- capability map marks Continuous Integration status readiness builder implemented
- capability map marks Continuous Integration status policy audit implemented
- production active runtime loop remains not implemented
- real command execution adapter remains not implemented
- real file scanning adapter remains not implemented
- real file reading adapter remains not implemented
- real diff validation adapter remains not implemented
- real Continuous Integration invocation remains not implemented
- feedback metadata as proof evidence remains not implemented
- controlled scaffold metadata as proof evidence remains not implemented
- source-pack metadata as proof evidence remains not implemented
- alignment metadata as proof evidence remains not implemented
- dogfood v2 metadata as proof evidence remains not implemented
- context budget metadata as proof evidence remains not implemented
- metadata verifier output as proof evidence remains not implemented
- metadata verifier completion finalization remains not implemented
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup
- new files and content do not contain user specified reserved terms

12. Structure Rules

Keep project structure clean.

Reuse existing v0.81 verification command observation policy types and validators.

Reuse existing v0.80 deterministic diff policy types and validators only if needed.

Do not recreate common validation logic when an existing contract validator can be called safely.

Keep new source under the project-development feedback contract group.

Keep tests under test/contracts.

Use small local helpers only when they are policy-specific.

Use clear grouped exports.

Do not add large dependencies.

Do not add duplicate public owners for the same concept.

Do not change existing contract semantics.

13. Boundaries

Do not change product behavior.

Do not change proof runtime behavior.

Do not change RunInputs.

Do not change sidecar input shape.

Do not change sidecar result shape.

Do not change verdict semantics.

Do not change ledger semantics.

Do not change proof gap semantics.

Do not change repair request semantics.

Do not change project-development feedback profile behavior.

Do not change context budget semantics.

Do not change controlled scaffold semantics.

Do not change host resume protocol semantics.

Do not change host observation intake semantics.

Do not change workspace observation design semantics.

Do not change evidence bridge semantics.

Do not change metadata verifier semantics.

Do not change v0.77 inventory contract semantics.

Do not change v0.78 harness semantics.

Do not change v0.79 handoff semantics.

Do not change v0.80 diff policy semantics.

Do not change v0.81 command observation semantics.

Do not scan directories.

Do not read file bodies.

Do not parse real diffs.

Do not execute commands.

Do not validate real command output.

Do not invoke Continuous Integration.

Do not read Continuous Integration logs.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not close obligations.

Do not mark proof complete.

Do not introduce user specified reserved terms in file names or file contents.

14. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

15. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.82 Continuous Integration status pointer policy commit message.
