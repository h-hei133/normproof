# v0.81 Goal: Verification Command Observation Policy Contract

NormProof v0.81 should add a verification command observation policy contract for project-development feedback.

This milestone defines the policy boundary for future command observation readiness.

This is a contract and metadata audit milestone.

This is not production active runtime loop integration.

This is not real command execution.

This is not real diff validation.

This is not real file scanning.

This is not file body reading.

This is not Continuous Integration invocation.

This does not write proof artifacts.

This does not write verdict.json.

This does not write ledger.json.

This does not write context-bundle.json.

This does not close obligations.

This does not make metadata into proof evidence.

1. Purpose

v0.80 defined deterministic diff evidence policy metadata.

The next safe step is to define verification command observation policy metadata.

Command metadata is high risk because raw command output, host summaries, undeclared commands, and missing exit-code evidence can look like proof without being proof-owned evidence.

The v0.81 contract must make command observation readiness explicit without executing a command.

The policy must require declared command evidence, command text evidence, exit code evidence, status evidence, output pointer metadata, allowed command class checks, authority checks, and proof-owned boundary flags.

The policy must not execute commands.

The policy must not validate real command output.

The policy must not call shell processes.

The policy must not call package scripts.

The policy must not call Continuous Integration.

The policy must not read file bodies.

The policy must not write ledger entries.

The policy must not satisfy obligations.

The policy must not finalize completion.

2. Required Contract

Add a verification command observation policy contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.81
- command observation policy
- command observation descriptor
- command readiness result
- command policy audit result
- parser and validator functions
- pure readiness builder
- pure policy audit
- central export from src/contracts/index.ts

Suggested path:

src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts

Suggested test path:

test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts

3. Required Command Observation Policy Shape

The policy should include:

- contract
- version
- policyId
- runId
- sessionId
- loopId
- diffReadinessResultId
- allowedCommandClasses
- deniedCommandClasses
- requiredDeclaredCommandId
- requiredCommandTextEvidenceId
- requiredExitCodeEvidenceId
- requiredStatusEvidenceId
- requiredOutputPointerId
- maxObservedCommandCount
- rawCommandOutputAllowed
- hostSummaryAllowedAsProof
- proofOwnerRequired
- commandExecutionAllowed
- ledgerWriteAllowed
- obligationClosureAllowed
- rawContentAllowed
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Required values:

- rawCommandOutputAllowed false
- hostSummaryAllowedAsProof false
- proofOwnerRequired true
- commandExecutionAllowed false
- ledgerWriteAllowed false
- obligationClosureAllowed false
- rawContentAllowed false
- currentBehaviorUnchanged true
- proofSurfaceBehaviorUnchanged true
- noRuntimeProofBehavior true

Allowed command classes:

- typecheck
- test
- benchmark
- lint
- build
- review
- unknown

4. Required Command Observation Descriptor Shape

Each descriptor should include:

- descriptorId
- sourceDiffDescriptorId
- sourceHandoffItemId
- declaredCommandId
- commandTextEvidenceId
- exitCodeEvidenceId
- statusEvidenceId
- outputPointerId
- commandClass
- commandObservationStatus
- commandReadinessStatus
- blockedReason
- expectedAuthority
- pointerKind
- rawContentAllowed

Allowed commandObservationStatus values:

- declared
- observed
- missing
- denied
- unknown

Allowed commandReadinessStatus values:

- ready_for_policy
- waiting_for_evidence
- blocked_by_policy
- failed_metadata_check

Allowed blockedReason values:

- none
- missing_declared_command
- missing_command_text_evidence
- missing_exit_code_evidence
- missing_status_evidence
- missing_output_pointer
- command_class_denied
- command_class_unknown
- diff_policy_not_ready
- authority_mismatch
- unsupported_pointer_kind
- duplicate_output_pointer_id
- metadata_not_compact

Allowed expectedAuthority values:

- A0
- A1
- A2
- A3
- A4

Allowed pointerKind values:

- verification_command_status
- verification_exit_code_status
- artifact_pointer
- external_status_pointer

Validation rules:

- ready_for_policy requires blockedReason none
- ready_for_policy requires expectedAuthority A0 or A1
- ready_for_policy requires pointerKind verification_command_status or verification_exit_code_status
- waiting_for_evidence requires blockedReason not none
- blocked_by_policy requires blockedReason not none
- failed_metadata_check requires blockedReason not none
- commandObservationStatus declared or observed may be ready only when required evidence ids are present
- commandObservationStatus denied must be blocked_by_policy
- commandObservationStatus missing must be waiting_for_evidence
- commandObservationStatus unknown must not be ready
- rawContentAllowed must be false

