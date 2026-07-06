# v0.80 Goal: Deterministic Diff Evidence Policy Contract

NormProof v0.80 should add a deterministic diff evidence policy contract for project-development feedback.

This milestone defines the policy boundary for future diff evidence readiness.

This milestone also cleans up the v0.79 handoff audit gap by adding an upstream consistency audit that checks the upstream metadata used by the handoff builder.

This is a contract and metadata audit milestone.

This is not production active runtime loop integration.

This is not real diff validation.

This is not real file scanning.

This is not file body reading.

This is not command execution.

This is not Continuous Integration invocation.

This does not write proof artifacts.

This does not write verdict.json.

This does not write ledger.json.

This does not write context-bundle.json.

This does not close obligations.

This does not make metadata into proof evidence.

1. Purpose

v0.79 defined the proof-owned evidence pointer handoff boundary.

The next safe step is to define deterministic policy metadata for future diff evidence.

Diff metadata is high risk because raw diff bodies, host summaries, and undeclared changed files can look like proof without being proof-owned evidence.

The v0.80 contract must make diff evidence readiness explicit without validating a real diff.

The policy must require deterministic changed-file evidence, before-state evidence, after-state evidence, path policy checks, authority checks, and proof-owned boundary flags.

The policy must not read file bodies.

The policy must not parse real diffs.

The policy must not validate real git output.

The policy must not write ledger entries.

The policy must not satisfy obligations.

The policy must not finalize completion.

2. Required v0.79 Cleanup

Add a proof-owned evidence pointer handoff upstream consistency audit.

Place it in the existing v0.79 handoff contract file unless a cleaner local grouped file is already used by that contract.

Do not change existing v0.79 validator semantics.

Do not change existing v0.79 builder semantics.

Do not change existing v0.79 audit semantics.

Add a new audit function and audit result type only.

Suggested export additions:

- handoff upstream consistency audit version constant 0.80
- upstream consistency audit status
- upstream consistency audit result type
- validate upstream consistency audit result
- parse upstream consistency audit result text
- pure upstream consistency audit function

The upstream audit should consume:

- v0.79 handoff request
- v0.79 handoff result
- v0.78 inventory harness result
- v0.78 inventory harness audit result
- v0.77 inventory safety audit result
- v0.75 bridge plan result
- v0.75 bridge audit result
- v0.76 pointer descriptor audit result
- v0.76 controlled scaffold metadata verifier result

The upstream audit should check:

- request ids match upstream metadata ids
- request statuses match upstream metadata statuses
- handoff result ids match request
- each handoff sourceProjectionItemId exists in harness result
- each handoff sourceBridgeItemId exists in bridge plan
- harness audit has no missing projection ids for ready handoff items
- bridge audit has no duplicate evidence ids for ready handoff items
- pointer descriptor audit is passed before ready handoff items
- metadata verifier is verified before ready handoff items
- safety audit is passed before ready handoff items
- result boundary flags remain false
- item proof-owned boundary flags remain safe
- metadata flags remain true
- no raw content is present
- no metadata claims proof evidence
- no metadata claims obligation closure
- no metadata claims real task completion

The upstream audit must return:

- passed when all upstream links and statuses support ready handoff metadata
- partial when only waiting items exist with safe partial upstream metadata
- blocked when blocked upstream status exists
- failed when ids mismatch, upstream failed, unlinked ids exist, unsafe metadata exists, or proof-owned boundary flags are unsafe

3. Required Deterministic Diff Evidence Policy Contract

Add a deterministic diff evidence policy contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.80
- diff evidence policy
- diff pointer descriptor
- diff readiness result
- diff policy audit result
- parser and validator functions
- pure readiness builder
- pure policy audit
- central export from src/contracts/index.ts

Suggested path:

src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts

Suggested test path:

test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts

4. Required Diff Evidence Policy Shape

The policy should include:

