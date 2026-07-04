# v0.51 Goal: Host Feedback Adapter Boundary Contract

NormProof v0.51 should add the host feedback adapter boundary contract.

This milestone defines how an external host-facing adapter submits compact step state to NormProof and receives feedback packets.

This is not active loop execution.

1. Purpose

The project now has:

- host feedback contracts
- project development feedback profile
- packet fixture
- packet builder
- exchange harness
- loop harness
- direction docs
- CI cleanup

The next missing piece is the adapter boundary.

This version should define the metadata-only envelope around:

- a feedback session
- a host step submission
- a feedback step result
- a retry or continuation submission
- compact evidence pointers

The goal is to make the external interaction shape explicit without connecting it to runtime execution.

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

Do not execute commands inside adapter boundary code.

Do not scan files inside adapter boundary code.

Do not read or write project files inside adapter boundary code.

Do not let adapter boundary metadata become proof evidence.

Do not write adapter boundary metadata into ledger evidenceRegistry or evidenceBindings.

Do not let session ids, submission ids, result ids, evidence pointer ids, feedback packet ids, item ids, repair ids, profile ids, template ids, builder versions, harness versions, or adapter boundary versions close current obligations.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Contract

Add a metadata-only adapter boundary contract.

Suggested path:

- src/contracts/proof/project-development-feedback/adapter-boundary-contracts.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION
- HostFeedbackSession
- HostFeedbackStepSubmission
- HostFeedbackStepResult
- HostFeedbackRetrySubmission
- HostFeedbackEvidencePointer
- validateHostFeedbackSession
- validateHostFeedbackStepSubmission
- validateHostFeedbackStepResult
- validateHostFeedbackRetrySubmission
- validateHostFeedbackEvidencePointer
- parseHostFeedbackSessionText
- parseHostFeedbackStepSubmissionText
- parseHostFeedbackStepResultText
- parseHostFeedbackRetrySubmissionText

Use adapter boundary version 0.51.

4. Required Shapes

4.1 HostFeedbackSession

Required fields:

- boundaryVersion
- sessionId
- runId
- loopId
- profileId
- profileVersion
- hostFeedbackContractVersion
- status
- createdAt
- noRuntimeProofBehavior

Allowed status values:

- open
- terminal
- abandoned

Rules:

- boundaryVersion must be 0.51
- profileId must be project-development-feedback-v0
- profileVersion must be 0.45
- hostFeedbackContractVersion must be 0.44.1
- noRuntimeProofBehavior must be true
- createdAt must be ISO timestamp with timezone marker

4.2 HostFeedbackEvidencePointer

Required fields:

- evidenceId
- kind
- authority
- present
- status
- compactSummary
- rawContentAllowed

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
- compactSummary must be compact
- rawContentAllowed must be false
- present true requires status present
- present false requires status missing or unavailable
- blocking evidence pointers should not rely only on A3 or A4 in tests

4.3 HostFeedbackStepSubmission

Required fields:

- boundaryVersion
- submissionId
- sessionId
- submissionIndex
- request
- evidencePointers
- createdAt
- noRuntimeProofBehavior

Rules:

- boundaryVersion must be 0.51
- request must validate with validateHostStepRequest
- all evidencePointers must validate
- request.runId must match session.runId when validated with session
- request.loopId must match session.loopId when validated with session
- submissionIndex must be a non-negative integer
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

4.4 HostFeedbackStepResult

Required fields:

- boundaryVersion
- resultId
- sessionId
- submissionId
- submissionIndex
- packet
- terminal
- resumeAllowed
- requiredEvidenceBeforeRetry
- createdAt
- noRuntimeProofBehavior

Rules:

- boundaryVersion must be 0.51
- packet must validate with validateGateFeedbackPacket
- requiredEvidenceBeforeRetry must equal packet.resumePolicy.requiredEvidenceBeforeRetry
- resumeAllowed must equal packet.resumePolicy.resumeAllowed
- terminal must be true only when packet.status is continue_allowed or blocked
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

4.5 HostFeedbackRetrySubmission

Required fields:

- boundaryVersion
- retrySubmissionId
- sessionId
- previousResultId
- submission
- satisfiesEvidenceIds
- createdAt
- noRuntimeProofBehavior

Rules:

- boundaryVersion must be 0.51
- submission must validate as HostFeedbackStepSubmission
- satisfiesEvidenceIds must be compact and unique
- satisfiesEvidenceIds should be drawn from the previous result requiredEvidenceBeforeRetry in tests
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Validator Rules

All validators must reject:

- unknown fields
- missing required fields
- invalid versions
- invalid status values
- invalid authority values
- invalid ISO timestamps
- raw content sentinel strings
- rawContentAllowed true
- non-compact ids
- duplicate evidence pointer ids
- duplicate satisfiesEvidenceIds
- mismatched sessionId
- mismatched runId
- mismatched loopId

Use existing host feedback validators instead of duplicating GateFeedbackPacket and HostStepRequest validation logic.

6. Required Fixtures

Add small tracked fixtures if useful.

Suggested path:

- test/fixtures/project-development-feedback/adapter-boundary/valid-session.json
- test/fixtures/project-development-feedback/adapter-boundary/valid-step-submission.json
- test/fixtures/project-development-feedback/adapter-boundary/valid-step-result.json
- test/fixtures/project-development-feedback/adapter-boundary/valid-retry-submission.json

Fixtures must be compact.

Fixtures must not include raw command output, raw file bodies, raw diffs, raw dataset rows, raw paper bodies, or final answer bodies.

Fixtures may reuse the existing v0.46 missing verification evidence request and packet shape where useful.

7. Required Tests

Add focused tests proving:

- valid session validates
- valid evidence pointer validates
- valid step submission validates
- valid step result validates
- valid retry submission validates
- parse text helpers work
- central export exists
- unknown fields rejected
- raw content sentinel rejected
- rawContentAllowed true rejected
- invalid boundaryVersion rejected
- invalid createdAt rejected
- invalid authority rejected
- duplicate evidence pointer ids rejected
- duplicate satisfiesEvidenceIds rejected
- session runId mismatch rejected
- session loopId mismatch rejected
- requiredEvidenceBeforeRetry mismatch rejected
- resumeAllowed mismatch rejected
- terminal status invariant enforced
- adapter boundary metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- direction docs still identify v0.51 as Host Feedback Adapter Boundary Contract

8. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- adapter boundary version
- session id
- submission id
- result id
- retry submission id
- evidence pointer ids
- request id
- run id
- loop id
- packet id
- feedback item ids
- repair instruction ids
- profile id

Verify absence from:

- ledger evidenceRegistry
- ledger evidenceBindings
- context bundle evidenceCards
- context bundle requiredEvidence

9. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

10. Commit

Commit only after all required adapter boundary contract work is implemented and all verification commands pass.

Use a concise v0.51 host feedback adapter boundary contract commit message.