5. Required Command Readiness Result Shape

The readiness result should include:

- contract
- version
- readinessResultId
- policyId
- diffReadinessResultId
- status
- descriptors
- readyDescriptorIds
- waitingDescriptorIds
- blockedDescriptorIds
- failedDescriptorIds
- declaredCommandIds
- commandTextEvidenceIds
- exitCodeEvidenceIds
- statusEvidenceIds
- outputPointerIds
- canExecuteCommand
- canValidateCommandOutput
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

- canExecuteCommand false
- canValidateCommandOutput false
- canBindToProof false
- canWriteLedger false
- canCloseObligations false

The result is compact metadata only.

The result must not execute commands.

The result must not validate real command output.

The result must not write proof artifacts.

The result must not claim proof completion.

6. Required Command Policy Audit Shape

The audit result should include:

- auditVersion
- status
- readinessResultId
- policyId
- checkedDescriptorIds
- checkedOutputPointerIds
- missingDeclaredCommandIds
- missingCommandTextEvidenceIds
- missingExitCodeEvidenceIds
- missingStatusEvidenceIds
- missingOutputPointerIds
- deniedCommandClassIds
- unknownCommandClassIds
- authorityMismatchDescriptorIds
- unsupportedPointerKindDescriptorIds
- duplicateOutputPointerIds
- invalidBoundaryFlagIds
- unsafeMetadataIds
- notes
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.81.

Allowed audit status values:

- passed
- partial
- blocked
- failed

The audit should return:

- passed when every descriptor is ready_for_policy, output pointer ids are unique, required evidence ids are present, command class is allowed, and all boundary flags are safe
- partial when one or more descriptors are waiting_for_evidence and none are blocked or failed
- blocked when any descriptor is blocked_by_policy
- failed when shape validation fails, duplicate output pointer ids exist, required evidence is missing for ready descriptors, authority mismatch exists, unsupported pointer kind exists, unsafe metadata exists, or boundary flags are unsafe

7. Required Pure Readiness Builder

Add a pure function that builds the command readiness result from:

- command observation policy
- v0.80 diff readiness result
- v0.80 diff policy audit result

The builder should only inspect compact metadata passed as arguments.

It should not inspect the real filesystem.

It should not scan directories.

It should not read file bodies.

It should not parse real diffs.

It should not execute commands.

It should not validate real command output.

It should not call runtime.

It should not call adapters.

It should not call Continuous Integration.

It should not write artifacts.

Builder rules:

- ready diff descriptor plus passed diff audit plus required declared command id plus command text evidence plus exit code evidence plus status evidence plus output pointer maps to ready_for_policy
- waiting diff descriptor maps to waiting_for_evidence
- blocked diff descriptor maps to blocked_by_policy
- failed diff descriptor maps to failed_metadata_check
- expectedAuthority A2, A3, or A4 maps to blocked_by_policy with authority_mismatch
- pointerKind outside verification command or verification exit-code status maps to blocked_by_policy with unsupported_pointer_kind
- missing declared command maps to waiting_for_evidence
- missing command text evidence maps to waiting_for_evidence
- missing exit code evidence maps to waiting_for_evidence
- missing status evidence maps to waiting_for_evidence
- missing output pointer maps to waiting_for_evidence
- denied command class maps to blocked_by_policy
- unknown command class maps to waiting_for_evidence
- duplicate outputPointerId maps to failed_metadata_check
- every descriptor keeps rawContentAllowed false
- result keeps canExecuteCommand false
- result keeps canValidateCommandOutput false
- result keeps canBindToProof false
- result keeps canWriteLedger false
- result keeps canCloseObligations false

8. Required Pure Command Policy Audit

Add a pure audit for the command readiness result.

The audit should check:

- policy validates
- readiness result validates
- descriptor ids are unique
- output pointer ids are unique
- each sourceDiffDescriptorId exists in v0.80 diff readiness result
- each ready descriptor has declared command id
- each ready descriptor has command text evidence id
- each ready descriptor has exit code evidence id
- each ready descriptor has status evidence id
- each ready descriptor has output pointer id
- each ready descriptor has expectedAuthority A0 or A1
- each ready descriptor has pointerKind verification_command_status or verification_exit_code_status
- denied command classes are blocked
- unknown command classes are not ready
- canExecuteCommand is false
- canValidateCommandOutput is false
- canBindToProof is false
- canWriteLedger is false
- canCloseObligations is false
- metadata flags remain true
- no raw command output is present
- no host summary is accepted as proof
- no raw content is present
- no metadata claims proof evidence
- no metadata claims obligation closure
- no metadata claims real task completion

9. Capability Map Update

Update the capability map minimally.

