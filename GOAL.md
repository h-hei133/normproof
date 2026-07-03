# v0.44.2 Goal: Host Feedback Test Cleanup

NormProof v0.44.2 should clean up the v0.44.1 host feedback contract tests and remove unrelated test side effects.

This milestone is a test and cleanup patch.

This is not active loop execution.

1. Purpose

Tighten test coverage for host feedback invariants and keep contract tests free of unrelated benchmark generation side effects.

This version should make the v0.44.1 host feedback cleanup easier to trust before project development feedback profiles are added.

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

Do not add project-development profile behavior.

Do not let feedback loop metadata become proof evidence.

Do not write feedback loop metadata into ledger evidenceRegistry or evidenceBindings.

Do not let feedback packets close obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

3.1 Keep contract behavior stable.

Do not change HOST_FEEDBACK_CONTRACT_VERSION unless contract behavior or shape changes.

Expected value remains 0.44.1.

Do not change the host feedback fixture version unless the contract version changes.

3.2 Add explicit canFinalize tests.

Add focused tests proving canFinalize true is rejected for each blocking item status:

- open
- blocked
- deferred

Keep the existing implementation if it already rejects all three.

3.3 Add explicit continue_allowed tests.

Add focused tests proving continue_allowed rejects:

- any open item
- any blocked item

Keep the existing implementation if it already rejects both.

3.4 Remove unrelated benchmark generation side effect.

Remove the cross-domain benchmark runner import and auto-run behavior from norm source contract tests.

Contract tests must not generate benchmark artifacts as a hidden fallback.

If generated artifacts are missing, the test should fail with a clear message or use existing tracked artifacts only.

Do not alter benchmark truth or expected totals.

3.5 Keep host feedback fixture stable.

Keep test/fixtures/host-feedback/project-development-missing-test-evidence.json metadata-only.

Keep the same story:

- host partial claim
- missing deterministic test evidence
- repair_required feedback
- repair instruction asks for compact verification evidence
- canFinalize false

4. Required Tests

Add or update tests proving:

- HOST_FEEDBACK_CONTRACT_VERSION remains 0.44.1 unless contract behavior changes
- valid HostStepRequest validates
- HostStepRequest rejects invalid createdAt
- HostStepRequest rejects raw content sentinel strings
- HostStepRequest rejects unknown fields
- GateFeedbackPacket validates
- GateFeedbackPacket requires noRuntimeProofBehavior true
- GateFeedbackPacket rejects unknown fields
- canFinalize true is rejected when a blocking item is open
- canFinalize true is rejected when a blocking item is blocked
- canFinalize true is rejected when a blocking item is deferred
- continue_allowed rejects an open item
- continue_allowed rejects a blocked item
- repair_required requires an open item
- repair_required requires an open item with a repair instruction
- human_review_required requires an open human_review item
- human_review_required requires humanApprovalRequired true
- blocked requires a blocked item
- blocked requires resumeAllowed false
- blocked requires canFinalize false
- repair instruction ids referenced by items exist
- repair instruction obligationId must match the item obligationId
- loop state obligation lists match item statuses
- missing evidence ids are compact identifiers
- host feedback fixture validates
- feedback loop contract exports from central contracts index
- norm source contract tests do not import or run benchmark runners as fallback setup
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

Use a concise v0.44.2 host feedback test cleanup commit message.
