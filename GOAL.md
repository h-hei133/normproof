# v0.53.1 Goal: Adapter Shell Harness Cleanup

NormProof v0.53.1 should clean up the v0.53 adapter shell harness contract surface before v0.54.

This is a small cleanup patch.

This is not active loop execution.

1. Purpose

v0.53 added the adapter shell test harness and connected:

- v0.51 adapter boundary
- v0.52 evidence handoff
- v0.49 loop harness

The implementation is accepted, but two cleanup notes remain:

- result shape names should be clearer and match the intended contract wording
- proof-surface exclusion should also include profileId and sourceTemplateIds

v0.53.1 should fix only these issues.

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

Do not execute commands inside adapter shell code.

Do not scan files inside adapter shell code.

Do not read or write project files inside adapter shell code.

Do not validate real command output.

Do not validate real git diff.

Do not let adapter shell metadata become proof evidence.

Do not write adapter shell metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

3.1 Result shape naming

Update ProjectDevelopmentFeedbackAdapterShellResult to use clearer field names:

- stepResults instead of results
- handoffResults instead of handoffValidations

Keep the meaning unchanged.

stepResults must contain one HostFeedbackStepResult per submission.

handoffResults must contain one EvidenceHandoffValidationResult per handoff bundle.

terminalStatus must still equal the final step result packet status.

finalCanFinalize must still equal the final step result packet loopState.canFinalize.

noRuntimeProofBehavior must remain true.

Update tests and central usage accordingly.

Do not keep duplicate aliases unless there is a strong reason.

3.2 Version handling

Keep PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION as 0.53.

Do not bump the shell version to 0.53.1 unless existing project convention requires it.

If project convention requires a bump, explain it in tests and keep all older dependent versions unchanged.

The preferred behavior is:

- shell version remains 0.53
- cleanup is commit-level only

3.3 Proof-surface exclusion

Update adapter shell proof-surface exclusion tests to include:

- profile.profileId
- sourceTemplateIds from the v0.46 fixture or source scenario data
- adapter shell version
- adapter boundary version
- evidence handoff version
- session id
- submission ids
- step result ids
- handoff bundle ids
- handoff item evidence ids
- packet ids
- request ids
- run id
- loop id
- feedback item ids
- repair instruction ids

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

3.4 Direction docs

Do not broadly rewrite docs.

If necessary, keep docs aligned with v0.53 Adapter Shell Test Harness and v0.54 Self-Development Dogfood Scenario.

4. Required Tests

Update focused tests proving:

- central export still works
- shell version remains 0.53
- result uses stepResults
- result uses handoffResults
- result no longer exposes old ambiguous fields if removed
- deterministic three-step shell still returns repair_required, repair_required, continue_allowed
- first handoff result still satisfies only typecheck evidence
- second handoff result still satisfies test and benchmark evidence
- finalCanFinalize remains true
- proof-surface exclusion includes profileId
- proof-surface exclusion includes sourceTemplateIds
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- direction docs still identify v0.53 as Adapter Shell Test Harness
- direction docs still identify v0.54 as Self-Development Dogfood Scenario

5. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

6. Commit

Commit only after all required cleanup work is implemented and all verification commands pass.

Use a concise v0.53.1 adapter shell cleanup commit message.
