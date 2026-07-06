# v0.78 Goal: Read-only Workspace Inventory Adapter Dry-run Harness

NormProof v0.78 should add a read-only workspace inventory adapter dry-run harness for project-development feedback.

This milestone connects v0.77 declared inventory metadata into the existing v0.74 through v0.76 metadata chain.

This is a metadata-only harness and test milestone.

This is not production active runtime loop integration.

This is not real file scanning.

This is not file body reading.

This is not command execution.

This is not diff validation.

This is not Continuous Integration invocation.

This does not write proof artifacts.

This does not close obligations.

This does not make metadata into proof evidence.

1. Purpose

v0.77 defined the read-only workspace inventory adapter contract and safety audit.

The next safe step is to prove that declared inventory adapter metadata can be projected into the existing workspace observation, bridge plan, pointer descriptor, and metadata verifier chain.

The harness must consume compact metadata only.

The harness must not inspect the real filesystem.

The harness must not scan directories.

The harness must not read file bodies.

The harness must not execute commands.

The harness must not validate real diffs.

The harness must not call Continuous Integration.

The harness must not write verdict.json.

The harness must not write ledger.json.

The harness must not write context-bundle.json.

The harness must not satisfy proof obligations.

2. Required Harness

Add a read-only workspace inventory adapter dry-run harness under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The harness should include:

- version constant 0.78
- harness input
- projection item
- harness result
- harness audit result
- parser and validator functions
- pure projection builder
- pure harness audit
- central export from src/contracts/index.ts

Suggested path:

src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-harness/index.ts

Suggested test path:

test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-harness.test.ts

3. Required Harness Input Shape

The harness input should include:

- contract
- version
- harnessInputId
- runId
- sessionId
- loopId
- inventoryPolicyId
- inventoryRequestId
- inventoryResultId
- inventorySafetyAuditStatus
- workspaceObservationPolicyId
- workspaceObservationRequestId
- bridgeInputId
- bridgePlanId
- verifierInputId
- createdAt
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed inventorySafetyAuditStatus values:

- passed
- partial
- blocked
- failed

Required flags:

- currentBehaviorUnchanged true
- proofSurfaceBehaviorUnchanged true
- noRuntimeProofBehavior true

4. Required Projection Item Shape

Each projection item should include:

- projectionItemId
- sourceInventoryItemId
- sourceRequestedPath
- sourceNormalizedPath
- workspaceInventoryItemId
- workspaceObservationStatus
- workspaceDeniedReason
- bridgeReadinessHint
- pointerDescriptorTargetHint
- rawContentAllowed

Allowed workspaceObservationStatus values:

- accepted
- denied
- missing
- oversized
- unknown

Allowed workspaceDeniedReason values:

- none
- path_escape
- denied_pattern
- too_many_items
- metadata_too_large
- unsupported_kind

Allowed bridgeReadinessHint values:

- ready_candidate
- waiting_candidate
- blocked_candidate
- failed_candidate

Allowed pointerDescriptorTargetHint values:

- workspace_inventory_item
- not_applicable

Validation rules:

- accepted projection requires workspaceDeniedReason none
- denied projection requires workspaceDeniedReason not none
- failed_candidate must not be paired with accepted
- rawContentAllowed must be false
- source paths must be compact relative paths
- source ids and workspace ids must be compact identifiers

5. Required Harness Result Shape

The harness result should include:

- contract
- version
- harnessResultId
- harnessInputId
- status
- projectionItems
- workspacePolicyId
- workspaceRequestId
- workspaceDryRunResultId
- bridgePlanId
- pointerDescriptorAuditStatus
- metadataVerifierStatus
- projectedWorkspaceItemIds
- readyCandidateItemIds
- waitingCandidateItemIds
- blockedCandidateItemIds
- failedCandidateItemIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed status values:

- ready
- partial
- blocked
- failed

The result is compact metadata only.

The result must not write proof artifacts.

The result must not claim proof completion.

6. Required Harness Audit Shape

The harness audit result should include:

- auditVersion
- status
- harnessResultId
- harnessInputId
- checkedProjectionItemIds
- checkedWorkspaceItemIds
- missingProjectionItemIds
- unlinkedInventoryItemIds
- workspaceStatusMismatchIds
- bridgeReadinessMismatchIds
- unsafeMetadataIds
- notes
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.78.

Allowed audit status values:

- passed
- partial
- blocked
- failed

The audit should return:

- passed when safety audit passed, every projection is linked, and every projection is a ready candidate
- partial when safety audit passed or partial and at least one projection is ready or waiting without blocked or failed items
- blocked when safety audit blocked or any projection is blocked
- failed when safety audit failed, ids mismatch, duplicate ids exist, unlinked inventory exists, workspace status mapping is inconsistent, unsafe metadata exists, or shape validation fails

7. Required Pure Projection Builder

Add a pure function that builds the harness result from:

- harness input
- v0.77 adapter policy
- v0.77 adapter request
- v0.77 adapter result
- v0.77 safety audit result
- v0.74 workspace observation policy
- v0.74 workspace observation request
- optional v0.75 bridge plan result
- optional v0.76 pointer descriptor audit result
- optional v0.76 controlled scaffold metadata verifier result

The builder should only inspect compact metadata passed as arguments.

It should not inspect the real filesystem.

It should not scan directories.

It should not read file bodies.

It should not execute commands.

