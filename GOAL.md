# v0.62 Goal: Controlled Scaffold Runtime Run

NormProof v0.62 should add an in-memory runtime-owned controlled scaffold run.

This is the next step after v0.61 adapter-owned compact intake.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.61 added adapter-owned compact intake that normalizes a compact host envelope into a v0.60 scaffold input.

v0.62 should add the smallest runtime-owned run shell that accepts a v0.61 intake input, calls the adapter intake builder, calls the v0.60 scaffold, and returns a safe runtime-level result.

This version should answer:

- can runtime compose adapter intake and scaffold without owning external state
- can runtime return a deterministic scaffold run result
- can runtime preserve intake and scaffold gate outcomes
- can runtime report blocked status without writing proof artifacts
- can runtime keep all metadata outside proof surfaces
- can runtime avoid filesystem, command, and Continuous Integration behavior

This is runtime-owned orchestration only.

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

Do not execute commands inside runtime run code.

Do not scan directories inside runtime run code.

Do not read or write project files inside runtime run code.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let runtime run metadata become proof evidence.

Do not write runtime run metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, database, interface layer, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Runtime Run Module

Add a pure in-memory runtime run module.

Suggested path:

- src/runtime/project-development-feedback/controlled-scaffold-run.ts

Add exports only if consistent with existing runtime exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION
- ControlledScaffoldRuntimeRunStatus
- ControlledScaffoldRuntimeRunInput
- ControlledScaffoldRuntimeRunResult
- runControlledScaffoldRuntimeRun

Use runtime run version 0.62.

4. Required Input Shape

ControlledScaffoldRuntimeRunInput should include:

- runtimeRunVersion
- intakeInput
- createdAt
- noRuntimeProofBehavior

Rules:

- runtimeRunVersion must be 0.62
- intakeInput must be v0.61 controlled scaffold adapter intake input
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Result Shape

ControlledScaffoldRuntimeRunResult should include:

- runtimeRunVersion
- status
- acceptedIntakeVersion
- acceptedScaffoldVersion
- intakeResult
- scaffoldResult
- runtimeGateIds
- openRuntimeIssueIds
- blockingReasons
- noRuntimeProofBehavior

Allowed status values:

- runtime_scaffold_ready
- blocked

Rules:

- runtime_scaffold_ready requires intake_ready and scaffold_ready
- blocked requires at least one blocking reason
- acceptedIntakeVersion must be 0.61
- acceptedScaffoldVersion must be 0.60
- noRuntimeProofBehavior must be true

6. Required Gate Checks

The runtime run should check:

- runtimeRunVersion is 0.62
- intake input builds an intake_ready result
- intake result includes scaffoldInput
- scaffoldInput produces scaffold_ready
- noRuntimeProofBehavior is true throughout
- runtime run does not mutate input

Blocking conditions:

- bad runtime run version
- invalid createdAt
- top-level noRuntimeProofBehavior false
- intake result blocked
- scaffold result blocked
- intake result noRuntimeProofBehavior false
- scaffold result noRuntimeProofBehavior false

7. Required Tests

Add focused tests proving:

- runtime run version is 0.62
- valid v0.61 intake input produces runtime_scaffold_ready
- result includes acceptedIntakeVersion 0.61
- result includes acceptedScaffoldVersion 0.60
- result preserves intakeResult
- result preserves scaffoldResult
- bad runtimeRunVersion rejected
- invalid createdAt rejected
- top-level noRuntimeProofBehavior false produces blocked
- intake blocked produces blocked
- scaffold blocked produces blocked
- runtime run does not write public proof artifacts
- runtime run does not read or write project files
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- runtime run metadata excluded from tracked proof surface fixture
- runtime run does not mutate input

8. Direction Docs

Update direction docs with v0.62.

The direction docs should identify:

- v0.61 as Controlled Scaffold Adapter Intake
- v0.62 as Controlled Scaffold Runtime Run

Do not broadly rewrite docs.

Make clear v0.62 is in-memory runtime-owned orchestration.

Make clear it does not execute commands, scan directories, read project files, write public proof artifacts, or authorize production runtime integration.

9. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- controlled scaffold runtime run version
- controlled scaffold intake version
- controlled active integration scaffold version
- runtime run gate ids
- open runtime issue ids
- blocking reason ids
- intake gate ids
- scaffold gate ids
- envelope id
- observation batch id
- observation ids
- mapping id
- invocation id
- session id
- run id
- loop id

Verify absence from:

- ledger evidenceRegistry
- ledger evidenceBindings
- context bundle evidenceCards
- context bundle requiredEvidence

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

11. Commit

Commit only after all required runtime run work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.62 controlled scaffold runtime run commit message.
