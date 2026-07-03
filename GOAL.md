# v0.48.1 Goal: Host Feedback Exchange Harness Cleanup

NormProof v0.48.1 should tighten the v0.48 host feedback exchange harness.

This milestone is a small cleanup patch.

This is not active loop execution.

1. Purpose

Make the two-step project development feedback exchange safer before any multi-step loop harness work.

This version fixes two remaining edge cases:

- continueIteration must be greater than repairIteration
- continue_allowed with canFinalize true is only valid when no open obligations remain in the repaired request

The harness remains pure and test-only in effect.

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

3. Required Cleanup

3.1 Harness version

Set PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION to 0.48.1.

Update tests and central export expectations.

Do not change PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION.

Expected builder version remains 0.47.

Do not change PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION.

Expected profile version remains 0.45.

Do not change HOST_FEEDBACK_CONTRACT_VERSION.

Expected host feedback contract version remains 0.44.1.

Do not change the v0.46 fixture version.

3.2 Iteration invariant

The harness must reject continueIteration when it is less than or equal to repairIteration.

The continue packet loopState.iteration must still come from continueIteration.

Add focused negative tests for:

- continueIteration equal to repairIteration
- continueIteration less than repairIteration

3.3 Remaining open obligation invariant

The v0.48 exchange harness is a finalization-ready two-step exchange.

After repairedRequest is validated:

- selected repaired obligations must not remain open
- no other open obligations may remain in repairedRequest.openObligationIds
- continue_allowed canFinalize true is allowed only when repairedRequest.openObligationIds is empty

If repairedRequest.openObligationIds is not empty, reject with a clear error.

Do not add partial continue output in this patch.

Do not add multi-step loop behavior in this patch.

3.4 Existing behavior must remain stable

The first packet must still be produced by buildProjectDevelopmentFeedbackPacket.

The first packet must still equal the v0.46 fixture gateFeedbackPacket.

The second packet must still be continue_allowed for the existing repaired request.

The second packet must still validate with validateGateFeedbackPacket.

4. Required Tests

Add or update tests proving:

- project development feedback profile validates
- v0.46 fixture still validates
- harness version is 0.48.1
- builder version remains 0.47
- profile version remains 0.45
- host feedback contract version remains 0.44.1
- harness exports from central contracts index
- first exchange packet equals the v0.47 builder output for the v0.46 fixture
- first exchange packet status is repair_required
- first exchange packet canFinalize is false
- second exchange packet status is continue_allowed
- second exchange packet canFinalize is true
- second exchange packet validates with validateGateFeedbackPacket
- requiredEvidenceIds equals the repair packet requiredEvidenceBeforeRetry
- repairedRequest must keep the same runId and loopId
- repairedRequest stepIndex must increase
- continueIteration must be greater than repairIteration
- repairedRequest must mark every required evidence id present
- repairedRequest must remove selected repaired obligations from openObligationIds
- repairedRequest must have no remaining open obligations for this two-step exchange
- harness rejects remaining open obligations that were not selected source templates
- harness and fixture ids do not enter ledger evidenceRegistry or evidenceBindings
- harness and fixture ids do not enter context bundle evidenceCards or requiredEvidence fields
- no contract test imports or runs benchmark runners as hidden setup
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable

5. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

6. Commit

Commit only after all required cleanup is implemented and all verification commands pass.

Use a concise v0.48.1 host feedback exchange harness cleanup commit message.
