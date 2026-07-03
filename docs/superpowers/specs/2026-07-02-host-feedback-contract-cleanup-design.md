# Spec: v0.44.1 Host Feedback Contract Invariant Cleanup

## Goal
Harden the Host Feedback Loop contract invariants to ensure consistency, strictness in finalization conditions, and correct loop state matching.

## Requirements

1. **Contract Version**: Set `HOST_FEEDBACK_CONTRACT_VERSION` to `0.44.1`. Update fixtures and tests to align with this version.
2. **Finalization Invariant**: Reject `canFinalize = true` if any blocking item has a status of `open`, `blocked`, or `deferred`. Blocking items only allow finalization when `satisfied`.
3. **Status Invariants**:
   - `continue_allowed` requires no open and no blocked items.
   - `continue_allowed` requires `canFinalize` to be true unless only non-blocking deferred items remain.
   - `repair_required` requires at least one open item.
   - `repair_required` requires at least one open item with suggested repair instruction IDs.
   - `human_review_required` requires at least one open human_review item.
   - `human_review_required` requires `resumePolicy.humanApprovalRequired` to be true.
   - `blocked` requires at least one blocked item.
   - `blocked` requires `resumePolicy.resumeAllowed` to be false.
   - `blocked` requires `canFinalize` to be false.
4. **Repair Instruction Invariants**:
   - Every open item with severity `blocking` or `warning` must include at least one suggested repair instruction ID.
   - All referenced repair instruction IDs must exist and have matching `obligationId`s.
   - Every repair instruction `expectedEvidenceIds`, `allowedActions`, and `forbiddenActions` entry must be a compact ID.
5. **Loop State Consistency**:
   - Ensure `open`, `blocked`, `deferred`, and `satisfied` items' obligation IDs are present in the corresponding loopState lists.
   - If `blockedObligationIds` is non-empty, `canFinalize` must be false.
6. **Time Format**:
   - `HostStepRequest.createdAt` must be verified as a valid ISO timestamp with a timezone marker (Z or offset).
7. **Fixture Update**:
   - Update `project-development-missing-test-evidence.json` to version `0.44.1` with `repair_required` and `canFinalize: false`.
8. **Test Coverage**:
   - Add/update tests verifying all the new validation constraints, keeping raw sentinel, unknown fields, central export, and benchmark totals stable tests intact.
9. **Constraint Integrity**:
   - Do not alter `RunInputs`, other norm packs, or proof logic outside the host feedback contract boundary.

## Verification
- Local: `npm run typecheck`, `npm test`, `npm run benchmark:cross-domain`, `npm run benchmark:run`, `git diff --check`.
- CI: Trigger and verify the GitHub Actions pipeline.