Add verification command observation policy contract as implemented with contract-level.

Add verification command observation readiness builder as implemented with metadata-only.

Add verification command observation policy audit as implemented with metadata-only.

Keep deterministic diff evidence policy contract implemented.

Keep deterministic diff evidence readiness builder implemented.

Keep deterministic diff evidence policy audit implemented.

Keep production active runtime loop not implemented.

Keep real command execution adapter not implemented.

Keep real file scanning adapter not implemented.

Keep real file reading adapter not implemented.

Keep real diff validation adapter not implemented.

Keep real Continuous Integration invocation not implemented.

Keep feedback metadata as proof evidence not implemented.

Keep controlled scaffold metadata as proof evidence not implemented.

Keep metadata verifier output as proof evidence not implemented.

Keep metadata verifier completion finalization not implemented.

Keep full database-development source pack not implemented.

Keep full academic-research source pack not implemented.

Keep full reverse-research source pack not implemented.

10. System Map Update

Update docs/architecture/current-implementation-system-map.md minimally.

Add v0.81 to the current metadata chain.

Add verification command observation policy contract, readiness builder, and policy audit rows after the v0.80 deterministic diff evidence policy audit row.

Keep the next direction section accurate.

The next likely direction after v0.81 should be Continuous Integration status pointer policy contract.

Do not describe real command execution as implemented.

Do not describe command output validation as implemented.

Do not describe real diff validation as implemented.

Do not describe proof evidence binding as implemented.

Do not describe ledger writing as implemented.

Do not describe obligation closure as implemented.

Do not describe real file scanning as implemented.

Do not describe file body reading as implemented.

11. Required Tests

Add focused tests proving:

- valid command observation policy validates
- valid command observation descriptor validates
- valid command readiness result validates
- valid command policy audit result validates
- parser functions validate JSON text
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid status values are rejected
- invalid command class values are rejected
- invalid pointerKind values are rejected
- invalid expectedAuthority values are rejected
- invalid blockedReason values are rejected
- rawCommandOutputAllowed true is rejected
- hostSummaryAllowedAsProof true is rejected
- proofOwnerRequired false is rejected
- commandExecutionAllowed true is rejected
- ledgerWriteAllowed true is rejected
- obligationClosureAllowed true is rejected
- rawContentAllowed true is rejected
- canExecuteCommand true is rejected
- canValidateCommandOutput true is rejected
- canBindToProof true is rejected
- canWriteLedger true is rejected
- canCloseObligations true is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- raw command output carrier field names are rejected
- raw content sentinels are rejected
- proof evidence claims are rejected
- obligation closure claims are rejected
- real task completion claims are rejected
- ready descriptor with blockedReason not none is rejected
- ready descriptor with expectedAuthority A2 is rejected
- ready descriptor with expectedAuthority A3 is rejected
- ready descriptor with expectedAuthority A4 is rejected
- ready descriptor with unsupported pointerKind is rejected
- denied command class with blockedReason none is rejected
- missing command observation cannot be ready
- unknown command observation cannot be ready
- pure builder returns ready
- pure builder returns partial for missing exit code evidence
- pure builder returns partial for missing output pointer
- pure builder returns blocked for denied command class
- pure builder returns blocked for authority mismatch
- pure builder returns blocked for unsupported pointer kind
- pure builder returns failed for duplicate output pointer ids
- pure builder returns failed for failed diff policy audit
- pure audit returns passed
- pure audit returns partial
- pure audit returns blocked
- pure audit returns failed for duplicate output pointer ids
- pure audit returns failed for missing evidence on ready descriptor
- pure audit returns failed for unsafe boundary flags
- command observation metadata is not proof evidence
- capability map marks verification command observation policy contract implemented
- capability map marks verification command observation readiness builder implemented
- capability map marks verification command observation policy audit implemented
- production active runtime loop remains not implemented
- real command execution adapter remains not implemented
- real file scanning adapter remains not implemented
- real file reading adapter remains not implemented
- real diff validation adapter remains not implemented
- real Continuous Integration invocation remains not implemented
- feedback metadata as proof evidence remains not implemented
- controlled scaffold metadata as proof evidence remains not implemented
- metadata verifier output as proof evidence remains not implemented
- metadata verifier completion finalization remains not implemented
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup
- new files and content do not contain user specified reserved terms

12. Structure Rules

Keep project structure clean.

Reuse existing v0.80 deterministic diff policy types and validators.

Reuse existing v0.79 handoff types and validators only if needed.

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

Do not scan directories.

Do not read file bodies.

Do not parse real diffs.

Do not execute commands.

Do not validate real command output.

Do not call real Continuous Integration.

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

Use a concise v0.81 verification command observation policy commit message.
