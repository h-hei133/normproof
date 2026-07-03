# v0.44.1 Goal: Host Feedback Contract Invariant Cleanup

NormProof v0.44.1 should tighten the host feedback loop contract added in v0.44.

This milestone fixes contract edge cases only.

This is not active loop execution.

1. Purpose

Make the host feedback contract safer before it is used by project development profiles.

This version should clarify when a host may finalize, when repair instructions are required, when human approval is required, and how loop state must match feedback items.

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

3. Required Repairs

3.1 Contract version

Set HOST_FEEDBACK_CONTRACT_VERSION to 0.44.1.

Update fixtures and tests to use 0.44.1.

3.2 Finalization invariant

GateFeedbackPacket must reject canFinalize true when any blocking item is not satisfied.

This includes blocking items with status:

- open
- blocked
- deferred

A blocking item may allow finalization only when its status is satisfied.

3.3 Status invariants

Tighten status rules:

- continue_allowed requires no open item and no blocked item
- continue_allowed requires canFinalize true unless only non-blocking deferred items remain
- repair_required requires at least one open item
- repair_required requires at least one open item with a repair instruction
- human_review_required requires at least one open human_review item
- human_review_required requires resumePolicy.humanApprovalRequired true
- blocked requires at least one blocked item
- blocked requires resumePolicy.resumeAllowed false
- blocked requires canFinalize false

3.4 Repair instruction invariants

Every open item with severity blocking or warning must include at least one suggestedRepairInstructionId.

Every suggested repair instruction id must exist.

Every suggested repair instruction must point to the same obligationId as the feedback item.

Every repair instruction expectedEvidenceIds entry must be compact.

Every repair instruction allowedActions and forbiddenActions entry must be compact.

3.5 Loop state consistency

LoopStateSnapshot must match feedback items:

- open item obligationIds must appear in openObligationIds
- blocked item obligationIds must appear in blockedObligationIds
- deferred item obligationIds must appear in deferredObligationIds
- satisfied item obligationIds must appear in satisfiedObligationIds

If an obligation appears in blockedObligationIds, canFinalize must be false.

3.6 Time format

HostStepRequest.createdAt must be an ISO timestamp string with a timezone marker.

Reject invalid createdAt strings.

3.7 Fixture update

Update test/fixtures/host-feedback/project-development-missing-test-evidence.json to version 0.44.1.

Keep it metadata-only.

Keep the same story:

- host partial claim
- missing deterministic test evidence
- repair_required feedback
- repair instruction asks for compact verification evidence
- canFinalize false

4. Required Tests

Add or update tests proving:

- contract version is 0.44.1
- valid HostStepRequest validates
- HostStepRequest rejects invalid createdAt
- HostStepRequest rejects raw content sentinel strings
- HostStepRequest rejects unknown fields
- GateFeedbackPacket validates
- GateFeedbackPacket requires noRuntimeProofBehavior true
- GateFeedbackPacket rejects unknown fields
- canFinalize true is rejected when any blocking item is open
- canFinalize true is rejected when any blocking item is blocked
- canFinalize true is rejected when any blocking item is deferred
- continue_allowed rejects open items
- continue_allowed rejects blocked items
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
- fixture validates
- feedback loop contract exports from central contracts index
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

Commit only after all required repairs are implemented and all verification commands pass.

Use a concise v0.44.1 host feedback contract invariant cleanup commit message.
