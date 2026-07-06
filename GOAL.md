# v0.77 Goal: Read-only Workspace Inventory Adapter Contract

NormProof v0.77 should add a read-only workspace inventory adapter contract for project-development feedback.

This milestone defines a safe contract boundary for future workspace inventory metadata.

This is a contract and test milestone.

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

v0.72 through v0.76 closed the project-development feedback metadata chain through the controlled scaffold metadata verifier.

The next safe step is to define the contract boundary for read-only workspace inventory metadata.

The adapter contract must describe declared compact inventory metadata only.

It must not inspect file bodies.

It must not scan directories as product behavior in this milestone.

It must not execute commands.

It must not validate real diffs.

It must not call Continuous Integration.

It must not write verdict.json.

It must not write ledger.json.

It must not write context-bundle.json.

It must not satisfy proof obligations.

2. Required Contract

Add a read-only workspace inventory adapter contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.77
- adapter policy
- adapter request
- declared inventory item
- adapter result
- adapter safety audit result
- parser and validator functions
- pure safety audit
- central export from src/contracts/index.ts

Suggested path:

src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.ts

Suggested test path:

test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-contracts.test.ts

3. Required Policy Shape

The adapter policy should include:

- contract
- version
- policyId
- workspaceRootId
- allowedPathPatterns
- deniedPathPatterns
- maxInventoryItems
- maxMetadataBytes
- pathContainmentRequired
- followSymlinksAllowed
- fileBodyReadingAllowed
- proofArtifactWritingAllowed
- rawContentAllowed
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Required policy values:

- pathContainmentRequired must be true
- followSymlinksAllowed must be false
- fileBodyReadingAllowed must be false
- proofArtifactWritingAllowed must be false
- rawContentAllowed must be false
- currentBehaviorUnchanged must be true
- proofSurfaceBehaviorUnchanged must be true
- noRuntimeProofBehavior must be true

4. Required Request Shape

The adapter request should include:

- contract
- version
- requestId
- runId
- sessionId
- loopId
- policyId
- workspaceObservationRequestId
- requestedPaths
- createdAt
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

The request must use compact identifiers and compact path strings.

It must not contain raw file bodies.

It must not contain raw diff bodies.

It must not contain command output.

5. Required Declared Inventory Item Shape

Each declared item should include:

- itemId
- requestedPath
- normalizedPath
- itemKind
- exists
- declaredSizeBytes
- hashStrategy
- hashValue
- status
- deniedReason
- rawContentAllowed

Allowed itemKind values:

- file
- directory
- symlink
- unknown

Allowed hashStrategy values:

- none
- declared_sha256
- declared_git_blob
- declared_external

Allowed status values:

- accepted
- denied
- missing
- oversized
- unknown

Allowed deniedReason values:

- none
- denied_pattern
- path_escape
- absolute_path
- symlink_not_allowed
- over_item_limit
- over_metadata_limit
- unsupported_kind
- missing_policy
- missing_request
- unknown

Validation rules:

- accepted item requires deniedReason none
- denied item requires deniedReason not none
- missing item requires exists false
- symlink item must not be accepted
- rawContentAllowed must be false
- declaredSizeBytes must be non-negative
- hashValue must be empty when hashStrategy is none
- requestedPath and normalizedPath must not contain parent traversal markers
- requestedPath and normalizedPath must not be absolute paths
- requestedPath and normalizedPath must be compact strings

6. Required Adapter Result Shape

The adapter result should include:

- contract
- version
- resultId
- requestId
- policyId
- status
- items
- acceptedItemIds
- deniedItemIds
- missingItemIds
- oversizedItemIds
- unknownItemIds
- metadataByteEstimate
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed result status values:

- passed
- partial
- blocked
- failed

The result is compact metadata only.

The result must not write proof artifacts.

The result must not claim proof completion.

7. Required Safety Audit Shape

The safety audit result should include:

- auditVersion
- status
- resultId
- requestId
- policyId
- checkedItemIds
- acceptedItemIds
- deniedItemIds
- missingItemIds
- oversizedItemIds
- unknownItemIds
- policyViolationItemIds
- pathEscapeItemIds
- absolutePathItemIds
- symlinkItemIds
- overLimitItemIds
- notes
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.77.

Allowed audit status values:

- passed
- partial
- blocked
- failed

The audit should return:

