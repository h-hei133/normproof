# v0.97 Goal: Proof-owned Evidence Admission Set

NormProof v0.97 should add a proof-owned evidence admission set.

This is a v1-line main development step.

It must consume v0.96 post-work reconciliation metadata.

It must turn reconciled observed selected evidence into admitted evidence pointers for later controlled proof re-evaluation.

It must not treat agent claims as proof.

It must not mutate RunInputs.

It must not write ledger.

It must not close obligations.

It must not run proof re-evaluation.

## Purpose

v0.96 reconciles external agent claims with post-work observed metadata.

v0.97 should decide which observed selected-read evidence items are eligible to enter a later controlled proof re-evaluation step.

proof agent claims with post-work observed metadata.

v0.97 should decideAdmissionReady is only an input gate.

It is not admission by itself.

Only observed selected-read accepted items can become admitted evidence pointers.

## Required Contract

Add:

src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.ts

Required version:

0.97

Required contract name:

ProjectDevelopmentProofOwnedEvidenceAdmissionSet

Required top-level objects:

- ProofOwnedEvidenceAdmissionPolicy
- ProofOwnedEvidenceAdmissionInput
- ProofOwnedEvidenceAdmissionSet
- AdmittedEvidencePointer
- RejectedEvidenceAdmissionItem
- ProofOwnedEvidenceAdmissionAudit

Required admission decision values:

- admitted
- rejected
- needs_observation
- failed

Required admitted pointer fields:

- admittedEvidencePointerId
- targetEvidenceId
- sourceSelectedReadItemId
- sourceEvidenceReturnId
- normalizedPath
- authority
- byteSize
- hashStrategy
- hashValue
- admissionReason
- runInputsProjection

Required rejected item fields:

- rejectedAdmissionItemId
- targetEvidenceId
- sourceSelectedReadItemId
- sourceEvidenceReturnId
- reasonCode

Required admission set fields:

- contract
- version
- admissionSetId
- reconciliationId
- intakeId
- packetId
- agentResultId
- admissionDecision
- admittedEvidencePointers
- rejectedAdmissionItems
- admissionReadySource
- createdAt
- proofBoundary
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Required proof boundary flags:

- proofEvidence false
- agentOutputIsProof false
- observedMetadataIsProof false
- admissionSetIsProof false
- canBindToProof false
- canWriteLedger false
- canCloseObligations false
- finalProofBinding false
- finalizationAllowed false
- canMutateRunInputs false
- canRunProofReevaluation false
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

- validateProofOwnedEvidenceAdmissionPolicy
- validateProofOwnedEvidenceAdmissionInput
- validateProofOwnedEvidenceAdmissionSet
- validateAdmittedEvidencePointer
- validateRejectedEvidenceAdmissionItem
- validateProofOwnedEvidenceAdmissionAudit
- parseProofOwnedEvidenceAdmissionPolicyText
- parseProofOwnedEvidenceAdmissionInputText
- parseProofOwnedEvidenceAdmissionSetText
- buildProofOwnedEvidenceAdmissionSet
- auditProofOwnedEvidenceAdmissionSet

Export the new contract from:

- src/contracts/proof/project-development-feedback/index.ts
- src/contracts/index.ts

## Required Adapter

Add:

src/adapters/project-development-feedback/proof-owned-evidence-admission-set/index.ts

Required adapter function:

buildProjectDevelopmentProofOwnedEvidenceAdmissionSet(input)

Input should consume:

- v0.96 PostWorkReconciliationResult
- v0.96 AgentResultIntake
- post-work selected evidence metadata
- v0.85 candidate result
- v0.88 approval gate result
- v0.90 shadow ledger preview metadata
- policy
- admission set id
- createdAt

Output should contain:

- proof-owned evidence admission set
- proof-owned evidence admission audit

The adapter should reuse:

- v0.96 validators
- v0.84 selected evidence read shape validator
- v0.85 candidate validators
- v0.88 approval gate validators
- v0.90 shadow ledger preview validators
- v0.97 builders and audit

Do not duplicate prior validation logic.

## Admission Rules

Agent claim is not proof.

Agent output is not proof.

Observed metadata is not proof by itself.

Reconciliation metadata is not proof.

proofAdmissionReady is only a gate.

Admission can happen only when:

