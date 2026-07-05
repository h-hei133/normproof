# v0.62.1 Goal: Controlled Scaffold Runtime Boundary Cleanup

NormProof v0.62.1 should clean up the v0.62 controlled scaffold runtime run.

This is a tiny cleanup patch.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.62 added an in-memory runtime-owned controlled scaffold run and it was accepted with cleanup notes.

Two cleanup notes remain:

- the runtime-to-intake import exception must stay single-file and tightly guarded
- top-level runtime gate checks should be ordered before downstream intake and scaffold derivation in source code

v0.62.1 should fix these without adding new runtime behavior.

Keep the runtime run version at 0.62.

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

3. Required Cleanup

Update GOAL.md to this v0.62.1 goal and include it in the commit.

Keep PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION as 0.62.

Do not bump to 0.62.1.

This is a commit-level cleanup, not a new capability version.

4. Runtime Source Cleanup

Update the existing runtime run only if needed.

Suggested file:

- src/runtime/project-development-feedback/controlled-scaffold-run.ts

Required behavior:

- keep result shape unchanged
- keep status values unchanged
- keep runtime gate ids unchanged
- keep acceptedIntakeVersion 0.61
- keep acceptedScaffoldVersion 0.60
- keep intakeResult and scaffoldResult in the result
- keep in-memory behavior only

Required source order:

- create runtimeGateIds, openRuntimeIssueIds, and blockingReasons before downstream derivation
- evaluate runtimeRunVersion gate before downstream derivation
- evaluate createdAt gate before downstream derivation
- evaluate top-level noRuntimeProofBehavior gate before downstream derivation
- derive intakeResult only after those top-level runtime gates are evaluated
- derive scaffoldResult only after intakeResult is available

Do not change behavior beyond this ordering cleanup unless tests reveal a real issue.

5. Architecture Boundary Cleanup

Tighten the existing architecture-boundary guard.

Suggested file:

- test/core/architecture-boundaries.test.ts

Add or update tests proving:

- src/runtime generally must not import src/adapters
- the only allowed runtime file importing adapter intake is src/runtime/project-development-feedback/controlled-scaffold-run.ts
- that file may import only src/adapters/project-development-feedback/controlled-scaffold-intake/index.js from adapters
- no other runtime file may import adapters
- the exception text is specific to v0.62 controlled scaffold runtime run
- the exception does not allow broader adapter imports

6. Runtime Tests

Update focused runtime tests.

Suggested file:

- test/runtime/project-development-feedback-controlled-scaffold-run.test.ts

Add or update tests proving:

- runtime run version remains 0.62
- valid input still produces runtime_scaffold_ready
- result still preserves intakeResult
- result still preserves scaffoldResult
- source evaluates top-level runtime gates before downstream intake and scaffold derivation
- bad runtimeRunVersion still produces blocked with runtime_run_version
- invalid createdAt still produces blocked with runtime_created_at
- top-level noRuntimeProofBehavior false still produces blocked with runtime_no_runtime_proof_behavior
- intake blocked still produces blocked with intake_ready
- scaffold blocked still produces blocked with scaffold_ready
- runtime source still has no command, file access, or public proof artifact behavior
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- runtime run metadata remains excluded from tracked proof surface fixture
- runtime run does not mutate input

7. Proof Surface

No new proof surface fixture is required.

Keep existing proof-surface exclusion tests passing.

Do not weaken forbidden id coverage.

Do not read test/benchmark/generated.

8. Direction Docs

Do not broadly rewrite docs.

Only update direction docs if needed to clarify that v0.62.1 is cleanup and does not authorize production runtime integration.

9. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

10. Commit

Commit only after all required cleanup work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.62.1 controlled scaffold runtime boundary cleanup commit message.
