# v0.48 Goal: Host Feedback Exchange Harness

NormProof v0.48 should add a pure host feedback exchange harness for project development feedback.

This milestone creates a test-level two-step exchange:

- first host step has missing verification evidence
- NormProof returns repair_required feedback
- second host step has the requested compact evidence present
- NormProof returns continue_allowed feedback

This is not active loop execution.

1. Purpose

Move from one-shot packet construction toward a small deterministic exchange model.

The goal is to show how a host can receive structured repair feedback, provide the requested evidence, and receive a follow-up packet that allows progress.

This version must stay pure and test-only in effect. It must not connect to runtime execution.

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

Do not let harness-produced packet ids, item ids, repair ids, profile ids, template ids, or exchange ids close current obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Harness

Add a pure harness.

Suggested path:

- src/contracts/proof/project-development-feedback/exchange-harness.ts

Add central export if consistent with existing proof contract exports.

The harness should expose:

- PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION
- ProjectDevelopmentFeedbackExchangeInput
- ProjectDevelopmentFeedbackExchangeResult
- runProjectDevelopmentFeedbackExchange

Use harness version 0.48.

Input shape:

- harnessVersion
- profile
- initialRequest
- repairedRequest
- sourceTemplateIds
- repairPacketId
- continuePacketId
- repairIteration
- continueIteration
- maxRetryHint

Result shape:

- harnessVersion
- repairPacket
- continuePacket
- requiredEvidenceIds

The harness must call or rely on existing validators:

- validateHostStepRequest
- validateProjectDevelopmentFeedbackProfile
- validateGateFeedbackPacket
- buildProjectDevelopmentFeedbackPacket

4. Required Exchange Rules

The harness must reject:

- harnessVersion other than 0.48
- invalid profile
- invalid initialRequest
- invalid repairedRequest
- empty sourceTemplateIds
- duplicate sourceTemplateIds
- unknown sourceTemplateIds
- initialRequest source templates that cannot produce repair_required through the v0.47 builder
- repairedRequest runId different from initialRequest runId
- repairedRequest loopId different from initialRequest loopId
- repairedRequest stepIndex not greater than initialRequest stepIndex
- repairedRequest missing any required evidence from the repair packet
- repairedRequest leaving selected repaired obligations open
- invalid repair packet output
- invalid continue packet output

5. Repair Packet Rules

The first packet must be produced by buildProjectDevelopmentFeedbackPacket.

It must use:

- repairPacketId
- initialRequest
- profile
- sourceTemplateIds
- repairIteration
- maxRetryHint

The repair packet must have:

- status repair_required
- noRuntimeProofBehavior true
- loopState.canFinalize false
- one open feedback item per selected source template
- one repair instruction per selected source template
- resumePolicy.requiredEvidenceBeforeRetry containing all missing evidence ids

6. Continue Packet Rules

The second packet must be constructed by the harness after repairedRequest is validated.

The continue packet must have:

- packetId from continuePacketId
- requestId from repairedRequest
- runId from repairedRequest
- loopId from repairedRequest
- status continue_allowed
- noRuntimeProofBehavior true
- items empty
- repairInstructions empty
- loopState.satisfiedObligationIds from selected template obligation ids
- loopState.openObligationIds empty
- loopState.blockedObligationIds empty
- loopState.deferredObligationIds empty
- loopState.lastFeedbackPacketId from continuePacketId
- loopState.canFinalize true
- resumePolicy.resumeAllowed true
- resumePolicy.nextExpectedAction finalize_or_continue
- resumePolicy.requiredEvidenceBeforeRetry empty
- resumePolicy.maxRetryHint from input
- resumePolicy.humanApprovalRequired false

The continue packet must validate with validateGateFeedbackPacket.

7. Required Fixture Alignment

Use the existing v0.46 fixture as the first step.

The harness test should read:

- norm-packs/project-development-v0/feedback-profile.json
- test/fixtures/project-development-feedback/missing-verification-evidence-packet.json

Then create a repairedRequest in the test by copying the fixture hostStepRequest and changing only compact metadata:

- requestId changes to project-development-request-2
- stepIndex increases
- evidence required by the repair packet is present
- selected repaired obligations are removed from openObligationIds
- hostClaim remains compact
- createdAt remains an ISO timestamp with timezone marker

Do not write this repairedRequest as a new fixture unless tests become clearer with a small fixture.

8. Required Tests

Add tests proving:

- project development feedback profile validates
- v0.46 fixture still validates
- harness version is 0.48
- harness exports from central contracts index
- first exchange packet equals the v0.47 builder output for the v0.46 fixture
- first exchange packet status is repair_required
- first exchange packet canFinalize is false
- second exchange packet status is continue_allowed
- second exchange packet canFinalize is true
- second exchange packet has no feedback items
- second exchange packet has no repair instructions
- second exchange packet validates with validateGateFeedbackPacket
- requiredEvidenceIds equals the repair packet requiredEvidenceBeforeRetry
- repairedRequest must keep the same runId and loopId
- repairedRequest stepIndex must increase
- repairedRequest must mark every required evidence id present
- repairedRequest must remove selected repaired obligations from openObligationIds
- harness and fixture ids do not enter ledger evidenceRegistry or evidenceBindings
- harness and fixture ids do not enter context bundle evidenceCards or requiredEvidence fields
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

Commit only after all required harness work is implemented and all verification commands pass.

Use a concise v0.48 host feedback exchange harness commit message.
