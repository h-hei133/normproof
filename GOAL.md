# v0.59.1 Goal: Runtime Safety Readiness Gate Test Cleanup

NormProof v0.59.1 should add focused test cleanup for the v0.59 runtime safety readiness gate.

This is a tiny cleanup patch.

This is not active integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.59 added the runtime safety and implementation readiness gate and it was accepted.

One small proof-surface coverage note remains:

- readiness proof-surface exclusion should explicitly include scaffoldPlanCheck.planId
- readiness proof-surface exclusion should explicitly include replayResult.replayGateIds

v0.59.1 should fix this without adding new readiness gate behavior.

Do not add runtime integration.

Keep the readiness version at 0.59.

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

Do not execute commands inside readiness gate code.

Do not scan files inside readiness gate code.

Do not read or write project files inside readiness gate code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let readiness metadata become proof evidence.

Do not write readiness metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

Update GOAL.md to this v0.59.1 goal and include it in the commit.

Update the existing v0.59 readiness gate proof-surface exclusion test.

Suggested test file:

- test/contracts/project-development-feedback-runtime-safety-readiness-gate.test.ts

Add these ids to the forbidden metadata set:

- input.scaffoldPlanCheck.planId
- all input.replayResult.replayGateIds

Also add focused assertions proving:

- forbiddenIds includes input.scaffoldPlanCheck.planId
- forbiddenIds includes every id from input.replayResult.replayGateIds

4. Version Handling

Keep PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION as 0.59.

Do not bump to 0.59.1.

This is a commit-level cleanup, not a new capability version.

5. No Behavior Change

Do not change runtime safety readiness gate implementation unless tests reveal a real issue.

Do not add new status values.

Do not change result shape.

Do not change readiness gate ids.

Do not change blocking behavior.

Do not change deferred behavior.

Do not change benchmark totals.

6. Required Tests

Add or update focused tests proving:

- readiness version remains 0.59
- ready path still returns ready_for_controlled_scaffold_design
- deferred path still returns deferred when approval is not recorded
- proof-surface exclusion includes scaffoldPlanCheck.planId
- proof-surface exclusion includes every replayResult.replayGateIds value
- existing readiness metadata proof-surface exclusion remains covered
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- direction docs still identify v0.59 as Runtime Safety and Implementation Readiness Gate
- readiness gate does not mutate input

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

Use a concise v0.59.1 runtime safety readiness gate test cleanup commit message.
