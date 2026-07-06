# v0.79 Goal: Proof-owned Evidence Pointer Handoff Contract

NormProof v0.79 should add a proof-owned evidence pointer handoff contract for project-development feedback.

This milestone defines the boundary between metadata readiness and future proof-owned evidence binding.

This is a contract and metadata audit milestone.

This is not production active runtime loop integration.

This is not real file scanning.

This is not file body reading.

This is not command execution.

This is not diff validation.

This is not Continuous Integration invocation.

This does not write proof artifacts.

This does not write verdict.json.

This does not write ledger.json.

This does not write context-bundle.json.

This does not close obligations.

This does not make metadata into proof evidence.

1. Purpose

v0.77 defined a read-only workspace inventory adapter contract.

v0.78 added a dry-run harness that projects declared inventory metadata into workspace, bridge, pointer descriptor, and metadata verifier readiness.

The next safe step is to define how ready metadata can be handed to a future proof-owned evidence binding layer without becoming proof by itself.

The handoff contract must describe proposed pointer metadata only.

It must not bind evidence.

It must not write ledger entries.

It must not satisfy obligations.

It must not finalize completion.

2. Required Contract

Add a proof-owned evidence pointer handoff contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.79
- handoff request
- handoff item
- handoff result
- handoff audit result
- parser and validator functions
- pure handoff builder
- pure handoff audit
- central export from src/contracts/index.ts

Suggested path:

src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts

Suggested test path:

test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts

3. Required Handoff Request Shape

The handoff request should include:

- contract
- version
- handoffRequestId
- runId
- sessionId
- loopId
- inventoryHarnessResultId
- inventoryHarnessStatus
- inventorySafetyAuditStatus
- bridgePlanId
- bridgeAuditStatus
- pointerDescriptorAuditStatus
- metadataVerifierResultId
- metadataVerifierStatus
- workspaceDryRunResultId
- createdAt
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed inventoryHarnessStatus values:

- ready
- partial
- blocked
- failed

Allowed inventorySafetyAuditStatus values:

- passed
- partial
- blocked
- failed

Allowed bridgeAuditStatus values:

- passed
- partial
- blocked
- failed

Allowed pointerDescriptorAuditStatus values:

- passed
- partial
- blocked
- failed
- not_provided

Allowed metadataVerifierStatus values:

- verified
- partial
- blocked
- failed
- not_provided

Required flags:

- currentBehaviorUnchanged true
- proofSurfaceBehaviorUnchanged true
- noRuntimeProofBehavior true

4. Required Handoff Item Shape

Each handoff item should include:

- handoffItemId
- sourceBridgeItemId
- sourceProjectionItemId
- sourceInventoryItemId
- sourceWorkspaceItemId
- proposedEvidenceId
- targetEvidenceId
- expectedAuthority
- pointerKind
- handoffStatus
- blockedReason
- proofOwnerRequired
- ledgerWriteAllowed
- obligationClosureAllowed
- rawContentAllowed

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
- diff_pointer
- workspace_inventory_pointer
- human_approval_pointer
- external_status_pointer

Allowed handoffStatus values:

- ready_for_proof_owner
- waiting_for_adapter
- blocked_by_policy
- blocked_by_authority
- failed_metadata_check

Allowed blockedReason values:

- none
- harness_not_ready
- safety_audit_not_passed
- bridge_audit_not_passed
- pointer_descriptor_not_passed
- metadata_verifier_not_verified
- projection_not_ready
- unsupported_pointer_kind
- authority_mismatch
- duplicate_target_evidence_id
- unlinked_projection
- unlinked_bridge_item
- metadata_not_compact

Required values:

- proofOwnerRequired true
- ledgerWriteAllowed false
- obligationClosureAllowed false
- rawContentAllowed false

Validation rules:

- ready_for_proof_owner requires blockedReason none
- ready_for_proof_owner requires non-empty targetEvidenceId
- ready_for_proof_owner requires expectedAuthority A0 or A1
- waiting_for_adapter requires blockedReason not none
- blocked_by_policy requires blockedReason not none
- blocked_by_authority requires blockedReason authority_mismatch
- failed_metadata_check requires blockedReason not none
- ledgerWriteAllowed must be false
- obligationClosureAllowed must be false
- rawContentAllowed must be false

5. Required Handoff Result Shape

The handoff result should include:

- contract
- version
- handoffResultId
- handoffRequestId
- status
- items
- readyItemIds
- waitingItemIds
- blockedItemIds
- failedItemIds
- targetEvidenceIds
- sourceProjectionItemIds
- sourceBridgeItemIds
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

- canBindToProof false
- canWriteLedger false
- canCloseObligations false

The result is compact metadata only.

The result must not write proof artifacts.

The result must not claim proof completion.

6. Required Handoff Audit Shape

The handoff audit result should include:

- auditVersion
- status
- handoffResultId
- handoffRequestId
- checkedHandoffItemIds
- checkedTargetEvidenceIds
- duplicateTargetEvidenceIds
- unlinkedProjectionItemIds
- unlinkedBridgeItemIds
- authorityMismatchItemIds
- invalidProofOwnerItemIds
- unsafeMetadataIds
- notes
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.79.

Allowed audit status values:

- passed
- partial
- blocked
- failed

The audit should return:

- passed when every item is ready_for_proof_owner, all target evidence ids are unique, all links are valid, and all proof-owned boundary flags are safe
- partial when some items are ready_for_proof_owner or waiting_for_adapter and none are blocked or failed
- blocked when any item is blocked_by_policy or blocked_by_authority
- failed when request or result shape is invalid, duplicate target evidence ids exist, unlinked ids exist, authority mismatch exists, unsafe metadata exists, or proof-owned boundary flags are unsafe

