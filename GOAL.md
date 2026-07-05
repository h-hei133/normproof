# v0.73 Goal: Host Observation Intake Contract

NormProof v0.73 should add a host observation intake contract for project-development feedback and tighten v0.72 host resume response consistency.

This milestone defines how a future host can return compact observation metadata after a resume request.

This is a contract and test milestone.

This is not production active runtime loop integration.

This is not active host execution.

This does not add command execution.

This does not add file scanning.

This does not add file reading.

This does not add diff validation.

This does not add Continuous Integration invocation.

This does not add a runtime verifier.

1. Purpose

v0.72 added the host resume protocol contract.

The next step is to define a compact observation intake contract that can carry host-declared observation metadata back to NormProof.

The observation intake contract must not collect real evidence.

The observation intake contract must not execute commands.

The observation intake contract must not scan files.

The observation intake contract must not read files.

The observation intake contract must not validate real diff content.

The observation intake contract must not call Continuous Integration.

The observation intake contract must not write proof artifacts.

The observation intake contract must not satisfy proof obligations by itself.

This milestone should also fix the v0.72 cleanup note by adding a pure response consistency audit for HostResumeResponseEnvelope responseStatus and itemStatus combinations.

2. Required v0.72 Cleanup

Add a pure host resume response consistency audit.

It should accept:

- HostResumeSessionEnvelope
- HostResumeResponseEnvelope

It should return a compact result object.

Required result fields:

- auditVersion
- status
- responseId
- resumeSessionId
- responseStatus
- observedItemStatuses
- inconsistentInstructionIds
- notes
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.73.

Allowed status values:

- passed
- failed

The audit should fail when:

- responseStatus completed does not satisfy every session instruction
- responseStatus partially_completed has no satisfied or partially_satisfied item
- responseStatus declined has any satisfied or blocked item
- responseStatus blocked has no blocked item
- responseStatus blocked also satisfies every instruction

The audit must not change v0.72 validation semantics.

The audit must not reject normal contract states.

It only reports consistency.

3. Required Host Observation Intake Contract

Add a host observation intake contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.73
- host observation intake envelope
- host observation item
- host observation link audit result
- parser and validator functions
- pure link audit from observation items to host resume instructions
- central export from src/contracts/index.ts

4. Required Observation Intake Shape

The host observation intake envelope should include:

- contract
- version
- intakeId
- resumeSessionId
- responseId
- sessionId
- runId
- loopId
- observationStatus
- observations
- createdAt
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed observationStatus values:

- submitted
- partial
- declined
- blocked

Each observation item should include:

- observationId
- instructionId
- observationKind
- declaredEvidenceIds
- authority
- status
- pointer
- summary
- rawContentAllowed

Allowed observationKind values:

- changed_files_declared
- verification_command_declared
- verification_exit_code_declared
- artifact_pointer_declared
- diff_pointer_declared
- ci_status_pointer_declared
- human_approval_pointer_declared

Allowed authority values:

- A0
- A1
- A2
- A3
- A4

Allowed status values:

- present
- missing
- declined
- blocked

5. Validation Rules

Validators must reject:

- unknown fields
- missing required fields
- duplicate ids
- invalid compact ids
- invalid status values
- invalid observation kinds
- invalid authority values
- observation item instruction ids not declared by the host resume session
- declaredEvidenceIds that are empty when status is present
- pointer that is empty when status is present
- rawContentAllowed true
- raw content carrier field names
- raw content sentinels
- false currentBehaviorUnchanged
- false proofSurfaceBehaviorUnchanged
- false noRuntimeProofBehavior

Normal declined, missing, or blocked observations should validate as valid contract states.

The validator must not read files.

The validator must not execute commands.

The validator must not call runtime.

The validator must not call adapters.

The validator must not write artifacts.

6. Required Observation Link Audit

Add a pure function that audits host observation intake against a host resume session and optional host resume response.

It should return:

- auditVersion
- status
- intakeId
- resumeSessionId
- satisfiedInstructionIds
- missingInstructionIds
- declinedInstructionIds
- blockedInstructionIds
- observationIds
- evidenceIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.73.

Allowed status values:

- passed
- partial
- declined
- blocked
- failed

The audit should mark:

- passed when every session instruction has at least one present observation
- partial when some instructions have present observations and some are still missing
- declined when every submitted observation is declined
- blocked when any observation is blocked and not every instruction is satisfied
- failed when intake/session/response ids are inconsistent

The audit must not throw for normal partial, declined, or blocked intake.

It should throw only for invalid contract shape.

7. Capability Map Update

Update the capability map minimally.

Add host observation intake contract as implemented with contract-level.

Add host resume response consistency audit as implemented with contract-level.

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

8. Required Tests

Add focused tests proving:

- host resume response consistency audit passes for completed matching all instructions
- host resume response consistency audit fails for completed with partial items
- host resume response consistency audit fails for blocked without blocked item
- host resume response consistency audit does not change existing host resume response validation
- valid host observation intake envelope validates
- valid changed files observation validates
- valid verification command observation validates
- valid verification exit code observation validates
- valid artifact pointer observation validates
- valid diff pointer observation validates
- valid Continuous Integration status pointer observation validates
- valid human approval pointer observation validates
- partial, declined, and blocked observation states validate
- observation item instruction ids must exist in the session
- duplicate observation ids are rejected
- duplicate declared evidence ids are rejected
- unknown fields are rejected
- raw content carrier field names are rejected
- raw content sentinels are rejected
- rawContentAllowed true is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- observation link audit returns passed
- observation link audit returns partial
- observation link audit returns declined
- observation link audit returns blocked
- observation link audit returns failed for inconsistent ids
- host observation intake metadata is not proof evidence
- capability map marks host observation intake contract implemented
- capability map marks host resume response consistency audit implemented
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

9. Boundaries

Do not change product behavior.

Do not change proof runtime behavior.

Do not change existing validators except adding the new host resume audit and new observation intake validator.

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

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not introduce user specified reserved terms in file names or file contents.

Do not add heavy dependency.

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

11. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.73 host observation intake commit message.
