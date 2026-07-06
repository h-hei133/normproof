# v0.76 Goal: Controlled Scaffold Metadata Verifier

NormProof v0.76 should add a controlled scaffold metadata verifier for project-development feedback and tighten v0.75 bridge pointer semantics.

This milestone verifies compact metadata consistency across the controlled scaffold, host resume, host observation, workspace dry-run, and evidence adapter bridge chain.

This is a metadata verifier and test milestone.

This is not production active runtime loop integration.

This is not active host execution.

This does not add real file scanning.

This does not add real file reading.

This does not add command execution.

This does not add diff validation.

This does not add Continuous Integration invocation.

This does not write proof artifacts.

This does not make metadata into proof evidence.

1. Purpose

v0.72 added host resume protocol metadata.

v0.73 added host observation intake metadata.

v0.74 added workspace observation design and dry-run metadata.

v0.75 added evidence adapter bridge plan metadata.

The next safe step is to verify this metadata chain for internal consistency.

The verifier must not verify real task completion.

The verifier must not collect evidence.

The verifier must not read files.

The verifier must not scan directories.

The verifier must not execute commands.

The verifier must not validate real diff content.

The verifier must not call Continuous Integration.

The verifier must not write verdict.json.

The verifier must not write ledger.json.

The verifier must not satisfy proof obligations by itself.

2. Required v0.75 Cleanup

Add a bridge pointer descriptor and pointer descriptor audit.

This fixes the v0.75 concern that a single observation pointer field can become too broad for future adapters.

Do not change v0.75 bridge plan semantics.

Do not change host observation intake semantics.

Add compact descriptor metadata that clarifies pointer role by evidencePointerKind.

The pointer descriptor should include:

- descriptorId
- bridgeItemId
- sourceObservationId
- pointerKind
- pointerRole
- pointerId
- targetInventoryItemId
- targetArtifactId
- targetExternalStatusId
- targetHumanApprovalId
- rawContentAllowed

Allowed pointerRole values:

- workspace_inventory_item
- artifact_metadata
- external_status_metadata
- human_approval_metadata
- not_applicable

The pointer descriptor audit should return:

- auditVersion
- status
- checkedDescriptorIds
- missingDescriptorBridgeItemIds
- mismatchedPointerKindIds
- invalidPointerRoleIds
- unlinkedTargetIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.76.

Allowed status values:

- passed
- partial
- blocked
- failed

The audit should fail when:

- descriptor bridge item id is not in the bridge plan
- descriptor pointerKind does not match the bridge item
- workspace inventory pointer lacks targetInventoryItemId
- artifact pointer lacks targetArtifactId
- external status pointer lacks targetExternalStatusId
- human approval pointer lacks targetHumanApprovalId
- descriptor target inventory item is not present in workspace inventory metadata
- rawContentAllowed true

The audit should return partial when descriptors are missing for waiting bridge items only.

3. Required Metadata Verifier Contract

Add a controlled scaffold metadata verifier contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.76
- verifier input
- verifier result
- verifier issue
- parser and validator functions
- pure metadata verifier
- central export from src/contracts/index.ts

4. Required Verifier Input Shape

The verifier input should include:

- contract
- version
- verifierInputId
- runId
- sessionId
- loopId
- sourceResultId
- sourcePacketId
- resumeSessionId
- resumeResponseId
- observationIntakeId
- workspaceDryRunResultId
- bridgePlanId
- bridgeAuditStatus
- pointerDescriptorAuditStatus
- createdAt
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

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

5. Required Verifier Issue Shape

Each verifier issue should include:

- issueId
- issueKind
- relatedId
- severity
- message
- rawContentAllowed

Allowed issueKind values:

- id_mismatch
- missing_link
- unsafe_metadata
- audit_failed
- audit_blocked
- audit_partial
- proof_surface_violation
- unsupported_state

Allowed severity values:

- info
- warning
- blocking

6. Required Verifier Result Shape

The verifier result should include:

- contract
- version
- verifierResultId
- verifierInputId
- status
- verifiedLinkIds
- missingLinkIds
- inconsistentLinkIds
- unsafeMetadataIds
- issues
- finalCanFinalize
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed status values:

- verified
- partial
- blocked
- failed

finalCanFinalize must always be false in this milestone.

7. Validation Rules

Validators must reject:

- unknown fields
- missing required fields
- duplicate ids
- invalid compact ids
- invalid status values
- invalid issueKind values
- invalid severity values
- rawContentAllowed true
- false currentBehaviorUnchanged
- false proofSurfaceBehaviorUnchanged
- false noRuntimeProofBehavior
- finalCanFinalize true
- raw content carrier field names
- raw content sentinels
- issue message claiming metadata is proof evidence
- issue message claiming obligations are closed
- issue message claiming real task completion