- contract
- version
- policyId
- runId
- sessionId
- loopId
- handoffResultId
- allowedPathPatterns
- deniedPathPatterns
- requiredChangedFilesEvidenceId
- requiredBeforeStateEvidenceId
- requiredAfterStateEvidenceId
- maxChangedPathCount
- rawDiffBodyAllowed
- hostSummaryAllowedAsProof
- proofOwnerRequired
- ledgerWriteAllowed
- obligationClosureAllowed
- rawContentAllowed
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Required values:

- rawDiffBodyAllowed false
- hostSummaryAllowedAsProof false
- proofOwnerRequired true
- ledgerWriteAllowed false
- obligationClosureAllowed false
- rawContentAllowed false
- currentBehaviorUnchanged true
- proofSurfaceBehaviorUnchanged true
- noRuntimeProofBehavior true

5. Required Diff Pointer Descriptor Shape

Each descriptor should include:

- descriptorId
- sourceHandoffItemId
- targetEvidenceId
- changedFilesEvidenceId
- beforeStateEvidenceId
- afterStateEvidenceId
- pathId
- normalizedPath
- pathStatus
- diffReadinessStatus
- blockedReason
- expectedAuthority
- pointerKind
- rawContentAllowed

Allowed pathStatus values:

- allowed
- denied
- unknown

Allowed diffReadinessStatus values:

- ready_for_policy
- waiting_for_state
- blocked_by_policy
- failed_metadata_check

Allowed blockedReason values:

- none
- missing_changed_files_evidence
- missing_before_state
- missing_after_state
- path_not_allowed
- path_denied
- path_unknown
- handoff_not_ready
- authority_mismatch
- unsupported_pointer_kind
- duplicate_target_evidence_id
- metadata_not_compact

Allowed expectedAuthority values:

- A0
- A1
- A2
- A3
- A4

Allowed pointerKind values:

- diff_pointer
- workspace_inventory_pointer
- artifact_pointer

Validation rules:

- ready_for_policy requires blockedReason none
- ready_for_policy requires expectedAuthority A0 or A1
- ready_for_policy requires pointerKind diff_pointer
- waiting_for_state requires blockedReason not none
- blocked_by_policy requires blockedReason not none
- failed_metadata_check requires blockedReason not none
- pathStatus allowed requires blockedReason none unless waiting_for_state
- pathStatus denied requires blockedReason path_denied or path_not_allowed
- rawContentAllowed must be false
- normalizedPath must be compact relative path
- normalizedPath must not contain parent traversal markers
- normalizedPath must not be an absolute path

6. Required Diff Readiness Result Shape

The readiness result should include:

- contract
- version
- readinessResultId
- policyId
- handoffResultId
- status
- descriptors
- readyDescriptorIds
- waitingDescriptorIds
- blockedDescriptorIds
- failedDescriptorIds
- targetEvidenceIds
- changedFilesEvidenceIds
- beforeStateEvidenceIds
- afterStateEvidenceIds
- canValidateRealDiff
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

- canValidateRealDiff false
- canBindToProof false
- canWriteLedger false
- canCloseObligations false

The result is compact metadata only.

The result must not validate real diff content.

The result must not write proof artifacts.

The result must not claim proof completion.

7. Required Diff Policy Audit Shape

The audit result should include:

- auditVersion
- status
- readinessResultId
- policyId
- checkedDescriptorIds
- checkedTargetEvidenceIds
- missingChangedFilesEvidenceIds
- missingBeforeStateIds
- missingAfterStateIds
- deniedPathIds
- unknownPathIds
- authorityMismatchDescriptorIds
- unsupportedPointerKindDescriptorIds
- duplicateTargetEvidenceIds
- invalidBoundaryFlagIds
- unsafeMetadataIds
- notes
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.80.

Allowed audit status values:

- passed
- partial
- blocked
- failed

The audit should return:

