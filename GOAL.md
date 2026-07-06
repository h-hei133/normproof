# v0.84 Goal: Selected Evidence Reader Adapter

NormProof v0.84 should add a selected evidence reader adapter for project-development feedback.

This milestone advances real observed state after v0.83.

This milestone reads only explicitly selected evidence files from a real workspace fixture.

This is not bulk file reading.

This is not directory reading.

This is not proof-owned evidence binding.

This is not command execution.

This is not command output validation.

This is not real diff validation.

This is not Continuous Integration invocation.

This does not write proof artifacts.

This does not write verdict.json.

This does not write ledger.json.

This does not write context-bundle.json.

This does not close obligations.

This does not make adapter output into proof evidence.

1. Purpose

v0.83 added a minimal real read-only workspace inventory adapter.

The next safe step is to let NormProof read only selected evidence files that are explicitly requested, policy-allowed, inventory-backed, size-bounded, and path-contained.

The adapter must not read arbitrary files.

The adapter must not read directories.

The adapter must not scan workspaces.

The adapter must not return raw file body in feedback metadata.

The adapter must not treat read output as proof evidence.

The adapter must not write ledger entries.

The adapter must not satisfy obligations.

The adapter must not finalize completion.

2. Required Adapter

Add a selected evidence reader adapter under project-development feedback adapters.

Suggested source path:

src/adapters/project-development-feedback/selected-evidence-reader-adapter/index.ts

Suggested test path:

test/adapters/project-development-feedback-selected-evidence-reader-adapter.test.ts

Suggested fixture path:

test/fixtures/project-development-feedback/selected-evidence-reader/

Keep the adapter small and isolated.

Prefer Node standard library APIs.

Do not add large dependency.

Do not add a new public contract unless existing contract shapes cannot safely express the adapter input and output.

If new adapter-local types are needed, keep them local to the adapter file and test.

3. Required Inputs

The adapter should accept a compact input object with:

- adapterRunId
- workspaceBasePath
- inventoryResult
- selectedEvidenceRequests
- policy
- createdAt

The inventoryResult must be a v0.77 read-only workspace inventory adapter result.

The adapter must validate inventoryResult with the existing v0.77 result validator before reading selected evidence.

Each selected evidence request should include:

- selectedEvidenceRequestId
- sourceInventoryItemId
- targetEvidenceId
- requestedPath
- evidenceKind
- expectedAuthority
- maxReadBytes
- expectedHashValue
- createdAt
- rawContentReturnAllowed false
- proofOwnerRequired true
- ledgerWriteAllowed false
- obligationClosureAllowed false
- rawContentAllowed false

Allowed evidenceKind values:

- source_file
- config_file
- verification_status_file
- changed_files_manifest
- command_status_pointer
- continuous_integration_status_pointer
- artifact_pointer
- unknown

Allowed expectedAuthority values:

- A0
- A1
- A2
- A3
- A4

4. Required Policy Shape

The adapter policy should include:

- policyId
- allowedEvidenceKinds
- deniedEvidenceKinds
- allowedPathPatterns
- deniedPathPatterns
- maxSelectedEvidenceItems
- maxReadBytesPerItem
- maxTotalReadBytes
- requireInventoryAcceptedItem
- requirePathContainment
- directoryReadAllowed
- bulkReadAllowed
- rawContentReturnAllowed
- proofOwnerRequired
- ledgerWriteAllowed
- obligationClosureAllowed
- rawContentAllowed
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Required values:

- requireInventoryAcceptedItem true
- requirePathContainment true
- directoryReadAllowed false
- bulkReadAllowed false
- rawContentReturnAllowed false
- proofOwnerRequired true
- ledgerWriteAllowed false
- obligationClosureAllowed false
- rawContentAllowed false
- currentBehaviorUnchanged true
- proofSurfaceBehaviorUnchanged true
- noRuntimeProofBehavior true

5. Required Output

The adapter should return a compact selected evidence read result with:

- contract
- version
- resultId
- adapterRunId
- policyId
- inventoryResultId
- status
- items
- acceptedItemIds
- deniedItemIds
- missingItemIds
- oversizedItemIds
- hashMismatchItemIds
- unsupportedKindItemIds
- metadataByteEstimate
- totalReadBytes
- canBindToProof false
- canWriteLedger false
- canCloseObligations false
- currentBehaviorUnchanged true
- proofSurfaceBehaviorUnchanged true
- noRuntimeProofBehavior true

Allowed result status values:

- passed
- partial
- blocked
- failed

Each item should include:

- itemId
- selectedEvidenceRequestId
- sourceInventoryItemId
- targetEvidenceId
- requestedPath
- normalizedPath
- evidenceKind
- expectedAuthority
- exists
- itemKind
- declaredSizeBytes
- readStatus
- deniedReason
- contentHashStrategy
- contentHashValue
- metadataByteEstimate
- rawContentReturned false
- rawContentAllowed false

Allowed readStatus values:

- accepted
- denied
- missing
- oversized
- hash_mismatch
- unsupported_kind
- failed

Allowed deniedReason values:

- none
- inventory_item_not_found
- inventory_item_not_accepted
- path_mismatch
- path_escape
- denied_pattern
- evidence_kind_denied
- evidence_kind_unknown
- directory_read_not_allowed
- bulk_read_not_allowed
- file_too_large
- total_bytes_exceeded
- unsupported_kind
- hash_mismatch
- read_error

6. Filesystem Rules

The adapter must:

- resolve workspaceBasePath once
- require each requested path to stay inside workspaceBasePath
- reject parent traversal markers
- reject absolute requested paths
- reject path escape after normalization
- use the v0.83 inventory result as the source of selectable paths
- require the selected inventory item to be accepted unless policy explicitly fails earlier
- require requestedPath to match the inventory item normalizedPath or requestedPath
- obey allowedPathPatterns
- obey deniedPathPatterns
- obey allowedEvidenceKinds
- obey deniedEvidenceKinds
- reject directory reads
- reject bulk reads beyond maxSelectedEvidenceItems
- check file size before reading
- enforce maxReadBytesPerItem
- enforce maxTotalReadBytes
- return deterministic ordering by selectedEvidenceRequestId
- return compact metadata only

The adapter may read the selected file bytes only after all policy, path, inventory, kind, and size gates pass.

The adapter must never return raw file body.

The adapter must never return snippets.

The adapter must never write files.

The adapter must never write public proof artifacts.

The adapter must never execute shell commands.

The adapter must never call git.

The adapter must never invoke Continuous Integration.

7. Hash Strategy

For accepted selected evidence reads, compute a stable content hash.

Use a standard hash available in Node.

Recommended strategy:

- contentHashStrategy sha256
- contentHashValue lower-case hex digest

For denied, missing, oversized, unsupported, hash mismatch, or failed items, use:

- contentHashStrategy none
- contentHashValue empty string

The hash is adapter metadata only.

The hash is not proof evidence.

The hash does not write ledger.

The hash does not close obligations.

8. Hash Mismatch

If expectedHashValue is present and compact, compare it to the computed hash.

If it differs, return readStatus hash_mismatch and deniedReason hash_mismatch.

Do not return raw body.

Do not throw for normal hash mismatch.

9. Fixture Requirements

Add a small real fixture workspace.

The fixture should include:

- one allowed source file
- one allowed config file
- one selected status file
- one denied file
- one nested allowed file
- one directory
- one oversized file
- one missing selected path case through request only

Do not include large files.

Do not include raw content sentinels.

Do not include user specified reserved terms.

10. Required Tests

Add focused adapter tests proving:

