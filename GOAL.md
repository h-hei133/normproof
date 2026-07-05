# v0.57.1 Goal: Host Adapter Invocation Contract Cleanup

NormProof v0.57.1 should clean up the v0.57 host adapter invocation contract test coverage and repository goal state.

This is a tiny cleanup patch.

This is not active integration.

This is not active loop execution.

1. Purpose

v0.57 added the host adapter invocation contract and it was accepted.

Two small cleanup notes remain:

- GOAL.md was reported as staged but not included in the v0.57 commit
- host adapter invocation proof-surface exclusion should also include sessionId, runId, and loopId metadata

v0.57.1 should fix these without adding new contract behavior.

Do not add runtime integration.

Keep the invocation version at 0.57.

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

Do not execute commands inside invocation contract code.

Do not scan files inside invocation contract code.

Do not read or write project files inside invocation contract code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let invocation metadata become proof evidence.

Do not write invocation metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

Update GOAL.md to this v0.57.1 goal and include it in the commit so the active goal state is clean.

Update the existing v0.57 invocation contract proof-surface exclusion test.

Suggested test file:

- test/contracts/project-development-feedback-host-adapter-invocation-contracts.test.ts

Add these ids to the forbidden metadata set:

- input.invocation.sessionId
- input.invocation.runId
- input.invocation.loopId
- input.observationBatch.sessionId
- input.observationBatch.runId
- input.observationBatch.loopId

If duplicate ids collapse through Set, that is fine.

4. Version Handling

Keep PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION as 0.57.

Do not bump to 0.57.1.

This is a commit-level cleanup, not a new capability version.

5. No Behavior Change

Do not change host adapter invocation contract implementation unless tests reveal a real issue.

Do not add new status values.

Do not change result shape.

Do not change capability flags.

Do not change observation kinds.

Do not change mapping targets.

6. Required Tests

Add or update focused tests proving:

- invocation version remains 0.57
- ready path still returns invocation_ready
- proof-surface exclusion includes sessionId
- proof-surface exclusion includes runId
- proof-surface exclusion includes loopId
- existing invocation metadata proof-surface exclusion remains covered
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- direction docs still identify v0.57 as Host Adapter Invocation Contract

7. Proof Surface

No new proof surface fixture is required.

Keep existing proof-surface exclusion tests passing.

Do not weaken forbidden id coverage.

Do not read test/benchmark/generated.

8. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

9. Commit

Commit only after all required cleanup work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.57.1 host adapter invocation contract cleanup commit message.
