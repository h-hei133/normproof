# v0.58.1 Goal: Active Integration Replay Harness Test Cleanup

NormProof v0.58.1 should add focused test cleanup for the v0.58 active integration replay harness.

This is a tiny cleanup patch.

This is not active integration.

This is not active loop execution.

1. Purpose

v0.58 added the active integration replay harness and it was accepted.

Two small test coverage notes remain:

- every required replay event kind should have an explicit missing-kind blocked test
- dogfood final status and finalCanFinalize blocked behavior should be tested as separate focused cases

v0.58.1 should fix these without adding new replay harness behavior.

Do not add runtime integration.

Keep the replay harness version at 0.58.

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

Do not execute commands inside replay harness code.

Do not scan files inside replay harness code.

Do not read or write project files inside replay harness code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let replay metadata become proof evidence.

Do not write replay metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

Update GOAL.md to this v0.58.1 goal and include it in the commit.

Update the existing v0.58 replay harness tests.

Suggested test file:

- test/contracts/project-development-feedback-active-integration-replay-harness.test.ts

Add explicit missing-kind blocked tests for every required replay event kind:

- design_proposal_ready
- adapter_invocation_ready
- observation_batch_ready
- submission_mapping_ready
- dogfood_initial_repair
- dogfood_after_typecheck_repair
- dogfood_final_continue
- decision_ready

Each case should produce:

- status blocked
- openReplayIssueIds includes replay_event_kinds_complete
- requiredBeforeControlledScaffold includes replay_event_kinds_complete

Also split dogfood final behavior into focused tests:

- dogfood final status not continue_allowed produces blocked with dogfood_scenario_ready
- dogfood finalCanFinalize false produces blocked with dogfood_scenario_ready

It is acceptable to create these dogfood failures by mutating compact fixture input, as long as no real command execution or file scan is added.

4. Version Handling

Keep PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION as 0.58.

Do not bump to 0.58.1.

This is a commit-level cleanup, not a new capability version.

5. No Behavior Change

Do not change active integration replay harness implementation unless tests reveal a real issue.

Do not add new status values.

Do not change result shape.

Do not change required replay event kinds.

Do not change dogfood expected statuses.

Do not change requiredBeforeControlledScaffold behavior.

6. Required Tests

Add or update focused tests proving:

- replay harness version remains 0.58
- ready path still returns replay_ready
- missing design_proposal_ready event produces blocked
- missing adapter_invocation_ready event produces blocked
- missing observation_batch_ready event produces blocked
- missing submission_mapping_ready event produces blocked
- missing dogfood_initial_repair event produces blocked
- missing dogfood_after_typecheck_repair event produces blocked
- missing dogfood_final_continue event produces blocked
- missing decision_ready event produces blocked
- duplicate replay event kind remains covered
- unordered replay event remains covered
- replay event rawContentAllowed true remains rejected
- dogfood final status not continue_allowed produces blocked
- dogfood finalCanFinalize false produces blocked
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- direction docs still identify v0.58 as Active Integration Replay Harness
- replay harness does not mutate input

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

Use a concise v0.58.1 active integration replay harness test cleanup commit message.
