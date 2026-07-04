# v0.52 Goal: Evidence Handoff Contract

NormProof v0.52 should add the evidence handoff contract for project development feedback.

This milestone defines how compact evidence returned by the host satisfies evidence requested by a repair packet.

This is not active loop execution.

1. Purpose

The project now has:

- host feedback contracts
- project development feedback profile
- packet fixture
- packet builder
- exchange harness
- loop harness
- adapter boundary contract

The next missing piece is evidence handoff.

v0.51 defines how the host submits a step and receives a feedback packet.

v0.52 should define how the host returns compact evidence after a repair packet and how NormProof determines whether the expected evidence ids are satisfied.

This version should also clean up two v0.51 notes:

- step submission validation should be able to enforce evidencePointers coverage against request.evidenceSummary
- retry fixture hostClaim summary should no longer say verification evidence is missing after evidence is present

2. Hard Boundaries

Do not change RunInputs.

Do not change sidecar input shape.

Do not change sidecar result shape.

Do not change verdict semantics.

Do not change ledger semantics.

Do not change proof gap semantics.

Do not change repair request semantics.

Do not change benchmark expected totals.

Do not change data-analysis-review-v0 proof behavior.

Do not add active host loop execution.

Do not add active runtime verifier behavior.

Do not add active project-development enforcement.

Do not execute commands inside evidence handoff code.

Do not scan files inside evidence handoff code.

Do not read or write project files inside evidence handoff code.

Do not validate real command output.

Do not validate real git diff.

Do not let evidence handoff metadata become proof evidence.

Do not write evidence handoff metadata into ledger evidenceRegistry or evidenceBindings.

Do not let handoff ids, handoff item ids, satisfaction ids, session ids, submission ids, result ids, evidence pointer ids, feedback packet ids, item ids, repair ids, profile ids, template ids, adapter boundary versions, or evidence handoff versions close current obligations.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Contract

Add a metadata-only evidence handoff contract.

Suggested path:

- src/contracts/proof/project-development-feedback/evidence-handoff-contracts.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION
- EvidenceHandoffBundle
- EvidenceHandoffItem
- RepairEvidenceSatisfaction
- EvidenceHandoffValidationResult
- validateEvidenceHandoffBundle
- validateEvidenceHandoffItem
- evaluateRepairEvidenceSatisfaction
- validateEvidenceHandoffAgainstResult
- parseEvidenceHandoffBundleText

Use evidence handoff version 0.52.

4. Required Shapes

4.1 EvidenceHandoffItem

Required fields:

- evidenceId
- authority
- kind
- present
- status
- compactSummary
- pointer
- rawContentAllowed
- satisfiesRepairInstructionIds

Allowed authority values:

- A0
- A1
- A2
- A3
- A4

Allowed status values:

- present
- missing
- unavailable

Rules:

- evidenceId must be compact
- kind must be compact
- compactSummary must be compact
- pointer must be compact
- rawContentAllowed must be false
- present true requires status present
- present false requires status missing or unavailable
- satisfiesRepairInstructionIds must be compact and unique
- blocking repair evidence should not rely only on A3 or A4 in tests

4.2 EvidenceHandoffBundle

Required fields:

- handoffVersion
- bundleId
- sessionId
- runId
- loopId
- sourceResultId
- sourcePacketId
- items
- createdAt
- noRuntimeProofBehavior

Rules:

- handoffVersion must be 0.52
- items must validate
- item evidenceId values must be unique
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true
- bundle must be compact
- bundle must reject raw content sentinel strings

4.3 RepairEvidenceSatisfaction

Required fields:

- repairInstructionId
- expectedEvidenceIds
- providedEvidenceIds
- missingEvidenceIds
- satisfied

Rules:

- expectedEvidenceIds must be compact and unique
- providedEvidenceIds must be compact and unique
- missingEvidenceIds must equal expected ids not provided by present handoff items
- satisfied is true only when missingEvidenceIds is empty

4.4 EvidenceHandoffValidationResult

Required fields:

- handoffVersion
- bundleId
- sourceResultId
- sourcePacketId
- satisfactions
- allRequiredEvidenceSatisfied
- providedEvidenceIds
- missingEvidenceIds
- noRuntimeProofBehavior

Rules:

- allRequiredEvidenceSatisfied is true only when all satisfactions are satisfied
- providedEvidenceIds is the unique union of present handoff item evidence ids used for source packet repair instructions
- missingEvidenceIds is the unique union of all missing evidence ids
- noRuntimeProofBehavior must be true

5. Required Evaluation Behavior

