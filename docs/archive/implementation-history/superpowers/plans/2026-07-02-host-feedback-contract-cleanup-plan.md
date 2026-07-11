# Host Feedback Contract Invariant Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the host feedback loop contract invariants to ensure version alignment, strict finalization rules, loop state matching, and precise repair instructions.

**Architecture:** We will modify `src/contracts/proof/host-feedback-contracts.ts` to implement strict validation checks in `assertFeedbackPacketConsistency` and time validation helpers. We will update the benchmark test fixtures and unit tests accordingly.

**Tech Stack:** TypeScript, Vitest

---

## File Structure Mapping

- `src/contracts/proof/host-feedback-contracts.ts`: Primary contract definitions and validators.
- `test/contracts/host-feedback-contracts.test.ts`: Verification tests for the contract invariants.
- `test/fixtures/host-feedback/project-development-missing-test-evidence.json`: Main integration test fixture.

---

### Task 1: Update Contract Version and Validate `createdAt` Timezone

**Files:**
- Modify: `src/contracts/proof/host-feedback-contracts.ts`
- Modify: `test/contracts/host-feedback-contracts.test.ts`

- [ ] **Step 1: Write failing tests for version 0.44.1 and timezone validation**

In `test/contracts/host-feedback-contracts.test.ts`, update `HOST_FEEDBACK_CONTRACT_VERSION` expectation and add a test case to reject invalid timezone markers:

```typescript
  it("rejects HostStepRequest without timezone marker in createdAt", () => {
    const bad = validHostStepRequest();
    bad.createdAt = "2026-07-03T00:00:00"; // missing timezone marker
    expect(() => validateHostStepRequest(bad)).toThrow("ISO timestamp string with a timezone marker");
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/contracts/host-feedback-contracts.test.ts`
Expected: FAIL on version mismatch and missing timezone validation.

- [ ] **Step 3: Update version and implement timezone check**