- reconciliation status is accepted_for_review
- reconciliation proofAdmissionReady is true
- post-work selected evidence metadata status is passed
- selected evidence item readStatus is accepted
- selected evidence item rawContentReturned is false
- selected evidence item rawContentAllowed is false
- selected evidence item has targetEvidenceId
- selected evidence item has contentHashStrategy
- selected evidence item has contentHashValue
- selected evidence item expectedAuthority is A0 or A1
- source evidence return id is accepted by v0.96 reconciliation
- targetEvidenceId matches the accepted selected evidence item
- v0.85 candidate is ready
- v0.88 approval gate is approved for shadow binding
- v0.90 shadow ledger preview is ready or partial

Admission must reject items when:

- required observation is missing
- reconciliation is not ready
- selected evidence item is not accepted
- selected evidence item authority is not A0 or A1
- hash metadata is missing
- targetEvidenceId does not match
- source evidence return id is not accepted
- candidate is not ready
- approval gate is not approved
- shadow ledger preview is rejected, blocked, or failed

## RunInputs Projection

runInputsProjection must be metadata only.

It should state that the admitted pointer may be converted later into RunInputs evidence input by v0.98.

It must not mutate RunInputs.

It must not write verdict.json.

It must not write ledger.json.

It must not close obligations.

It must not run proof re-evaluation.

## E2E Fixture

Extend the deterministic fixture to cover:

v0.93 guarded command output
to v0.94 runtime admission envelope
to v0.95 agent work packet
to v0.95 prompt projection
to v0.96 structured agent result
to v0.96 post-work reconciliation
to v0.97 proof-owned evidence admission set

This fixture must not execute an agent.

This fixture must not execute commands.

This fixture must not write proof artifacts.

This fixture must not mutate RunInputs.

## Tests

Add focused tests:

test/contracts/project-development-feedback-proof-owned-evidence-admission-set-contracts.test.ts

test/adapters/project-development-feedback-proof-owned-evidence-admission-set.test.ts

Test that:

- validators accept valid policy, input, admission set, admitted pointer, rejected item, and audit
- parsers parse deterministic JSON
- builder admits only accepted selected-read items matched by v0.96 accepted evidence returns
- builder rejects when reconciliation proofAdmissionReady is false
- builder rejects when selected-read status is missing, blocked, failed, or not passed
- builder rejects when selected evidence item is not accepted
- builder rejects when authority is not A0 or A1
- builder rejects when hash metadata is missing
- builder rejects when targetEvidenceId does not match
- builder rejects when candidate is not ready
- builder rejects when approval gate is not approved
- builder rejects when shadow ledger preview is rejected, blocked, or failed
- admitted pointer contains normalizedPath, authority, byteSize, hashStrategy, hashValue, and runInputsProjection
- all proof boundary flags stay false
- audit fails unsafe boundary flags
- adapter output is deterministic
- adapter does not import runtime, engine, policy, manifest, command execution APIs, file artifact writers, proof artifact writers, RunInputs mutation APIs, or Continuous Integration APIs
- public exports are available from the domain barrel and src/contracts/index.ts

Update existing doc-lock tests only if required.

## Documentation Updates

Update minimally:

- STRUCTURE.md
- README.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-development-feedback-module-map.md

Document v0.97 as Proof-owned Evidence Admission Set.

State clearly:

- v0.97 consumes v0.96 post-work reconciliation metadata
- v0.97 emits admitted evidence pointer metadata
- v0.97 does not treat agent output as proof
- v0.97 does not treat observed metadata as proof by itself
- v0.97 does not bind proof evidence
- v0.97 does not mutate RunInputs
- v0.97 does not write ledger
- v0.97 does not close obligations
- v0.97 does not run proof re-evaluation
- next direction is Controlled Proof Re-evaluation Integration

## Boundaries

Do not change v0.96 behavior.

Do not change v0.95 behavior.

Do not change v0.94 behavior.

Do not change v0.93 behavior.

Do not change package.json.

Do not add scripts.

Do not add dependencies.

Do not change artifact names.

Do not change verdict.json or ledger.json proof truth.

Do not mutate RunInputs.

Do not bind proof evidence.

Do not write ledger.

Do not close obligations.

Do not run proof re-evaluation.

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
- npm test -- test/contracts/project-development-feedback-agent-result-intake-contracts.test.ts
- npm test -- test/contracts/project-development-feedback-proof-owned-evidence-admission-set-contracts.test.ts test/adapters/project-development-feedback-proof-owned-evidence-admission-set.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit after all checks pass.