It should not call runtime.

It should not call adapters.

It should not write artifacts.

Mapping rules:

- accepted inventory item maps to accepted workspace observation item and ready_candidate
- denied inventory item maps to denied workspace observation item and blocked_candidate
- missing inventory item maps to missing workspace observation item and waiting_candidate
- oversized inventory item maps to oversized workspace observation item and blocked_candidate
- unknown inventory item maps to unknown workspace observation item and waiting_candidate
- symlink_not_allowed maps to denied workspace observation item and blocked_candidate
- path_escape maps to denied workspace observation item with path_escape
- absolute_path maps to denied workspace observation item with path_escape
- denied_pattern maps to denied workspace observation item with denied_pattern
- over_item_limit maps to denied workspace observation item with too_many_items
- over_metadata_limit maps to denied workspace observation item with metadata_too_large
- unsupported_kind maps to unknown or denied workspace observation item with unsupported_kind

Status rules:

- failed when v0.77 safety audit failed
- blocked when v0.77 safety audit blocked or any projection is blocked_candidate
- partial when some projections are ready_candidate or waiting_candidate and none are blocked or failed
- ready when every projection is ready_candidate and linked

8. Required Pure Harness Audit

Add a pure audit for the harness result.

The audit should check:

- harness input validates
- harness result validates
- projection item ids are unique
- workspace item ids are unique
- each sourceInventoryItemId exists in the v0.77 adapter result
- each projected workspace item id exists in projectionItems
- accepted inventory maps to accepted workspace status
- denied inventory maps to denied workspace status
- missing inventory maps to missing workspace status
- oversized inventory maps to oversized workspace status
- unknown inventory maps to unknown workspace status unless explicitly denied by unsupported kind
- safety audit status matches harness status class
- metadata flags remain true
- no raw content is present
- no metadata claims proof evidence
- no metadata claims obligation closure
- no metadata claims real task completion

9. Capability Map Update

Update the capability map minimally.

Add read-only workspace inventory adapter dry-run harness as implemented with metadata-only.

Keep read-only workspace inventory adapter contract implemented.

Keep read-only workspace inventory adapter safety audit implemented.

Keep production active runtime loop not implemented.

Keep real command execution adapter not implemented.

Keep real file scanning adapter not implemented.

Keep real file reading adapter not implemented.

Keep real diff validation adapter not implemented.

Keep real Continuous Integration invocation not implemented.

Keep feedback metadata as proof evidence not implemented.

Keep controlled scaffold metadata as proof evidence not implemented.

Keep full database-development source pack not implemented.

Keep full academic-research source pack not implemented.

Keep full reverse-research source pack not implemented.

10. System Map Update

Update docs/architecture/current-implementation-system-map.md minimally.

Add v0.78 to the current metadata chain.

Add the dry-run harness row after the v0.77 contract and safety audit.

Keep the next direction section accurate.

The next likely direction after v0.78 should be proof-owned evidence pointer handoff contract.

Do not describe real file scanning as implemented.

Do not describe file body reading as implemented.

Do not describe proof evidence binding as implemented.

11. Required Tests

Add focused tests proving:

- valid harness input validates
- valid projection item validates
- valid harness result validates
- valid harness audit result validates
- parser functions validate JSON text
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid status values are rejected
- invalid projection status values are rejected
- invalid denied reason values are rejected
- invalid bridge readiness hints are rejected
- invalid pointer descriptor target hints are rejected
- rawContentAllowed true is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- raw content carrier field names are rejected
- raw content sentinels are rejected
- proof evidence claims are rejected
- obligation closure claims are rejected
- real task completion claims are rejected
- parent traversal path markers are rejected
- absolute path markers are rejected
- accepted projection with denied reason not none is rejected
- denied projection with denied reason none is rejected
- failed_candidate paired with accepted is rejected
- pure builder returns ready
- pure builder returns partial for missing or unknown items
- pure builder returns blocked for denied item
- pure builder returns blocked for oversized item
- pure builder returns blocked for symlink_not_allowed item
- pure builder returns failed for failed v0.77 safety audit
- pure audit returns passed
- pure audit returns partial
- pure audit returns blocked
- pure audit returns failed for duplicate projection ids
- pure audit returns failed for unlinked inventory ids
- pure audit returns failed for workspace status mismatch
- dry-run harness metadata is not proof evidence
- capability map marks dry-run harness implemented
- production active runtime loop remains not implemented
- real command execution adapter remains not implemented
- real file scanning adapter remains not implemented
- real file reading adapter remains not implemented
- real diff validation adapter remains not implemented
- real Continuous Integration invocation remains not implemented
- feedback metadata as proof evidence remains not implemented
- controlled scaffold metadata as proof evidence remains not implemented
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup
- new files and content do not contain user specified reserved terms

12. Structure Rules

Keep project structure clean.

Reuse existing v0.77 read-only inventory types and validators.

Reuse existing v0.74 workspace observation types and validators.

Reuse existing v0.75 bridge plan types and validators where useful.

Reuse existing v0.76 metadata verifier types and validators where useful.

Do not recreate common validation logic when an existing local contract validator can be called safely.

Keep new source under the project-development feedback contract group.

Keep tests under test/contracts.

Use small local helpers only when they are harness-specific.

Use clear grouped exports.

Do not add heavy dependency.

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

Use a concise v0.78 dry-run harness commit message.