- passed when every descriptor is ready_for_policy, all target evidence ids are unique, required state ids are present, paths are allowed, and all boundary flags are safe
- partial when one or more descriptors are waiting_for_state and none are blocked or failed
- blocked when any descriptor is blocked_by_policy
- failed when shape validation fails, duplicate target evidence ids exist, state evidence is missing for ready descriptors, authority mismatch exists, unsupported pointer kind exists, unsafe metadata exists, or boundary flags are unsafe

8. Required Pure Readiness Builder

Add a pure function that builds the diff readiness result from:

- diff evidence policy
- v0.79 handoff result
- v0.79 handoff audit result
- v0.79 handoff upstream consistency audit result

The builder should only inspect compact metadata passed as arguments.

It should not inspect the real filesystem.

It should not scan directories.

It should not read file bodies.

It should not parse real diffs.

It should not execute commands.

It should not call runtime.

It should not call adapters.

It should not write artifacts.

Builder rules:

- ready_for_proof_owner handoff item plus passed handoff audit plus passed upstream audit plus required changed-files evidence plus before-state evidence plus after-state evidence maps to ready_for_policy
- waiting_for_adapter maps to waiting_for_state
- blocked handoff item maps to blocked_by_policy
- failed handoff item maps to failed_metadata_check
- expectedAuthority A2, A3, or A4 maps to blocked_by_policy with authority_mismatch
- pointerKind other than diff_pointer for ready diff policy maps to blocked_by_policy with unsupported_pointer_kind
- missing changed-files evidence maps to waiting_for_state
- missing before-state evidence maps to waiting_for_state
- missing after-state evidence maps to waiting_for_state
- denied path maps to blocked_by_policy
- unknown path maps to waiting_for_state
- duplicate targetEvidenceId maps to failed_metadata_check
- every descriptor keeps rawContentAllowed false
- result keeps canValidateRealDiff false
- result keeps canBindToProof false
- result keeps canWriteLedger false
- result keeps canCloseObligations false

9. Required Pure Diff Policy Audit

Add a pure audit for the diff readiness result.

The audit should check:

- policy validates
- readiness result validates
- descriptor ids are unique
- target evidence ids are unique
- each sourceHandoffItemId exists in v0.79 handoff result
- each ready descriptor has changed-files evidence id
- each ready descriptor has before-state evidence id
- each ready descriptor has after-state evidence id
- each ready descriptor has expectedAuthority A0 or A1
- each ready descriptor has pointerKind diff_pointer
- every normalized path is compact and relative
- denied paths are blocked
- unknown paths are not ready
- canValidateRealDiff is false
- canBindToProof is false
- canWriteLedger is false
- canCloseObligations is false
- metadata flags remain true
- no raw diff body is present
- no host summary is accepted as proof
- no raw content is present
- no metadata claims proof evidence
- no metadata claims obligation closure
- no metadata claims real task completion

10. Capability Map Update

Update the capability map minimally.

Add proof-owned evidence pointer handoff upstream consistency audit as implemented with metadata-only.

Add deterministic diff evidence policy contract as implemented with contract-level.

Add deterministic diff evidence readiness builder as implemented with metadata-only.

Add deterministic diff evidence policy audit as implemented with metadata-only.

Keep proof-owned evidence pointer handoff contract implemented.

Keep proof-owned evidence pointer handoff builder implemented.

Keep proof-owned evidence pointer handoff audit implemented.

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

11. System Map Update

Update docs/architecture/current-implementation-system-map.md minimally.

Add v0.80 to the current metadata chain.

Add handoff upstream consistency audit row after the v0.79 handoff audit row.

Add deterministic diff evidence policy contract, readiness builder, and policy audit rows after the handoff upstream consistency audit row.

Keep the next direction section accurate.

The next likely direction after v0.80 should be verification command observation policy contract.

Do not describe real diff validation as implemented.

Do not describe proof evidence binding as implemented.

Do not describe ledger writing as implemented.

Do not describe obligation closure as implemented.

Do not describe real file scanning as implemented.

Do not describe file body reading as implemented.