evaluateRepairEvidenceSatisfaction should take:

- repair instruction expectedEvidenceIds
- handoff items

It should return RepairEvidenceSatisfaction.

An evidence id is provided only when:

- a handoff item has the same evidenceId
- present is true
- status is present
- rawContentAllowed is false
- the item satisfies the repair instruction id

validateEvidenceHandoffAgainstResult should take:

- EvidenceHandoffBundle
- HostFeedbackStepResult

It should return EvidenceHandoffValidationResult.

It must reject:

- sourceResultId mismatch
- sourcePacketId mismatch
- runId mismatch
- loopId mismatch
- sessionId mismatch
- handoff item that references unknown repairInstructionId
- handoff item evidenceId not requested by its referenced repair instruction
- duplicate handoff item evidenceId
- rawContentAllowed true
- raw content sentinel strings

It must evaluate every repair instruction in the source packet.

It must not require unrelated evidence ids.

6. v0.51 Cleanup Requirements

6.1 Evidence pointer coverage

Tighten HostFeedbackStepSubmission validation.

When validateHostFeedbackStepSubmission receives a session, it should also enforce evidence pointer coverage against request.evidenceSummary:

- every request.evidenceSummary evidenceId must have exactly one evidence pointer
- every evidence pointer evidenceId must exist in request.evidenceSummary
- evidence pointer present must match request evidenceSummary present
- evidence pointer status must match request evidenceSummary status when status values overlap
- evidence pointer authority must match request evidenceSummary authority
- evidence pointer kind must match request evidenceSummary sourceKind

Add tests for missing pointer, extra pointer, present mismatch, status mismatch, authority mismatch, and kind mismatch.

6.2 Retry fixture summary

Update the v0.51 valid retry submission fixture so the repaired request hostClaim summary accurately says compact verification evidence is present.

Do not change the fixture structure except for required consistency.

7. Required Fixtures

Add compact tracked fixtures if useful.

Suggested path:

- test/fixtures/project-development-feedback/evidence-handoff/valid-handoff-bundle.json
- test/fixtures/project-development-feedback/evidence-handoff/partial-handoff-bundle.json

The valid bundle should satisfy all repair instructions from the existing v0.51 valid step result.

The partial bundle should satisfy only typecheck evidence and leave test and benchmark evidence missing.

Fixtures must be compact.

Fixtures must not include raw command output, raw file bodies, raw diffs, raw dataset rows, raw paper bodies, or final answer bodies.

8. Required Tests

Add focused tests proving:

- evidence handoff version is 0.52
- valid handoff item validates
- valid handoff bundle validates
- parse handoff bundle text works
- valid handoff against v0.51 step result produces allRequiredEvidenceSatisfied true
- valid handoff missingEvidenceIds is empty
- partial handoff against v0.51 step result produces allRequiredEvidenceSatisfied false
- partial handoff missingEvidenceIds includes test and benchmark evidence ids
- repair instruction satisfaction detects missing evidence
- handoff rejects unknown fields
- handoff rejects invalid version
- handoff rejects invalid createdAt
- handoff rejects invalid authority
- handoff rejects rawContentAllowed true
- handoff rejects raw content sentinel strings
- handoff rejects duplicate item evidence ids
- handoff rejects sourceResultId mismatch
- handoff rejects sourcePacketId mismatch
- handoff rejects runId mismatch
- handoff rejects loopId mismatch
- handoff rejects sessionId mismatch
- handoff rejects unknown repairInstructionId
- handoff rejects evidenceId not requested by referenced repair instruction
- v0.51 step submission rejects missing evidence pointer
- v0.51 step submission rejects extra evidence pointer
- v0.51 step submission rejects pointer present mismatch
- v0.51 step submission rejects pointer status mismatch
- v0.51 step submission rejects pointer authority mismatch
- v0.51 step submission rejects pointer kind mismatch
- v0.51 retry fixture summary is accurate after evidence is present
- central export exists
- evidence handoff metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- direction docs still identify v0.52 as Evidence Handoff Contract

9. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- evidence handoff version
- handoff bundle ids
- handoff item evidence ids
- repair satisfaction ids
- session id
- source result id
- source packet id
- run id
- loop id
- repair instruction ids
- feedback item ids
- adapter boundary version
- profile id

Verify absence from:

- ledger evidenceRegistry
- ledger evidenceBindings
- context bundle evidenceCards
- context bundle requiredEvidence

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

11. Commit

Commit only after all required evidence handoff contract work and v0.51 cleanup work are implemented and all verification commands pass.

Use a concise v0.52 evidence handoff contract commit message.