7. Required Pure Handoff Builder

Add a pure function that builds the handoff result from:

- handoff request
- v0.78 inventory harness result
- v0.78 inventory harness audit result
- v0.77 inventory safety audit result
- v0.75 bridge plan result
- v0.75 bridge audit result
- v0.76 pointer descriptor audit result
- v0.76 controlled scaffold metadata verifier result

The builder should only inspect compact metadata passed as arguments.

It should not inspect the real filesystem.

It should not scan directories.

It should not read file bodies.

It should not execute commands.

It should not call runtime.

It should not call adapters.

It should not write artifacts.

Builder rules:

- ready harness item plus passed safety audit plus passed bridge audit plus passed pointer descriptor audit plus verified metadata verifier maps to ready_for_proof_owner
- missing or waiting projection maps to waiting_for_adapter
- blocked harness or blocked audit maps to blocked_by_policy
- failed harness or failed audit maps to failed_metadata_check
- expectedAuthority A2, A3, or A4 maps to blocked_by_authority for ready-required deterministic evidence
- duplicate targetEvidenceId maps to failed_metadata_check
- unlinked projection or bridge item maps to failed_metadata_check
- unsupported pointerKind maps to blocked_by_policy
- every item keeps proofOwnerRequired true
- every item keeps ledgerWriteAllowed false
- every item keeps obligationClosureAllowed false
- every item keeps rawContentAllowed false

8. Required Pure Handoff Audit

Add a pure audit for the handoff result.

The audit should check:

- handoff request validates
- handoff result validates
- handoff item ids are unique
- target evidence ids are unique
- each sourceProjectionItemId exists in v0.78 harness result
- each sourceBridgeItemId exists in v0.75 bridge plan result
- each ready item has expectedAuthority A0 or A1
- each ready item has proofOwnerRequired true
- each item has ledgerWriteAllowed false
- each item has obligationClosureAllowed false
- each item has rawContentAllowed false
- canBindToProof is false
- canWriteLedger is false
- canCloseObligations is false
- metadata flags remain true
- no raw content is present
- no metadata claims proof evidence
- no metadata claims obligation closure
- no metadata claims real task completion

9. Capability Map Update

Update the capability map minimally.

Add proof-owned evidence pointer handoff contract as implemented with contract-level.

Add proof-owned evidence pointer handoff builder as implemented with metadata-only.

Add proof-owned evidence pointer handoff audit as implemented with metadata-only.

Keep read-only workspace inventory adapter contract implemented.

Keep read-only workspace inventory adapter safety audit implemented.

Keep read-only workspace inventory adapter dry-run harness implemented.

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

Add v0.79 to the current metadata chain.

Add handoff contract, builder, and audit rows after the v0.78 dry-run harness.

Keep the next direction section accurate.

The next likely direction after v0.79 should be deterministic diff evidence policy contract.

Do not describe proof evidence binding as implemented.

Do not describe ledger writing as implemented.

Do not describe obligation closure as implemented.

Do not describe real file scanning as implemented.

Do not describe file body reading as implemented.

11. Required Tests

Add focused tests proving:

- valid handoff request validates
- valid handoff item validates
- valid handoff result validates
- valid handoff audit result validates
- parser functions validate JSON text
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid status values are rejected
- invalid pointerKind values are rejected
- invalid expectedAuthority values are rejected
- invalid blockedReason values are rejected
- proofOwnerRequired false is rejected
- ledgerWriteAllowed true is rejected
- obligationClosureAllowed true is rejected
- rawContentAllowed true is rejected
- canBindToProof true is rejected
- canWriteLedger true is rejected
- canCloseObligations true is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- raw content carrier field names are rejected
- raw content sentinels are rejected
- proof evidence claims are rejected
- obligation closure claims are rejected
- real task completion claims are rejected
- ready item with blockedReason not none is rejected
- ready item with expectedAuthority A2 is rejected
- ready item with expectedAuthority A3 is rejected
- ready item with expectedAuthority A4 is rejected
- waiting item with blockedReason none is rejected
- blocked_by_authority with non-authority reason is rejected
- pure builder returns ready
- pure builder returns partial for waiting projection
- pure builder returns blocked for blocked harness
- pure builder returns blocked for authority mismatch
- pure builder returns failed for failed metadata verifier
- pure builder returns failed for duplicate target evidence ids
- pure audit returns passed
- pure audit returns partial
- pure audit returns blocked
- pure audit returns failed for duplicate target evidence ids
- pure audit returns failed for unlinked projection ids
- pure audit returns failed for unlinked bridge item ids
- pure audit returns failed for unsafe proof boundary flags
- handoff metadata is not proof evidence
- capability map marks handoff contract implemented
- capability map marks handoff builder implemented
- capability map marks handoff audit implemented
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

Reuse existing v0.78 harness types and validators.

Reuse existing v0.77 inventory safety audit types and validators.

Reuse existing v0.75 bridge plan and bridge audit types and validators.

Reuse existing v0.76 pointer descriptor audit and metadata verifier types and validators.

Do not recreate common validation logic when an existing contract validator can be called safely.

Keep new source under the project-development feedback contract group.

Keep tests under test/contracts.

Use small local helpers only when they are handoff-specific.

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

Do not change evidence adapter bridge semantics.

Do not change controlled scaffold metadata verifier semantics.

Do not change v0.77 read-only inventory adapter contract semantics.

Do not change v0.78 read-only inventory dry-run harness semantics.

Do not scan directories.

Do not read file bodies.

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

Use a concise v0.79 proof-owned evidence pointer handoff commit message.