- passed when every item is accepted and all policy checks pass
- partial when at least one item is accepted and some items are missing or unknown
- blocked when denied, symlink, path escape, absolute path, or policy violation exists
- failed when contract shape is invalid, ids mismatch, duplicate ids exist, metadata limits are exceeded, or unsafe raw metadata appears

8. Validation Rules

Validators must reject:

- unknown fields
- missing required fields
- duplicate ids
- invalid compact ids
- invalid status values
- invalid itemKind values
- invalid hashStrategy values
- invalid deniedReason values
- rawContentAllowed true
- followSymlinksAllowed true
- fileBodyReadingAllowed true
- proofArtifactWritingAllowed true
- pathContainmentRequired false
- false currentBehaviorUnchanged
- false proofSurfaceBehaviorUnchanged
- false noRuntimeProofBehavior
- raw content carrier field names
- raw content sentinels
- message or note text claiming metadata is proof evidence
- message or note text claiming obligations are closed
- message or note text claiming real task completion
- parent traversal path markers
- absolute path markers
- negative declaredSizeBytes
- hashValue present when hashStrategy is none
- accepted symlink items

Normal denied, missing, oversized, or unknown item states should validate as valid contract states when their deniedReason and flags are consistent.

9. Required Pure Safety Audit

Add a pure function that checks policy, request, result, and declared inventory items.

The function should only inspect compact metadata passed as arguments.

It should not inspect the real filesystem.

It should not read files.

It should not scan directories.

It should not execute commands.

It should not call runtime.

It should not call adapters.

It should not write artifacts.

It should check:

- request policyId matches policy
- result policyId and requestId match request and policy
- item ids are unique
- result item id buckets match item status
- item count does not exceed maxInventoryItems
- metadata byte estimate does not exceed maxMetadataBytes
- every normalized path remains contained by string rules
- denied patterns are respected by string rules
- accepted item paths match allowed patterns by string rules
- symlink items are not accepted
- no raw content is present
- metadata flags remain true
- no metadata item claims proof evidence
- no metadata item claims obligation closure
- no metadata item claims real task completion

10. Capability Map Update

Update the capability map minimally.

Add read-only workspace inventory adapter contract as implemented with contract-level.

Add read-only workspace inventory adapter safety audit as implemented with metadata-only.

Keep read-only workspace inventory adapter contract out of not implemented after this milestone.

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

11. System Map Update

Update docs/architecture/current-implementation-system-map.md minimally.

Add v0.77 to the current metadata chain.

Keep the next direction section accurate.

The next likely direction after v0.77 should be a read-only workspace inventory adapter dry-run harness.

Do not describe real file scanning as implemented.

Do not describe file body reading as implemented.

Do not describe proof evidence binding as implemented.

12. Required Tests

Add focused tests proving:

- valid policy validates
- valid request validates
- valid declared item validates
- valid result validates
- valid audit result validates
- parser functions validate JSON text
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid itemKind values are rejected
- invalid hashStrategy values are rejected
- invalid deniedReason values are rejected
- rawContentAllowed true is rejected
- followSymlinksAllowed true is rejected
- fileBodyReadingAllowed true is rejected
- proofArtifactWritingAllowed true is rejected
- pathContainmentRequired false is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- raw content carrier field names are rejected
- raw content sentinels are rejected
- proof evidence claims are rejected
- obligation closure claims are rejected
- real task completion claims are rejected
- parent traversal path markers are rejected
- absolute path markers are rejected
- negative declaredSizeBytes is rejected
- hashValue with hashStrategy none is rejected
- accepted symlink item is rejected
- denied item with deniedReason none is rejected
- missing item with exists true is rejected
- safety audit returns passed
- safety audit returns partial
- safety audit returns blocked for denied path
- safety audit returns blocked for symlink item
- safety audit returns blocked for path escape
- safety audit returns failed for duplicate item ids
- safety audit returns failed for id mismatch
- safety audit returns failed for metadata byte limit
- read-only workspace inventory metadata is not proof evidence
- capability map marks read-only workspace inventory adapter contract implemented
- capability map marks safety audit implemented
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

13. Structure Rules

Keep project structure clean.

Reuse existing compact id, compact text, timestamp, raw content, unknown field, duplicate id, and behavior flag validation helpers where available.

Do not recreate common validation helpers when existing utilities already cover the same rule.

Keep new source under the project-development feedback contract group.

Keep tests under test/contracts.

Use small local helpers only when they are contract-specific.

Use clear grouped exports.

Do not add heavy dependency.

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

Use a concise v0.77 read-only workspace inventory adapter contract commit message.
