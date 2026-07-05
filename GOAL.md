# v0.66.4 Goal: Controlled Scaffold Test Fixture Consolidation

NormProof v0.66.4 should consolidate repeated controlled scaffold test fixtures after v0.66.3 runtime adapter exception removal.

This is the fifth cleanup step in the v0.66 structure cleanup series.

This is not a feature version.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.66.1 moved stable controlled scaffold Data Transfer Object shapes and version constants into contracts.

v0.66.2 locked controlled scaffold adapter import boundaries.

v0.66.3 removed the runtime adapter exception.

v0.66.4 should consolidate repeated controlled scaffold test fixture construction without changing product behavior.

The goal is to reduce duplicate test data setup while keeping tests explicit and trustworthy.

Do not change product source behavior in this version.

Do not change result shapes in this version.

Do not move production builders in this version.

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

Do not execute commands inside product code.

Do not scan directories inside product code.

Do not read or write project files inside product code.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let controlled scaffold metadata become proof evidence.

Do not write controlled scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add prohibited infrastructure categories or large packages.

Do not introduce user reserved wording in file names or file contents.

3. Required Test Fixture Consolidation

Add a thin controlled scaffold test fixture module.

Suggested file:

- test/fixtures/project-development-feedback/controlled-scaffold.ts

The fixture module may provide stable baseline builders for:

- controlled scaffold intake input
- controlled scaffold runtime run input
- controlled scaffold resume input
- controlled scaffold dry run packet input
- controlled scaffold review summary input
- clone utility if useful

Rules:

- fixture builders only construct plain test objects
- fixture builders may accept overrides
- fixture builders must not decide expected status behavior
- fixture builders must not duplicate gate evaluation logic
- fixture builders must not call product builders
- fixture builders must not call runtime run, resume, packet, or summary builders
- fixture builders must not import adapter, policy, or runtime implementation modules
- fixture builders should import stable Data Transfer Object shapes and version constants from contracts
- fixture builders must not read files
- fixture builders must not execute commands
- fixture builders must not read benchmark generated outputs
- fixture builders must not import benchmark runners
- fixture builders must not write public proof artifacts

4. Required Test Updates

Update controlled scaffold tests to use the shared fixture builders where they currently repeat baseline object construction.

Target tests may include:

- test/adapters/project-development-feedback-controlled-scaffold-intake.test.ts
- test/runtime/project-development-feedback-controlled-scaffold-run.test.ts
- test/policy/project-development-feedback-controlled-scaffold-resume.test.ts
- test/adapters/project-development-feedback-controlled-scaffold-dry-run-packet.test.ts
- test/adapters/project-development-feedback-controlled-scaffold-review-summary.test.ts

Keep tests explicit.

Keep builder imports in tests that directly exercise builders.

Do not move assertions into fixtures.

Do not hide product behavior in fixtures.

Do not weaken any existing assertions.

Do not change proof-surface forbidden id coverage.

Do not change benchmark total assertions.

5. Required Boundary Guards

Update architecture-boundary tests.

They should prove:

- controlled scaffold fixture module imports stable Data Transfer Object shapes from contracts
- controlled scaffold fixture module does not import adapters
- controlled scaffold fixture module does not import policy
- controlled scaffold fixture module does not import runtime
- controlled scaffold fixture module does not import benchmark runners
- controlled scaffold fixture module does not read ignored generated benchmark artifacts
- controlled scaffold fixture module does not contain command execution
- controlled scaffold fixture module does not contain file access
- controlled scaffold fixture module does not contain public proof artifact writes
- runtime still does not import adapters
- controlled scaffold adapter import boundary cleanup from v0.66.2 remains locked
- controlled scaffold runtime adapter exception removal from v0.66.3 remains locked

Do not weaken existing architecture-boundary tests.

6. Required Tests

Update focused tests proving:

- intake version remains 0.61
- runtime run version remains 0.62
- resume version remains 0.63
- dry run packet version remains 0.64
- review summary version remains 0.65
- existing intake behavior remains unchanged
- existing runtime run behavior remains unchanged
- existing resume behavior remains unchanged
- existing dry run packet behavior remains unchanged
- existing review summary behavior remains unchanged
- fixture builders return fresh objects when needed
- fixture builders allow local test overrides without mutating shared baselines
- source behavior checks still pass
- proof-surface exclusion tests still pass
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup

7. Structure Documentation

Update STRUCTURE.md minimally.

Mark v0.66.4 as the active controlled scaffold test fixture consolidation step.

Keep the v0.66.5 final structure lock plan intact.

Record that v0.66.4 preserves behavior and only consolidates repeated controlled scaffold test fixture construction.

Record that test fixtures must remain thin data builders and must not become hidden product owners.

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

Commit only after all required test fixture consolidation work is complete and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.66.4 controlled scaffold test fixture consolidation commit message.
