# v0.74 Goal: Read-only Workspace Observation Design

NormProof v0.74 should add a read-only workspace observation design contract for project-development feedback and tighten v0.73 host observation intake consistency.

This milestone defines compact metadata shapes for a future workspace observation adapter.

This is a contract, metadata, and test milestone.

This is not production active runtime loop integration.

This is not active host execution.

This does not add real file scanning.

This does not add real file reading.

This does not add command execution.

This does not add diff validation.

This does not add Continuous Integration invocation.

This does not add a runtime verifier.

1. Purpose

v0.73 added host observation intake metadata.

The next safe step is to define how future workspace observation metadata should look before any real adapter exists.

The workspace observation design contract must not scan directories.

The workspace observation design contract must not read files.

The workspace observation design contract must not execute commands.

The workspace observation design contract must not validate real diff content.

The workspace observation design contract must not call Continuous Integration.

The workspace observation design contract must not write proof artifacts.

The workspace observation design contract must not satisfy proof obligations by itself.

This milestone should also add a pure host observation intake consistency audit for observationStatus and item status combinations.

2. Required v0.73 Cleanup

Add a pure host observation intake consistency audit.

It should accept:

- HostResumeSessionEnvelope
- HostObservationIntakeEnvelope

It should return a compact result object.

Required result fields:

- auditVersion
- status
- intakeId
- resumeSessionId
- observationStatus
- observedItemStatuses
- inconsistentObservationIds
- notes
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.74.

Allowed status values:

- passed
- failed

The audit should fail when:

- observationStatus submitted has no present observation
- observationStatus partial has no present observation
- observationStatus declined has any present or blocked observation
- observationStatus blocked has no blocked observation
- observationStatus blocked also has present observations for every session instruction

The audit must not change v0.73 validation semantics.

The audit must not reject normal contract states.

It only reports consistency.

3. Required Workspace Observation Design Contract

Add a workspace observation design contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.74
- workspace observation policy
- workspace observation request
- workspace observation inventory item
- workspace observation dry-run result
- parser and validator functions
- pure dry-run audit
- central export from src/contracts/index.ts

4. Required Policy Shape

The workspace observation policy should include:

- contract
- version
- policyId
- workspaceRootId
- allowedPathPatterns
- deniedPathPatterns
- maxInventoryItems
- maxMetadataBytes
- pathContainmentRequired
- rawContentAllowed
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

5. Required Request Shape

The workspace observation request should include:

- contract
- version
- requestId
- intakeId
- resumeSessionId
- sessionId
- runId
- loopId
- requestedPaths
- createdAt
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

6. Required Inventory Item Shape

Each inventory item should include:

- itemId
- requestedPath
- normalizedPath
- itemKind
- exists
- declaredSizeBytes
- hash
- status
- deniedReason
- rawContentAllowed

Allowed itemKind values:

- file
- directory
- missing
- unknown

Allowed status values:

- accepted
- denied
- missing
- oversized
- unknown

Allowed deniedReason values:

- none
- path_escape
- denied_pattern
- too_many_items
- metadata_too_large
- unsupported_kind

The hash field is compact metadata only.

It must not require reading real file content in this milestone.

7. Required Dry-run Result Shape

The workspace observation dry-run result should include:

- contract
- version
- resultId
- requestId
- policyId
- status
- acceptedItemIds
- deniedItemIds
- missingItemIds
- oversizedItemIds
- unknownItemIds
- inventoryItemIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed result status values:

- passed
- partial
- denied
- failed

8. Validation Rules

Validators must reject:

- unknown fields
- missing required fields
- duplicate ids
- invalid compact ids
- invalid itemKind values
- invalid status values
- invalid deniedReason values
- empty allowedPathPatterns
- maxInventoryItems less than 1
- maxMetadataBytes less than 1
- pathContainmentRequired false
- rawContentAllowed true
- requested paths with traversal segments
- requested paths starting with absolute path markers
- normalized paths with traversal segments
- normalized paths starting with absolute path markers
- accepted items with deniedReason not none
- denied items with deniedReason none
- missing items with exists true
- false currentBehaviorUnchanged
- false proofSurfaceBehaviorUnchanged
- false noRuntimeProofBehavior
- raw content carrier field names
- raw content sentinels

Normal denied, missing, oversized, or unknown items should validate as valid contract states.

The validator must not read files.

The validator must not scan directories.

The validator must not execute commands.

The validator must not call runtime.

The validator must not call adapters.

The validator must not write artifacts.

9. Required Dry-run Audit

Add a pure function that audits a workspace observation request, policy, and declared inventory items.

It should return a workspace observation dry-run result.

It should not read files.

It should not inspect the real filesystem.

It should only evaluate declared compact metadata.

The audit should mark:

- passed when all inventory items are accepted and within limits
- partial when some items are accepted and some are non-accepted
- denied when all items are denied
- failed when ids or limits are inconsistent

The audit should fail when:

- request and policy versions mismatch
- inventory count exceeds maxInventoryItems
- inventory metadata bytes exceed maxMetadataBytes
- an item path does not match the requested paths
- an accepted item violates policy patterns
- a denied item lacks denied reason
- duplicate inventory ids exist

10. Capability Map Update

Update the capability map minimally.

Add workspace observation design contract as implemented with contract-level.

Add workspace observation dry-run audit as implemented with metadata-only or contract-level.

Add host observation intake consistency audit as implemented with contract-level.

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

- host observation intake consistency audit passes for submitted with present observations
- host observation intake consistency audit fails for submitted without present observations
- host observation intake consistency audit fails for blocked without blocked observation
- host observation intake consistency audit does not change v0.73 validation semantics
- valid workspace observation policy validates
- valid workspace observation request validates
- valid accepted inventory item validates
- valid denied inventory item validates
- valid missing inventory item validates
- valid oversized inventory item validates
- valid unknown inventory item validates
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid itemKind values are rejected
- invalid status values are rejected
- invalid deniedReason values are rejected
- path traversal is rejected
- absolute path markers are rejected
- pathContainmentRequired false is rejected
- rawContentAllowed true is rejected
- raw content carrier field names are rejected
- raw content sentinels are rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- dry-run audit returns passed
- dry-run audit returns partial
- dry-run audit returns denied
- dry-run audit returns failed for too many items
- dry-run audit returns failed for metadata too large
- dry-run audit returns failed for unrequested item path
- workspace observation metadata is not proof evidence
- capability map marks workspace observation design contract implemented
- capability map marks workspace observation dry-run audit implemented
- capability map marks host observation intake consistency audit implemented
- production active runtime loop remains not implemented
- real command execution adapter remains not implemented
- real file scanning adapter remains not implemented
- real file reading adapter remains not implemented
- real diff validation adapter remains not implemented
- real Continuous Integration invocation remains not implemented
- runtime verifier for controlled scaffold remains not implemented
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

12. Boundaries

Do not change product behavior.

Do not change proof runtime behavior.

Do not change existing validators except adding the new host observation audit and new workspace observation design validator.

Do not change existing project-development feedback profile behavior.

Do not change context budget semantics.

Do not change controlled scaffold semantics.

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

Use a concise v0.74 workspace observation design commit message.
