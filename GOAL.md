# v0.98 Goal: Controlled Proof Re-evaluation Integration

NormProof v0.98 should add controlled proof re-evaluation integration for project-development admitted evidence.

This is a v1-line main development step.

It must consume v0.97 proof-owned evidence admission set metadata.

It must convert admitted evidence pointers into a controlled RunInputs augmentation preview.

It must use the existing proof evaluation and ledger building path for integrated preview results.

It must not patch ledger directly.

It must not write proof artifacts.

It must not close obligations by adapter logic.

## Purpose

v0.97 emits admitted evidence pointer metadata for later proof re-evaluation.

v0.98 should feed those admitted pointers into the existing proof path in a controlled preview flow.

The key rule:

admitted pointers do not close obligations by themselves.

Only existing proof evaluation can produce integrated verdict and ledger preview changes.

## Required Contract

Add:

src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/index.ts

Required version:

0.98

Required contract name:

ProjectDevelopmentControlledProofReevaluation

Required top-level objects:

- ControlledProofReevaluationPolicy
- ControlledProofReevaluationInput
- ControlledRunInputsAugmentation
- ControlledProofReevaluationResult
- ControlledProofReevaluationDelta
- ControlledProofReevaluationAudit

Required status values:

- integrated
- no_change
- blocked
- failed

Required augmentation fields:

- augmentationId
- admissionSetId
- baselineRunId
- admittedEvidencePointerIds
- projectedEvidenceInputs
- mutatesBaselineRunInputs
- writesArtifacts
- closesObligations
- createdAt

Required projected evidence input fields:

- projectedEvidenceInputId
- sourceAdmittedEvidencePointerId
- targetEvidenceId
- normalizedPath
- authority
- hashStrategy
- hashValue
- byteSize
- projectionStatus

Required result fields:

- contract
- version
- resultId
- admissionSetId
- baselineRunId
- status
- augmentation
- baselineVerdictPreview
- integratedVerdictPreview
- baselineLedgerPreview
- integratedLedgerPreview
- delta
- createdAt
- proofBoundary
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noArtifactWrite

Required delta fields:

- verdictChanged
- newlySatisfiedObligationIds
- stillUnsatisfiedObligationIds
- newlyBoundEvidenceIds
- rejectedProjectedEvidenceInputIds
- notes

Required proof boundary flags:

- admissionSetIsProof false
- canPatchLedger false
- canWriteLedger false
- canWriteVerdict false
- canCloseObligationsByAdapter false
- canMutateBaselineRunInputs false
- canExecuteAgent false
- canExecuteCommand false
- canValidateCommandOutput false
- canValidateDiff false
- canInvokeContinuousIntegration false
- rawContentIncluded false
- rawContentAllowed false
- selectedReadHashIsProof false
- shadowBindingIsProofEvidence false

Required functions:

- validateControlledProofReevaluationPolicy
- validateControlledProofReevaluationInput
- validateControlledRunInputsAugmentation
- validateControlledProofReevaluationResult
- validateControlledProofReevaluationDelta
- validateControlledProofReevaluationAudit
- parseControlledProofReevaluationPolicyText
- parseControlledProofReevaluationInputText
- parseControlledProofReevaluationResultText
- buildControlledRunInputsAugmentation
- buildControlledProofReevaluationDelta
- auditControlledProofReevaluation

Export the new contract from:

- src/contracts/proof/project-development-feedback/index.ts
- src/contracts/index.ts

## Required Integration Entry

Add:

src/runtime/project-development-feedback/controlled-proof-reevaluation/index.ts

Required function:

runProjectDevelopmentControlledProofReevaluation(input)

Input should consume:

- v0.97 ProofOwnedEvidenceAdmissionSet
- baseline RunInputs
- compiled obligations or existing proof evaluation input used by current proof path
- existing proof evaluation function
- existing ledger builder function
- policy
- result id
- augmentation id
- createdAt

Output should contain:

- controlled proof re-evaluation result
- controlled proof re-evaluation audit

Reuse existing proof runtime and ledger builder functions.

Do not create a new ledger writer.

Do not create a new obligation closer.

Do not create a new proof engine.

Do not write verdict.json.

Do not write ledger.json.

## Re-evaluation Flow

The flow must be:

- validate v0.97 admission set
- reject if admission decision is not admitted
- convert admittedEvidencePointers into projected evidence inputs
- create controlled RunInputs augmentation preview
- build integrated RunInputs value without mutating the baseline object
- run existing proof evaluation on baseline RunInputs
- run existing proof evaluation on integrated RunInputs
- build baseline ledger preview using existing ledger builder
- build integrated ledger preview using existing ledger builder
- compute deterministic delta
- return preview metadata and audit

## Core Rules

Admission set is not proof.

Admitted pointer is not obligation closure.

Projected evidence input is not proof by itself.

Ledger preview must come from existing ledger builder.

Verdict preview must come from existing proof evaluation.

Obligation delta must come from comparing baseline and integrated proof results.

Adapter logic must not decide obligation closure.

No direct ledger patching.

No artifact writing.

No command execution.

No agent execution.

## Evidence Projection Rules

Each admitted pointer may produce one projected evidence input only when:

- admission decision is admitted
- admitted pointer has targetEvidenceId
- admitted pointer has normalizedPath
- admitted pointer authority is A0 or A1
- admitted pointer has hashStrategy not none
- admitted pointer has hashValue
- admitted pointer runInputsProjection is metadata_only
- admitted pointer runInputsProjection mutatesRunInputs is false
- admitted pointer runInputsProjection writesLedger is false
- admitted pointer runInputsProjection closesObligations is false
- admitted pointer runInputsProjection runsProofReevaluation is false

Projection must reject unsafe pointers.

Projection must preserve source pointer id.

Projection must not read file body.

Projection must not add raw content.

## Tests

Add focused tests:

test/contracts/project-development-feedback-controlled-proof-reevaluation-contracts.test.ts

test/runtime/project-development-feedback-controlled-proof-reevaluation.test.ts

Test that:

- validators accept valid policy, input, augmentation, result, delta, and audit
- parsers parse deterministic JSON
- augmentation projects admitted pointers into controlled evidence inputs
- augmentation does not mutate baseline RunInputs
- non-admitted admission set returns blocked
- unsafe admitted pointer projection is rejected
- existing proof evaluation is called for baseline and integrated inputs
- existing ledger builder is called for baseline and integrated previews
- delta reports newly satisfied obligations only from integrated proof result comparison
- result never writes verdict.json or ledger.json
- all proof boundary flags stay false
- audit fails unsafe boundary flags
- integration output is deterministic
- integration entry does not import command execution APIs, agent execution APIs, file artifact writers, proof artifact writers, or Continuous Integration APIs
- public exports are available from the domain barrel and src/contracts/index.ts

Update existing doc-lock tests only if required.

## Documentation Updates

Update minimally:

- STRUCTURE.md
- README.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-development-feedback-module-map.md

Document v0.98 as Controlled Proof Re-evaluation Integration.

State clearly:

- v0.98 consumes v0.97 admitted evidence pointer metadata
- v0.98 creates controlled RunInputs augmentation preview
- v0.98 uses existing proof evaluation
- v0.98 uses existing ledger builder for previews
- v0.98 does not patch ledger
- v0.98 does not write verdict.json
- v0.98 does not write ledger.json
- v0.98 does not close obligations by adapter logic
- next direction is Narrow Public Self-development Workflow Command

## Cleanup

Overwrite GOAL.md cleanly with this v0.98 goal.

Do not preserve older damaged goal text.

Do not change unrelated architecture diagnosis files.

## Boundaries

Do not change v0.97 behavior.

Do not change v0.96 behavior.

Do not change v0.95 behavior.

Do not change v0.94 behavior.

Do not change package.json.

Do not add scripts.

Do not add dependencies.

Do not change artifact names.

Do not change verdict.json or ledger.json proof truth.

Do not patch ledger.

Do not write proof artifacts.

Do not close obligations by adapter logic.

Do not mutate baseline RunInputs.

Do not execute agent.

Do not execute host commands.

Do not validate command output.

Do not validate real diffs.

Do not invoke Continuous Integration.

Do not start production active runtime loop.

Do not add large dependency.

Do not use user specified reserved words in file names or file contents.

## Verification

Run:

- npm run typecheck
- npm test -- test/contracts/project-development-feedback-proof-owned-evidence-admission-set-contracts.test.ts
- npm test -- test/contracts/project-development-feedback-controlled-proof-reevaluation-contracts.test.ts test/runtime/project-development-feedback-controlled-proof-reevaluation.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit after all checks pass.