12. Required Tests

Add focused tests proving:

- valid handoff upstream consistency audit result validates
- handoff upstream consistency audit returns passed
- handoff upstream consistency audit returns partial
- handoff upstream consistency audit returns blocked
- handoff upstream consistency audit returns failed for request id mismatch
- handoff upstream consistency audit returns failed for status mismatch
- handoff upstream consistency audit returns failed for unlinked projection
- handoff upstream consistency audit returns failed for unlinked bridge item
- handoff upstream consistency audit returns failed for unsafe boundary flags
- valid diff policy validates
- valid diff pointer descriptor validates
- valid diff readiness result validates
- valid diff policy audit result validates
- parser functions validate JSON text
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid status values are rejected
- invalid pathStatus values are rejected
- invalid pointerKind values are rejected
- invalid expectedAuthority values are rejected
- invalid blockedReason values are rejected
- rawDiffBodyAllowed true is rejected
- hostSummaryAllowedAsProof true is rejected
- proofOwnerRequired false is rejected
- ledgerWriteAllowed true is rejected
- obligationClosureAllowed true is rejected
- rawContentAllowed true is rejected
- canValidateRealDiff true is rejected
- canBindToProof true is rejected
- canWriteLedger true is rejected
- canCloseObligations true is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- raw diff carrier field names are rejected
- raw content sentinels are rejected
- proof evidence claims are rejected
- obligation closure claims are rejected
- real task completion claims are rejected
- ready descriptor with blockedReason not none is rejected
- ready descriptor with expectedAuthority A2 is rejected
- ready descriptor with expectedAuthority A3 is rejected
- ready descriptor with expectedAuthority A4 is rejected
- ready descriptor with non-diff pointerKind is rejected
- denied path descriptor with blockedReason none is rejected
- parent traversal path markers are rejected
- absolute path markers are rejected
- pure builder returns ready
- pure builder returns partial for missing before or after state
- pure builder returns blocked for denied path
- pure builder returns blocked for authority mismatch
- pure builder returns blocked for unsupported pointer kind
- pure builder returns failed for duplicate target evidence ids
- pure builder returns failed for failed handoff upstream audit
- pure audit returns passed
- pure audit returns partial
- pure audit returns blocked
- pure audit returns failed for duplicate target evidence ids
- pure audit returns failed for missing state evidence on ready descriptor
- pure audit returns failed for unsafe boundary flags
- diff policy metadata is not proof evidence
- capability map marks handoff upstream consistency audit implemented
- capability map marks deterministic diff evidence policy contract implemented
- capability map marks deterministic diff readiness builder implemented
- capability map marks deterministic diff policy audit implemented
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

13. Structure Rules

Keep project structure clean.

Reuse existing v0.79 handoff types and validators.

Reuse existing v0.78 harness types and validators.

Reuse existing v0.77 inventory safety audit types and validators.

Reuse existing v0.75 bridge plan and bridge audit types and validators.

Reuse existing v0.76 pointer descriptor audit and metadata verifier types and validators.

Do not recreate common validation logic when an existing contract validator can be called safely.

Keep new source under the project-development feedback contract group.

Keep tests under test/contracts.

Use small local helpers only when they are policy-specific.

Use clear grouped exports.

Do not add large dependencies.

Do not add duplicate public owners for the same concept.

Do not change existing contract semantics.

14. Boundaries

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

Do not change evidence adapter bridge semantics.

Do not change controlled scaffold metadata verifier semantics.

Do not change v0.77 read-only inventory adapter contract semantics.

Do not change v0.78 read-only inventory dry-run harness semantics.

Do not change v0.79 proof-owned evidence pointer handoff semantics.

Do not scan directories.

Do not read file bodies.

Do not parse real diffs.

Do not execute commands.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not close obligations.

Do not mark proof complete.

Do not introduce user specified reserved terms in file names or file contents.

15. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

16. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.80 deterministic diff evidence policy commit message.
