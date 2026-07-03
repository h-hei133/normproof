# v0.49 Goal: Host Feedback Loop Harness

NormProof v0.49 should add a pure host feedback loop harness for project development feedback.

This milestone extends the v0.48.1 two-step exchange into a test-level multi-step loop.

This is not active loop execution.

1. Purpose

Show a deterministic multi-step host feedback loop:

- step 1 has typecheck, test, and benchmark evidence missing
- NormProof returns repair_required feedback
- step 2 fixes only typecheck evidence
- NormProof returns repair_required feedback again for the remaining test and benchmark evidence
- step 3 fixes all requested verification evidence
- NormProof returns continue_allowed feedback

The goal is to model repeated host repair attempts without connecting to runtime execution.

The harness must stay pure and test-only in effect.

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

Do not add file scanning in the harness.

Do not execute commands in the harness.

Do not read or write files in the harness.

Do not let harness metadata become proof evidence.

Do not write harness metadata into ledger evidenceRegistry or evidenceBindings.

Do not let harness-produced packet ids, item ids, repair ids, profile ids, template ids, or loop ids close current obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Harness

Add a pure loop harness.

Suggested path:

- src/contracts/proof/project-development-feedback/loop-harness.ts

Add central export if consistent with existing proof contract exports.

The harness should expose:

- PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION
- ProjectDevelopmentFeedbackLoopInput
- ProjectDevelopmentFeedbackLoopResult
- runProjectDevelopmentFeedbackLoop

Use loop harness version 0.49.

Input shape:

- loopHarnessVersion
- profile
- requests
- packetIdPrefix
- firstIteration
- maxRetryHint

Result shape:

- loopHarnessVersion
- packets
- terminalStatus
- finalCanFinalize

4. Required Loop Rules

The harness must reject:

- loopHarnessVersion other than 0.49
- invalid profile
- fewer than two requests
- invalid request
- requests with different runId
- requests with different loopId
- request stepIndex that does not strictly increase
- request createdAt order that goes backward
- a request after a continue_allowed packet has already been produced
- a request with open obligations but no applicable repair template
- a final request that still produces repair_required
- invalid packet output

5. Template Selection Rules

The loop harness must select repair templates automatically.

For each request, use project development profile feedback templates whose:

- obligationId is in request.openObligationIds
- every missingEvidenceId is present in request.evidenceSummary with present false and status missing

If selected templates are not empty:

- call buildProjectDevelopmentFeedbackPacket
- status must be repair_required
- canFinalize must be false

If selected templates are empty and request.openObligationIds is empty:

- produce continue_allowed packet
- canFinalize must be true
- items must be empty
- repairInstructions must be empty

If selected templates are empty and request.openObligationIds is not empty:

- reject with a clear error

6. Packet Rules

Packet ids must be deterministic:

- packetIdPrefix plus iteration number is acceptable

Repair packets must be produced by buildProjectDevelopmentFeedbackPacket.

Continue packet must be constructed by the loop harness and must validate with validateGateFeedbackPacket.

Continue packet must have:

- status continue_allowed
- noRuntimeProofBehavior true
- items empty
- repairInstructions empty
- loopState.openObligationIds empty
- loopState.blockedObligationIds empty
- loopState.deferredObligationIds empty
- loopState.canFinalize true
- resumePolicy.resumeAllowed true
- resumePolicy.nextExpectedAction finalize_or_continue
- resumePolicy.requiredEvidenceBeforeRetry empty
- resumePolicy.humanApprovalRequired false

7. Required Test Scenario

Use the existing v0.46 fixture as step 1.

The loop test should read:

- norm-packs/project-development-v0/feedback-profile.json
- test/fixtures/project-development-feedback/missing-verification-evidence-packet.json

Create step 2 in the test by copying the fixture hostStepRequest and changing compact metadata:

- requestId changes
- stepIndex increases
- typecheck evidence is present
- test evidence remains missing
- benchmark evidence remains missing
- typecheck_evidence_present is removed from openObligationIds
- test_evidence_present and benchmark_evidence_present remain open

Create step 3 in the test by copying step 2 and changing compact metadata:

- requestId changes again
- stepIndex increases again
- test evidence is present
- benchmark evidence is present
- openObligationIds is empty

Do not write new fixtures unless tests become clearer with a small fixture.

8. Required Tests

Add tests proving:

- project development feedback profile validates
- v0.46 fixture still validates
- loop harness version is 0.49
- exchange harness version remains 0.48.1
- builder version remains 0.47
- profile version remains 0.45
- host feedback contract version remains 0.44.1
- loop harness exports from central contracts index
- step 1 packet is repair_required with three feedback items
- step 1 packet requires typecheck, test, and benchmark evidence
- step 2 packet is repair_required with two feedback items
- step 2 packet no longer requires typecheck evidence
- step 2 packet still requires test and benchmark evidence
- step 3 packet is continue_allowed
- step 3 packet has canFinalize true
- step 3 packet has no feedback items
- step 3 packet has no repair instructions
- finalCanFinalize is true
- terminalStatus is continue_allowed
- requests must share runId
- requests must share loopId
- request stepIndex must strictly increase
- request createdAt order must not go backward
- no request may appear after continue_allowed
- open obligations without applicable repair templates are rejected
- final request that still produces repair_required is rejected
- loop harness and fixture ids do not enter ledger evidenceRegistry or evidenceBindings
- loop harness and fixture ids do not enter context bundle evidenceCards or requiredEvidence fields
- no contract test imports or runs benchmark runners as hidden setup
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable

9. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

10. Commit

Commit only after all required loop harness work is implemented and all verification commands pass.

Use a concise v0.49 host feedback loop harness commit message.
