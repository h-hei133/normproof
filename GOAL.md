# v0.44 Goal: Gate-mediated Host Feedback Loop Contract

NormProof v0.44 should define the contract for feeding unfinished work back to the host during task execution.

This milestone moves NormProof toward an interactive gate feedback loop.

This is not a runtime enforcement change.

1. Purpose

Define how NormProof can evaluate an in-progress host step, identify open obligations, and return structured feedback that tells the host what to fix before final completion.

This version should answer:

- what the host sends during a step
- what NormProof returns when work is incomplete
- how missing evidence is described
- how repair instructions are represented
- how the host can resume after repair
- how loop state is tracked without changing current proof truth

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

Do not let feedback loop metadata become proof evidence.

Do not write feedback loop metadata into ledger evidenceRegistry or evidenceBindings.

Do not let feedback packets close obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Contract

Add a compact TypeScript contract for gate-mediated host feedback.

Suggested path:

- src/contracts/proof/host-feedback-contracts.ts

Export it from the central contracts index.

The contract should define:

- HostStepRequest
- HostStepIntent
- HostStepEvidenceSummary
- GateFeedbackPacket
- GateFeedbackItem
- RepairInstruction
- LoopStateSnapshot
- HostResumePolicy
- FeedbackSeverity
- FeedbackStatus

4. HostStepRequest

HostStepRequest must include:

- requestId
- runId
- loopId
- stepIndex
- intent
- taskText
- allowsMutation
- evidenceSummary
- openObligationIds
- hostClaim
- createdAt

HostStepRequest must not include raw command output, raw file bodies, raw dataset rows, raw paper bodies, or final answer bodies.

5. GateFeedbackPacket

GateFeedbackPacket must include:

- packetId
- requestId
- runId
- loopId
- status
- items
- loopState
- resumePolicy
- noRuntimeProofBehavior

Status values:

- continue_allowed
- repair_required
- human_review_required
- blocked

noRuntimeProofBehavior must be true.

6. GateFeedbackItem

Each feedback item must include:

- id
- obligationId
- severity
- status
- reasonCode
- message
- missingEvidenceIds
- suggestedRepairInstructionIds
- blockingUntilResolved
- source

Severity values:

- blocking
- warning
- human_review
- info

Item status values:

- open
- satisfied
- blocked
- deferred

7. RepairInstruction

Each repair instruction must include:

- id
- obligationId
- instruction
- expectedEvidenceIds
- allowedActions
- forbiddenActions
- resumeHint
- requiresHumanApproval

Repair instructions must be compact and deterministic.

8. LoopStateSnapshot

LoopStateSnapshot must include:

- loopId
- iteration
- satisfiedObligationIds
- openObligationIds
- blockedObligationIds
- deferredObligationIds
- lastFeedbackPacketId
- canFinalize

canFinalize must be false when any blocking feedback item is open.

9. HostResumePolicy

HostResumePolicy must include:

- resumeAllowed
- nextExpectedAction
- requiredEvidenceBeforeRetry
- maxRetryHint
- humanApprovalRequired

10. Required Tests

Add tests proving:

- a valid HostStepRequest validates
- HostStepRequest rejects raw content sentinel strings
- HostStepRequest rejects unknown fields
- GateFeedbackPacket validates
- GateFeedbackPacket requires noRuntimeProofBehavior true
- GateFeedbackPacket rejects unknown fields
- blocking open feedback makes loopState.canFinalize false
- continue_allowed requires no blocking open items
- repair_required requires at least one open item
- human_review_required requires at least one human_review item
- blocked requires at least one blocked item
- repair instruction ids referenced by items exist
- missing evidence ids are compact identifiers, not raw content
- feedback loop contract exports from central contracts index
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable

11. Metadata-only Fixture

Add a small fixture for one in-progress project development task.

Suggested path:

- test/fixtures/host-feedback/project-development-missing-test-evidence.json

The fixture should show:

- host made a partial completion claim
- typecheck or test evidence is missing
- feedback packet returns repair_required
- repair instruction asks for deterministic test evidence
- canFinalize is false

This fixture must not affect current benchmark totals.

12. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

13. Commit

Commit only after all required contract work is implemented and all verification commands pass.

Use a concise v0.44 host feedback loop contract commit message.