Normal partial, blocked, or failed metadata states should validate as valid contract states.

The validator must not read files.

The validator must not scan directories.

The validator must not execute commands.

The validator must not call runtime.

The validator must not call adapters.

The validator must not write artifacts.

8. Required Pure Metadata Verifier

Add a pure function that verifies metadata consistency across:

- verifier input
- host resume session envelope
- host resume response envelope
- host resume response consistency audit
- host observation intake envelope
- host observation link audit result
- host observation intake consistency audit
- workspace observation dry-run result
- workspace observation inventory items
- evidence adapter bridge plan result
- evidence adapter bridge audit result
- bridge pointer descriptors
- bridge pointer descriptor audit result

The verifier should only inspect compact metadata passed as arguments.

It should not inspect the real filesystem.

It should not read files.

It should not execute commands.

It should not call runtime.

It should not call adapters.

The verifier should check:

- runId, sessionId, and loopId are consistent across available metadata
- resume session and response ids match
- observation intake links to the resume session and response
- observation link audit links to the intake and resume session
- workspace dry-run result links to requested workspace metadata by ids where available
- bridge plan links to observation intake and workspace dry-run metadata
- bridge audit links to the bridge plan
- pointer descriptors link to bridge items and target metadata
- all compact audits are passed, partial, blocked, or failed consistently
- metadata flags remain true
- no metadata item claims proof evidence
- no metadata item claims obligation closure
- no metadata item claims real task completion

The verifier should return:

- verified when all required links exist and all audits passed
- partial when all required links are safe but one or more audits are partial
- blocked when any audit is blocked or any blocking issue exists
- failed when ids are inconsistent, audits failed, pointer descriptor audit failed, unsafe metadata exists, or raw content appears

9. Capability Map Update

Update the capability map minimally.

Add controlled scaffold metadata verifier as implemented with metadata-only.

Add bridge pointer descriptor audit as implemented with contract-level or metadata-only.

Move runtime verifier for controlled scaffold out of not implemented only if the implemented row clearly says metadata verifier, not proof-runtime verifier.

Keep production active runtime loop not implemented.

Keep real command execution adapter not implemented.

Keep real file scanning adapter not implemented.

Keep real file reading adapter not implemented.

Keep real diff validation adapter not implemented.

Keep real Continuous Integration invocation not implemented.

Keep feedback metadata as proof evidence not implemented.

Keep controlled scaffold metadata as proof evidence not implemented.

10. Required Tests

Add focused tests proving:

- valid pointer descriptor validates
- valid pointer descriptor audit validates
- pointer descriptor audit passes for linked descriptors
- pointer descriptor audit returns partial for missing waiting descriptors only
- pointer descriptor audit fails for mismatched pointerKind
- pointer descriptor audit fails for missing workspace inventory target
- pointer descriptor audit fails for rawContentAllowed true
- valid verifier input validates
- valid verifier issue validates
- valid verifier result validates
- parser functions validate JSON text
- unknown fields are rejected
- duplicate ids are rejected
- invalid compact ids are rejected
- invalid issueKind values are rejected
- invalid severity values are rejected
- rawContentAllowed true is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- finalCanFinalize true is rejected
- raw content carrier field names are rejected
- raw content sentinels are rejected
- messages claiming metadata proof evidence are rejected
- messages claiming obligation closure are rejected
- metadata verifier returns verified
- metadata verifier returns partial
- metadata verifier returns blocked
- metadata verifier returns failed for id mismatch
- metadata verifier returns failed for failed bridge audit
- metadata verifier returns failed for failed pointer descriptor audit
- metadata verifier returns failed for unsafe metadata
- controlled scaffold metadata verifier metadata is not proof evidence
- pointer descriptor metadata is not proof evidence
- capability map marks controlled scaffold metadata verifier implemented
- capability map marks bridge pointer descriptor audit implemented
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

11. Boundaries

Do not change product behavior.

Do not change proof runtime behavior.

Do not change existing validators except adding the new verifier and pointer descriptor validators.

Do not change existing project-development feedback profile behavior.

Do not change context budget semantics.

Do not change controlled scaffold semantics.

Do not change host resume protocol semantics.

Do not change host observation intake semantics.

Do not change workspace observation design semantics.

Do not change evidence adapter bridge plan semantics.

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

Do not close obligations.

Do not mark proof complete.

Do not introduce user specified reserved terms in file names or file contents.

Do not add heavy dependency.

12. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

13. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.76 metadata verifier commit message.
