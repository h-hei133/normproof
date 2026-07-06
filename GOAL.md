# v0.75 Goal: Evidence Adapter Bridge Plan

NormProof v0.75 should add an evidence adapter bridge plan contract for project-development feedback.

This milestone defines how compact host observation metadata can be projected into future evidence pointer plan metadata.

This is a contract, metadata, and test milestone.

This is not production active runtime loop integration.

This is not active host execution.

This does not add real file scanning.

This does not add real file reading.

This does not add command execution.

This does not add diff validation.

This does not add Continuous Integration invocation.

This does not add a runtime verifier.

This does not write proof artifacts.

This does not make metadata into proof evidence.

1. Purpose

v0.72 added host resume protocol metadata.

v0.73 added host observation intake metadata.

v0.74 added workspace observation design and dry-run metadata.

The next safe step is to define a bridge plan from these metadata surfaces into future evidence pointer plan metadata.

The bridge plan must not collect evidence.

The bridge plan must not read files.

The bridge plan must not scan directories.

The bridge plan must not execute commands.

The bridge plan must not validate real diff content.

The bridge plan must not call Continuous Integration.

The bridge plan must not write verdict.json.

The bridge plan must not write ledger.json.

The bridge plan must not satisfy proof obligations by itself.

2. Required Contract

Add an evidence adapter bridge plan contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.75
- bridge plan input
- bridge plan item
- bridge plan result
- bridge plan audit result
- parser and validator functions
- pure bridge plan builder
- pure bridge plan audit
- central export from src/contracts/index.ts

3. Required Bridge Input Shape

The bridge input should include:

- contract
- version
- bridgeInputId
- resumeSessionId
- intakeId
- workspaceDryRunResultId
- observationLinkAuditStatus
- workspaceDryRunStatus
- requestedEvidenceIds
- createdAt
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed observationLinkAuditStatus values:

- passed
- partial
- declined
- blocked
- failed

Allowed workspaceDryRunStatus values:

- passed
- partial
- denied
- failed

4. Required Bridge Item Shape

Each bridge plan item should include:

- bridgeItemId
- sourceObservationId
- sourceInventoryItemId
- proposedEvidenceId
- evidencePointerKind
- expectedAuthority
- readinessStatus
- blockedReason
- proofBindingPolicy
- note
- rawContentAllowed

Allowed evidencePointerKind values:

- verification_command_status
- verification_exit_code_status
- artifact_pointer
- diff_pointer
- workspace_inventory_pointer
- human_approval_pointer
- external_status_pointer

Allowed expectedAuthority values:

- A0
- A1
- A2
- A3
- A4

Allowed readinessStatus values:

- ready
- waiting
- blocked
- failed

Allowed blockedReason values:

- none
- missing_observation
- observation_not_present
- workspace_dry_run_not_passed
- inventory_item_not_accepted
- authority_mismatch
- duplicate_evidence_id
- unsupported_pointer_kind
- unlinked_observation
- metadata_not_compact

Allowed proofBindingPolicy values:

- pointer_plan_only
- future_sidecar_evidence_required

5. Required Bridge Plan Result Shape

The bridge plan result should include:

- contract
- version
- bridgePlanId
- bridgeInputId
- status
- items
- readyEvidenceIds
- waitingEvidenceIds
- blockedEvidenceIds
- failedEvidenceIds
- sourceObservationIds
- sourceInventoryItemIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed status values:

- ready
- partial
- blocked
- failed

6. Required Bridge Audit Shape

The bridge plan audit result should include:

- auditVersion
- status
- bridgePlanId
- checkedBridgeItemIds
- checkedEvidenceIds
- duplicateEvidenceIds
- unlinkedObservationIds
- unacceptedInventoryItemIds
- authorityMismatchItemIds
- invalidProofBindingItemIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.75.

Allowed audit status values:

- passed
- partial
- blocked
- failed

7. Validation Rules

Validators must reject:

- unknown fields
- missing required fields
- duplicate ids
- invalid compact ids
- invalid status values
- invalid evidencePointerKind values
- invalid authority values
- invalid readinessStatus values
- invalid blockedReason values
- invalid proofBindingPolicy values
- rawContentAllowed true
- ready item with blockedReason not none
- ready item without proposedEvidenceId
- ready item with proofBindingPolicy pointer_plan_only only when note claims proof evidence
- failed item with blockedReason none
- duplicate proposedEvidenceIds inside a bridge plan result
- false currentBehaviorUnchanged
- false proofSurfaceBehaviorUnchanged
- false noRuntimeProofBehavior
- raw content carrier field names
- raw content sentinels

Normal waiting, blocked, or failed bridge items should validate as valid contract states.

The validator must not read files.

The validator must not scan directories.

The validator must not execute commands.

The validator must not call runtime.

The validator must not call adapters.

The validator must not write artifacts.

8. Required Pure Bridge Plan Builder

Add a pure function that builds a bridge plan result from:

- bridge input
- host observation intake envelope
- host observation link audit result
- workspace observation dry-run result
- workspace observation inventory items

The function should only inspect passed compact metadata.

It should not inspect the real filesystem.

It should not read files.

It should not execute commands.

It should not call runtime.

It should not call adapters.

The builder should mark:

- ready when observation is present and linked, workspace dry-run passed or partial, linked inventory item is accepted, expected authority is compatible, and proposed evidence id is unique
- waiting when requested evidence has no present observation yet
- blocked when observation is blocked, dry-run denied, inventory item denied, or authority is incompatible
- failed when link audit failed, workspace dry-run failed, duplicate evidence ids exist, or observation ids cannot be linked

The builder output is only an evidence pointer plan.

It must not write ledger evidence bindings.

It must not close obligations.

It must not mark proof complete.

9. Required Pure Bridge Audit

Add a pure audit for the bridge plan result.

The audit should check:

- every bridge item id is unique
- every proposedEvidenceId is unique
- every ready item has future_sidecar_evidence_required policy
- no item claims proof evidence
- source observation ids are linked to the intake
- source inventory item ids are linked to the dry-run inventory
- accepted inventory is required for workspace inventory pointer items
- blocked items have a blocked reason
- failed items have a blocked reason
- metadata flags remain true

The audit should return:

- passed when every item is ready and no issue exists
- partial when some items are ready and some are waiting
- blocked when any item is blocked and no failed issue exists
- failed when duplicate ids, unlinked ids, invalid proof binding, or compact metadata issues exist

10. Capability Map Update

Update the capability map minimally.

Add evidence adapter bridge plan contract as implemented with contract-level.

Add evidence adapter bridge plan builder as implemented with metadata-only.

Add evidence adapter bridge audit as implemented with metadata-only.

Keep workspace observation design contract implemented.

Keep workspace observation dry-run audit implemented.

Keep host observation intake contract implemented.

Keep host resume protocol contract implemented.

Keep production active runtime loop not implemented.

Keep real command execution adapter not implemented.

Keep real file scanning adapter not implemented.

Keep real file reading adapter not implemented.

Keep real diff validation adapter not implemented.

Keep real Continuous Integration invocation not implemented.

Keep runtime verifier for controlled scaffold not implemented.

Keep feedback metadata as proof evidence not implemented.

Keep controlled scaffold metadata as proof evidence not implemented.

11. Required Tests

Add focused tests proving:

- valid bridge input validates
- valid bridge plan item validates
- valid bridge plan result validates
- valid bridge audit result validates
- parser functions validate JSON text
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid evidencePointerKind values are rejected
- invalid authority values are rejected
- invalid readinessStatus values are rejected
- invalid blockedReason values are rejected
- invalid proofBindingPolicy values are rejected
- rawContentAllowed true is rejected
- ready item with blockedReason not none is rejected
- ready item without proposedEvidenceId is rejected
- failed item with blockedReason none is rejected
- duplicate proposedEvidenceIds are rejected
- raw content carrier field names are rejected
- raw content sentinels are rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- bridge builder returns ready
- bridge builder returns partial
- bridge builder returns blocked for denied inventory
- bridge builder returns blocked for incompatible authority
- bridge builder returns failed for failed observation link audit
- bridge builder returns failed for failed workspace dry-run
- bridge audit returns passed
- bridge audit returns partial
- bridge audit returns blocked
- bridge audit returns failed for duplicate evidence ids
- bridge audit returns failed for unlinked observation ids
- bridge audit returns failed for unaccepted inventory item ids
- evidence adapter bridge metadata is not proof evidence
- capability map marks evidence adapter bridge plan contract implemented
- capability map marks evidence adapter bridge plan builder implemented
- capability map marks evidence adapter bridge audit implemented
- production active runtime loop remains not implemented
- real command execution adapter remains not implemented
- real file scanning adapter remains not implemented
- real file reading adapter remains not implemented
- real diff validation adapter remains not implemented
- real Continuous Integration invocation remains not implemented
- runtime verifier for controlled scaffold remains not implemented
- feedback metadata as proof evidence remains not implemented
- controlled scaffold metadata as proof evidence remains not implemented
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

12. Boundaries

Do not change product behavior.

Do not change proof runtime behavior.

Do not change existing validators except adding the new bridge validators.

Do not change existing project-development feedback profile behavior.

Do not change context budget semantics.

Do not change controlled scaffold semantics.

Do not change host resume protocol semantics.

Do not change host observation intake semantics.

Do not change workspace observation design semantics.

Do not change RunInputs.

Do not change sidecar input shape.

Do not change sidecar result shape.

Do not change verdict semantics.

Do not change ledger semantics.

Do not change proof gap semantics.

Do not change repair request semantics.

Do not scan directories.

Do not read files.

Do not execute commands.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not introduce user specified reserved terms in file names or file contents.

Do not add heavy dependency.

13. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

14. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.75 evidence adapter bridge commit message.
