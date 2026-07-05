# v0.61.1 Goal: Controlled Scaffold Adapter Intake Test Cleanup

NormProof v0.61.1 should add focused test cleanup for the v0.61 controlled scaffold adapter intake.

This is a tiny cleanup patch.

This is not production runtime.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.61 added adapter-owned compact intake and it was accepted.

Two small adapter-intake coverage notes remain:

- observationBatch.rawContentAllowed true should have an explicit v0.61 intake blocked test
- scaffoldMapping.batchId mismatch should have an explicit v0.61 intake blocked test

v0.61.1 should fix these without adding new intake behavior.

Do not add production runtime integration.

Keep the intake version at 0.61.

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

Do not add production runtime integration.

Do not add active host loop execution.

Do not add active runtime verifier behavior.

Do not add active project-development enforcement.

Do not execute commands inside intake code.

Do not scan directories inside intake code.

Do not read or write project files inside intake code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let intake metadata become proof evidence.

Do not write intake metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, database, interface layer, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

Update GOAL.md to this v0.61.1 goal and include it in the commit.

Update the existing v0.61 adapter intake tests.

Suggested test file:

- test/adapters/project-development-feedback-controlled-scaffold-intake.test.ts

Add explicit blocked tests for:

- observationBatch.rawContentAllowed true
- scaffoldMapping.batchId mismatch

Each case should produce:

- status blocked
- openIntakeIssueIds contains the expected gate id
- blockingReasons contains the expected gate id

Expected gate ids:

- observationBatch.rawContentAllowed true should open observation_batch_compact
- scaffoldMapping.batchId mismatch should open scaffold_mapping_compact

4. Version Handling

Keep PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION as 0.61.

Do not bump to 0.61.1.

This is a commit-level cleanup, not a new capability version.

5. No Behavior Change

Do not change controlled scaffold adapter intake implementation unless tests reveal a real issue.

Do not add new status values.

Do not change result shape.

Do not change intake gate ids.

Do not change blocking behavior.

Do not change scaffold input shape.

Do not change observation kind handling.

Do not change mapping target handling.

Do not change benchmark totals.

6. Required Tests

Add or update focused tests proving:

- intake version remains 0.61
- ready path still returns intake_ready
- returned scaffoldInput still produces scaffold_ready in v0.60 scaffold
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
- direction docs still identify v0.61 as Controlled Scaffold Adapter Intake
- intake does not mutate input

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

Use a concise v0.61.1 controlled scaffold adapter intake test cleanup commit message.