In `src/contracts/proof/host-feedback-contracts.ts`:
- Change `HOST_FEEDBACK_CONTRACT_VERSION` to `"0.44.1"`.
- Define the regex `const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;`.
- Implement `requireIsoTimestampWithTz` and call it for `createdAt` in `validateHostStepRequest`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/contracts/host-feedback-contracts.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/contracts/proof/host-feedback-contracts.ts test/contracts/host-feedback-contracts.test.ts
git commit -m "feat(host-feedback): update contract version to 0.44.1 and validate createdAt timezone"
```

---

### Task 2: Implement Loop State Consistency & Finalization Invariants

**Files:**
- Modify: `src/contracts/proof/host-feedback-contracts.ts`
- Modify: `test/contracts/host-feedback-contracts.test.ts`

- [ ] **Step 1: Write failing tests for loop state consistency**

In `test/contracts/host-feedback-contracts.test.ts`, add test cases:

```typescript
  it("rejects canFinalize true when any blocking item is not satisfied", () => {
    const bad = validGateFeedbackPacket();
    bad.loopState.canFinalize = true;
    bad.items[0].status = "blocked"; // blocked blocking item must prevent finalization
    expect(() => validateGateFeedbackPacket(bad)).toThrow("canFinalize must be false");
  });

  it("requires loopState list consistency with item statuses", () => {
    const bad = validGateFeedbackPacket();
    bad.loopState.openObligationIds = []; // open item test_evidence_present is not in list
    expect(() => validateGateFeedbackPacket(bad)).toThrow("openObligationIds");
  });

  it("rejects canFinalize true when blockedObligationIds is non-empty", () => {
    const bad = validGateFeedbackPacket();
    bad.items[0].status = "blocked";
    bad.loopState.blockedObligationIds = ["test_evidence_present"];
    bad.loopState.openObligationIds = [];
    bad.loopState.canFinalize = true; // blocked obligation exists but canFinalize is true
    expect(() => validateGateFeedbackPacket(bad)).toThrow("blockedObligationIds");
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/contracts/host-feedback-contracts.test.ts`
Expected: FAIL on the new assertions.

- [ ] **Step 3: Implement finalization and loop state matching checks**

In `src/contracts/proof/host-feedback-contracts.ts`'s `assertFeedbackPacketConsistency`:
- Reject `canFinalize === true` when `packet.items` has any item where `item.severity === "blocking"` and `item.status !== "satisfied"`.
- Verify every item's status maps correctly to `loopState.openObligationIds`, `loopState.blockedObligationIds`, `loopState.deferredObligationIds`, or `loopState.satisfiedObligationIds`.
- Reject `canFinalize === true` if `loopState.blockedObligationIds.length > 0`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/contracts/host-feedback-contracts.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/contracts/proof/host-feedback-contracts.ts test/contracts/host-feedback-contracts.test.ts
git commit -m "feat(host-feedback): enforce loop state consistency and strict finalization constraints"
```

---

### Task 3: Implement Strict Status Invariants

**Files:**
- Modify: `src/contracts/proof/host-feedback-contracts.ts`
- Modify: `test/contracts/host-feedback-contracts.test.ts`

- [ ] **Step 1: Write failing tests for status rules**

In `test/contracts/host-feedback-contracts.test.ts`, add test cases:

```typescript
  it("requires continue_allowed to have canFinalize true when no non-blocking deferred items remain", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "continue_allowed";
    bad.items[0].status = "satisfied";
    bad.loopState.openObligationIds = [];
    bad.loopState.satisfiedObligationIds = ["test_evidence_present"];
    bad.loopState.canFinalize = false; // no deferred items, so canFinalize must be true
    expect(() => validateGateFeedbackPacket(bad)).toThrow("continue_allowed requires canFinalize true");
  });

  it("requires repair_required to have at least one open item with a repair instruction", () => {
    const bad = validGateFeedbackPacket();
    bad.items[0].suggestedRepairInstructionIds = []; // open item has no repair instructions
    expect(() => validateGateFeedbackPacket(bad)).toThrow("repair_required requires at least one open item with a repair instruction");
  });

  it("requires human_review_required to have humanApprovalRequired true", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "human_review_required";
    bad.items[0].severity = "human_review";
    bad.items[0].status = "open";
    bad.resumePolicy.humanApprovalRequired = false; // must be true
    expect(() => validateGateFeedbackPacket(bad)).toThrow("human_review_required requires");
  });

  it("requires blocked to have resumeAllowed false", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "blocked";
    bad.items[0].status = "blocked";
    bad.resumePolicy.resumeAllowed = true; // must be false
    expect(() => validateGateFeedbackPacket(bad)).toThrow("blocked requires");
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/contracts/host-feedback-contracts.test.ts`
Expected: FAIL on the new status checks.

- [ ] **Step 3: Implement strict status checks**

In `src/contracts/proof/host-feedback-contracts.ts`'s `assertFeedbackPacketConsistency`:
- `continue_allowed`: verify no `open` or `blocked` items. Check that if `!canFinalize`, only non-blocking deferred items remain (unsatisfied items must be non-empty and consist solely of `deferred` items where `severity !== "blocking"`).
- `repair_required`: verify at least one `open` item, and at least one `open` item has a repair instruction ID.
- `human_review_required`: verify at least one `open` human_review item and `resumePolicy.humanApprovalRequired === true`.
- `blocked`: verify at least one `blocked` item, `resumePolicy.resumeAllowed === false`, and `loopState.canFinalize === false`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/contracts/host-feedback-contracts.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/contracts/proof/host-feedback-contracts.ts test/contracts/host-feedback-contracts.test.ts
git commit -m "feat(host-feedback): enforce strict status and resume policy invariants"
```

---

### Task 4: Enforce Suggested Repair Instructions on Open Blocking/Warning Items

**Files:**
- Modify: `src/contracts/proof/host-feedback-contracts.ts`
- Modify: `test/contracts/host-feedback-contracts.test.ts`

- [ ] **Step 1: Write failing tests for repair instructions requirement**

In `test/contracts/host-feedback-contracts.test.ts`, add test case:

```typescript
  it("requires open blocking or warning items to have suggested repair instructions", () => {
    const bad = validGateFeedbackPacket();
    bad.items[0].suggestedRepairInstructionIds = []; // open blocking item must have instructions
    expect(() => validateGateFeedbackPacket(bad)).toThrow("open blocking/warning item");
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/contracts/host-feedback-contracts.test.ts`
Expected: FAIL on missing suggested instruction IDs.

- [ ] **Step 3: Implement repair instruction presence check**

In `src/contracts/proof/host-feedback-contracts.ts`'s `assertFeedbackPacketConsistency`:
- Add a check that for every item in `packet.items`, if `item.status === "open"` and (`item.severity === "blocking"` or `item.severity === "warning"`), `item.suggestedRepairInstructionIds.length > 0`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/contracts/host-feedback-contracts.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/contracts/proof/host-feedback-contracts.ts test/contracts/host-feedback-contracts.test.ts
git commit -m "feat(host-feedback): require suggested repair instructions on open blocking/warning items"
```

---

### Task 5: Update the Integration Fixture and Verify Benchmarks

**Files:**
- Modify: `test/fixtures/host-feedback/project-development-missing-test-evidence.json`
- Modify: `test/contracts/host-feedback-contracts.test.ts`

- [ ] **Step 1: Update the fixture to version 0.44.1**

Update `"version": "0.44.1"` in both `hostStepRequest` and `gateFeedbackPacket` of `test/fixtures/host-feedback/project-development-missing-test-evidence.json`. Make sure all fields (e.g. `createdAt`, `loopState`, etc.) satisfy the new strict invariants.

- [ ] **Step 2: Update validHostStepRequest and validGateFeedbackPacket in unit tests**

In `test/contracts/host-feedback-contracts.test.ts`:
- Change version of both objects to `"0.44.1"`.
- Verify timezone of `createdAt` is `Z` or offset.

- [ ] **Step 3: Run full verification suite**

Run the following commands:
- `npm run typecheck`
- `npm test`
- `npm run benchmark:cross-domain`
- `npm run benchmark:run`
- `git diff --check`
- `git diff --cached --check`

Expected: All commands pass cleanly with no failures.

- [ ] **Step 4: Commit**

```bash
git add test/fixtures/host-feedback/project-development-missing-test-evidence.json test/contracts/host-feedback-contracts.test.ts
git commit -m "test(host-feedback): align fixtures, tests, and metadata with v0.44.1 contract"
```
