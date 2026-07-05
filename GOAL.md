# v0.72 Goal: Host Resume Protocol Contract

NormProof v0.72 should add a real host resume protocol contract for project-development feedback.

This milestone defines the compact contract boundary for host resume interaction.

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

The current project-development feedback chain has metadata-only resume projection and controlled scaffold resume packaging.

The capability map still marks real host resume protocol as not implemented.

v0.72 should define a compact host resume protocol contract that allows a future host to receive resume instructions and return compact resume responses.

This contract must not execute the resume.

This contract must not collect real evidence.

This contract must not write proof artifacts.

This contract must not satisfy proof obligations by itself.

2. Required Contract

Add a host resume protocol contract under project-development feedback contracts.

Use a stable grouped path under src/contracts/proof/project-development-feedback.

The contract should include:

- version constant 0.72
- host resume session envelope
- host resume instruction envelope
- host resume response envelope
- host resume response item
- host resume protocol result
- parser and validator functions
- central export from src/contracts/index.ts

The contract should reuse existing compact ids where possible.

It should be compatible with current HostFeedbackSession, HostFeedbackStepResult, ControlledScaffoldResume, and ControlledScaffoldReviewSummary metadata.

3. Required Shape

The host resume session envelope should include:

- contract
- version
- resumeSessionId
- sessionId
- runId
- loopId
- sourceResultId
- sourcePacketId
- sourceSummaryId
- instructionIds
- createdAt
- noRuntimeProofBehavior

The host resume instruction envelope should include:

- instructionId
- actionKind
- expectedEvidenceIds
- reason
- blocking
- rawContentAllowed

The host resume response envelope should include:

- contract
- version
- responseId
- resumeSessionId
- sessionId
- runId
- loopId
- respondedInstructionIds
- responseStatus
- items
- createdAt
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed responseStatus values:

- completed
- partially_completed
- declined
- blocked

Each response item should include:

- instructionId
- itemStatus
- declaredEvidenceIds
- note
- rawContentAllowed

Allowed itemStatus values:

- satisfied
- partially_satisfied
- declined
- blocked

The host resume protocol result should include:

- contract
- version
- resultId
- responseId
- status
- satisfiedInstructionIds
- remainingInstructionIds
- declinedInstructionIds
- blockedInstructionIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Allowed result status values:

- resume_completed
- resume_partial
- resume_declined
- resume_blocked

4. Validation Rules

Validators must reject:

- unknown fields
- missing required fields
- duplicate ids
- invalid compact ids
- invalid status values
- mismatched resumeSessionId
- response item instruction ids not declared by the session
- respondedInstructionIds not declared by the session
- declaredEvidenceIds that are empty when itemStatus is satisfied
- rawContentAllowed true
- raw content carrier field names
- false currentBehaviorUnchanged
- false proofSurfaceBehaviorUnchanged
- false noRuntimeProofBehavior

Normal declined or blocked host responses should validate as valid contract states.

The validator must not read files.

The validator must not execute commands.

The validator must not call runtime.

The validator must not call adapters.

The validator must not write artifacts.

5. Required Pure Projection

Add a pure function that evaluates a host resume response against a host resume session envelope.

The function should return a host resume protocol result.

It should be deterministic.

It should not throw for normal declined, partial, or blocked responses.

It should throw only for invalid contract shape.

It should mark status as:

- resume_completed when every instruction is satisfied
- resume_partial when some instructions remain
- resume_declined when all responded items are declined
- resume_blocked when any item is blocked and none complete all instructions

6. Capability Map Update

Update the capability map minimally.

Move real host resume protocol out of the not implemented table only if the implemented row clearly says contract-level.

Add host resume protocol contract as implemented.

Keep production active runtime loop not implemented.

Keep real command execution adapter not implemented.

Keep real file scanning adapter not implemented.

Keep real file reading adapter not implemented.

Keep real diff validation adapter not implemented.

Keep real Continuous Integration invocation not implemented.

Keep runtime verifier for controlled scaffold not implemented.

Keep feedback metadata as proof evidence not implemented.

Keep controlled scaffold metadata as proof evidence not implemented.

7. Required Tests

Add focused tests proving:

- valid host resume session envelope validates
- valid instruction envelope validates
- valid completed response validates
- valid partial response validates
- valid declined response validates
- valid blocked response validates
- response item instruction ids must exist in the session
- respondedInstructionIds must exist in the session
- duplicate ids are rejected
- unknown fields are rejected
- raw content carrier field names are rejected
- rawContentAllowed true is rejected
- false behavior unchanged flags are rejected
- false noRuntimeProofBehavior is rejected
- pure projection returns resume_completed
- pure projection returns resume_partial
- pure projection returns resume_declined
- pure projection returns resume_blocked
- host resume protocol metadata is not proof evidence
- capability map marks host resume protocol contract implemented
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

8. Boundaries

Do not change product behavior.

Do not change proof runtime behavior.

Do not change existing validators except adding the new contract validator.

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

9. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

10. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.72 host resume protocol commit message.
