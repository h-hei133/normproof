# v0.50 Goal: CI Failure Cleanup

NormProof v0.50 should fix the current CI failures before any adapter boundary work.

This milestone is a stability cleanup patch.

This is not active loop execution.

1. Purpose

Restore CI health after the project development feedback test work and direction docs commit.

The likely failure is that some contract tests read test/benchmark/generated artifacts during npm test, but that directory is ignored and does not exist in a clean CI checkout.

This version should make npm test pass in a clean checkout without requiring benchmark commands to run first.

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

Do not add file scanning in builders or harnesses.

Do not execute commands inside contract tests as hidden setup.

Do not read ignored generated benchmark artifacts from contract tests.

Do not let feedback metadata become proof evidence.

Do not write feedback metadata into ledger evidenceRegistry or evidenceBindings.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. CI Failure Investigation

Inspect the current CI failure if logs are available.

Confirm whether npm test fails before benchmark commands run.

Confirm whether failures come from project development feedback contract tests reading:

- test/benchmark/generated/cases
- test/benchmark/generated/cross-domain

If CI logs are not accessible, proceed with the cleanup below because the repository currently ignores test/benchmark/generated.

4. Required Cleanup

4.1 Remove ignored generated artifact dependency from contract tests.

Update project development feedback contract tests so they no longer read test/benchmark/generated.

Affected tests likely include:

- test/contracts/project-development-feedback-profile.test.ts
- test/contracts/project-development-feedback-packet-fixture.test.ts
- test/contracts/project-development-feedback-packet-builder.test.ts
- test/contracts/project-development-feedback-exchange-harness.test.ts
- test/contracts/project-development-feedback-loop-harness.test.ts

Remove local helpers that read generated artifact directories from these contract tests.

Do not replace them with benchmark runner execution.

4.2 Add a tracked proof surface fixture.

Add a small tracked fixture for proof surface exclusion tests.

Suggested path:

- test/fixtures/proof-surfaces/feedback-metadata-exclusion/ledger.json
- test/fixtures/proof-surfaces/feedback-metadata-exclusion/context-bundle.json

The fixture must be minimal and stable.

The fixture should include normal non-feedback evidence ids.

The fixture must not include project development feedback profile ids, template ids, packet ids, item ids, repair ids, request ids, run ids, loop ids, harness versions, or builder versions.

4.3 Use the tracked fixture in contract tests.

Update proof surface exclusion tests to read the tracked fixture instead of ignored generated benchmark artifacts.

Each test should keep checking the same forbidden ids as before, but against the tracked fixture.

The tests must still check:

- ledger evidenceRegistry
- ledger evidenceBindings
- context bundle evidenceCards
- context bundle requiredEvidence

4.4 Keep benchmark totals stable.

Keep benchmark total assertions where they already use tracked summary files.

Do not change expected totals:

- software total 6, proven 2, not proven 3, failed 1
- cross-domain total 23, proven 4, not proven 18, failed 1

4.5 Update direction docs only where necessary.

The direction docs are already in the repository.

Do not rewrite them broadly.

Update the implementation plan only if it still says v0.50 is document fixation.

v0.50 should now be CI failure cleanup.

Keep v0.51 and later planning aligned with adapter boundary, evidence handoff, adapter shell harness, and self-development dry run.

5. Required Tests

Add or update tests proving:

- npm test no longer depends on test/benchmark/generated
- project development feedback contract tests do not import or run benchmark runners as hidden setup
- proof surface exclusion still checks ledger evidenceRegistry
- proof surface exclusion still checks ledger evidenceBindings
- proof surface exclusion still checks context bundle evidenceCards
- proof surface exclusion still checks context bundle requiredEvidence
- tracked proof surface fixture validates the exclusion checks
- benchmark totals remain stable
- direction docs still exist under docs/architecture/normproof_direction_docs_v049
- direction docs index links the expected files
- implementation plan identifies v0.50 as CI failure cleanup if updated

6. Verification

Before completion, run from a clean checkout state if possible:

- npm ci
- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Also run a targeted check proving test/benchmark/generated is absent or not needed before npm test.

All commands must pass.

If any command fails, fix it and rerun the required verification list.

7. Commit

Commit only after all required cleanup is implemented and all verification commands pass.

Use a concise v0.50 CI failure cleanup commit message.
