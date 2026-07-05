# v0.60.1 Goal: Controlled Active Integration Scaffold Test Cleanup

NormProof v0.60.1 should add focused test cleanup for the v0.60 minimal controlled active integration scaffold.

This is a tiny cleanup patch.

This is not production runtime.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.60 added the minimal controlled active integration scaffold and it was accepted.

Two small test coverage notes remain:

- observationBatch.rawContentAllowed true should have an explicit blocked test
- scaffoldMapping.batchId mismatch should have an explicit blocked test

v0.60.1 should fix these without adding new scaffold behavior.

Do not add production runtime integration.

Keep the scaffold version at 0.60.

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

Do not execute commands inside scaffold code.

Do not scan files inside scaffold code.

Do not read or write project files inside scaffold code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let scaffold metadata become proof evidence.

Do not write scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, interface layer, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

Update GOAL.md to this v0.60.1 goal and include it in the commit.

Update the existing v0.60 scaffold tests.

Suggested test file:

- test/contracts/project-development-feedback-controlled-active-integration-scaffold.test.ts

Add explicit blocked tests for:

- observationBatch.rawContentAllowed true
- scaffoldMapping.batchId mismatch

Each case should produce:

- status blocked
- openScaffoldIssueIds contains the expected gate id
- blockingReasons contains the expected gate id

Expected gate ids:

- observationBatch.rawContentAllowed true should open observation_batch_compact
- scaffoldMapping.batchId mismatch should open scaffold_mapping_compact

4. Version Handling

Keep PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION as 0.60.

Do not bump to 0.60.1.

This is a commit-level cleanup, not a new capability version.

5. No Behavior Change

Do not change controlled active integration scaffold implementation unless tests reveal a real issue.

Do not add new status values.

Do not change result shape.

Do not change scaffold gate ids.

Do not change blocking behavior.

Do not change observation kind handling.

Do not change mapping target handling.

Do not change benchmark totals.

6. Required Tests

Add or update focused tests proving:

- scaffold version remains 0.60
- ready path still returns scaffold_ready
- observationBatch.rawContentAllowed true produces blocked
- scaffoldMapping.batchId mismatch produces blocked
- existing readiness blocked tests remain covered
- existing invocation blocked tests remain covered
- existing replay blocked tests remain covered
- existing observation identity mismatch tests remain covered
- existing duplicate observation id test remains covered
- existing observation item rawContentAllowed test remains covered
- existing mapping unknown observation id test remains covered
- existing mapping rawContentAllowed test remains covered
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- direction docs still identify v0.60 as Minimal Controlled Active Integration Scaffold
- scaffold does not mutate input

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

Commit only after all required test cleanup work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.60.1 controlled active integration scaffold test cleanup commit message.
