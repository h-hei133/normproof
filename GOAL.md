# v0.56.1 Goal: Active Integration Design Proposal Test Cleanup

NormProof v0.56.1 should add focused test cleanup for the v0.56 active integration design proposal.

This is a tiny cleanup patch.

This is not active integration.

This is not active loop execution.

1. Purpose

v0.56 added the active integration design proposal and it was accepted.

One small test coverage note remains:

- forbiddenRuntimeActions already checks file_scan, file_write, and real_diff_validation
- tests explicitly covered command_execution, ledger_proof_write, hidden_benchmark_setup, and network_service
- v0.56.1 should add explicit blocked-case tests for the remaining forbidden runtime actions

Do not add new proposal behavior.

Do not add runtime integration.

Keep the proposal version at 0.56.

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

Do not execute commands inside design proposal code.

Do not scan files inside design proposal code.

Do not read or write project files inside design proposal code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let design proposal metadata become proof evidence.

Do not write design proposal metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

Update the existing v0.56 design proposal tests.

Suggested file:

- test/contracts/project-development-feedback-active-integration-design-proposal.test.ts

Add explicit blocked-case tests for missing:

- file_scan
- file_write
- real_diff_validation

Each case should produce:

- status blocked
- openDesignIssueIds includes runtime_actions_forbidden
- requiredBeforeImplementation non-empty

4. Version Handling

Keep PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION as 0.56.

Do not bump to 0.56.1.

This is a commit-level cleanup, not a new capability version.

5. No Behavior Change

Do not change active integration design proposal implementation unless necessary for tests.

Do not add deferred behavior.

Do not change proposal status values.

Do not change proposal result shape.

Do not change required stages.

Do not change required forbidden runtime actions.

6. Required Tests

Add or update focused tests proving:

- proposal version remains 0.56
- ready path still returns design_ready
- missing file_scan in forbiddenRuntimeActions produces blocked
- missing file_write in forbiddenRuntimeActions produces blocked
- missing real_diff_validation in forbiddenRuntimeActions produces blocked
- existing missing command_execution, ledger_proof_write, hidden_benchmark_setup, and network_service tests remain covered
- blocked runtime action cases keep openDesignIssueIds containing runtime_actions_forbidden
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- direction docs still identify v0.56 as Active Integration Design Proposal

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

Use a concise v0.56.1 active integration design proposal test cleanup commit message.