- adapter validates inventoryResult before selected reads
- adapter rejects invalid policy before selected reads
- adapter returns compact selected evidence read result
- accepted selected file returns sha256 hash metadata
- selected config file returns sha256 hash metadata
- selected status file returns sha256 hash metadata
- missing selected path returns missing
- denied path returns denied
- directory selected path returns denied
- oversized selected path returns oversized before body read
- unknown evidence kind returns denied or unsupported
- denied evidence kind returns denied
- inventory item not found returns denied
- inventory item not accepted returns denied
- requested path mismatch returns denied
- parent traversal requested path is rejected or denied
- absolute requested path is rejected or denied
- path escape after normalization is rejected or denied
- max selected evidence count is enforced
- max total read bytes is enforced
- hash mismatch returns hash_mismatch without raw body
- deterministic ordering is stable
- raw file body is never returned
- snippets are never returned
- raw content carrier fields are never returned
- raw content sentinels are rejected or absent
- proof evidence claims are rejected or absent
- ledger write claims are rejected or absent
- obligation closure claims are rejected or absent
- real task completion claims are rejected or absent
- result does not write verdict.json
- result does not write ledger.json
- result does not write context-bundle.json
- result consumes v0.83 inventory result
- capability map marks selected evidence reader adapter implemented
- minimal real read-only workspace inventory adapter remains implemented
- proof-owned evidence binding remains not implemented
- real command execution adapter remains not implemented
- real diff validation adapter remains not implemented
- real Continuous Integration invocation remains not implemented
- feedback metadata as proof evidence remains not implemented
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup
- new files and content do not contain user specified reserved terms

11. Capability Map Update

Update the capability map minimally.

Add selected evidence reader adapter as implemented with adapter-level.

Keep minimal real read-only workspace inventory adapter implemented.

Keep read-only workspace inventory adapter contract implemented.

Keep read-only workspace inventory adapter harness implemented.

Keep proof-owned evidence pointer handoff contract implemented.

Keep deterministic diff evidence policy contract implemented.

Keep verification command observation policy contract implemented.

Keep Continuous Integration status pointer policy contract implemented.

Keep proof-owned evidence binding not implemented.

Keep production active runtime loop not implemented.

Keep real command execution adapter not implemented.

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

12. System Map Update

Update docs/architecture/current-implementation-system-map.md minimally.

Add v0.84 to the project-development observed-state chain.

State that v0.84 reads only selected evidence files from a real workspace after v0.83 inventory gates pass.

State that v0.84 does not perform bulk file reading.

State that v0.84 does not return raw content.

State that v0.84 does not bind proof evidence.

State that v0.84 does not write ledger.

State that v0.84 does not close obligations.

Update the next direction to proof-owned evidence binding candidate rule.

Do not describe proof-owned evidence binding as implemented.

Do not describe command execution as implemented.

Do not describe real diff validation as implemented.

Do not describe real Continuous Integration invocation as implemented.

13. README And STRUCTURE Update

Update README.md and STRUCTURE.md only if needed to keep the current technical solution snapshot aligned.

State that v0.84 adds selected evidence reading after v0.83 requested-path inventory metadata.

Keep proof truth surfaces as verdict.json and ledger.json.

Keep RunInputs frozen.

Keep public artifact paths unchanged.

Keep benchmark totals unchanged.

14. Structure Rules

Keep project structure clean.

Do not create duplicate inventory contract owners.

Reuse v0.77 inventory result validator.

Reuse v0.83 adapter output in tests.

Do not recreate common validation logic when an existing validator can be called safely.

Keep adapter code under src/adapters/project-development-feedback.

Keep tests under test/adapters.

Keep fixture data small and clear.

Do not add large dependency.

Do not add production active loop behavior.

Do not change existing contract semantics.

15. Boundaries

Do not change product behavior outside the new adapter.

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

Do not change v0.82 Continuous Integration status pointer policy semantics.

Do not change v0.83 read-only inventory adapter semantics.

Do not perform bulk file reading.

Do not read directories.

Do not return raw file body.

Do not return snippets.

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

16. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

17. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.84 selected evidence reader adapter commit message.
