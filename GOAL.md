# v0.66.3 Goal: Controlled Scaffold Runtime Adapter Exception Removal

NormProof v0.66.3 should remove the controlled scaffold runtime-to-intake adapter exception after v0.66.1 contract shape extraction and v0.66.2 adapter import boundary cleanup.

This is the fourth cleanup step in the v0.66 structure cleanup series.

This is not a feature version.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.66.1 moved stable controlled scaffold Data Transfer Object shapes and version constants into contracts.

v0.66.2 locked controlled scaffold adapter import boundaries.

v0.66.3 should remove the remaining runtime import of the controlled scaffold intake adapter.

After v0.66.3, runtime must not import adapters.

Runtime should consume contract-owned shapes and runtime-owned in-memory intake orchestration.

Adapters may keep compatibility exports by calling runtime-owned orchestration when appropriate.

Do not change builder behavior in this version.

Do not change result shapes in this version.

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

3. Required Runtime Boundary Cleanup

Remove the runtime import of the controlled scaffold intake adapter.

Current runtime file to clean:

- src/runtime/project-development-feedback/controlled-scaffold-run.ts

After cleanup, runtime source must not import any path containing src/adapters or an adapters path segment.

Suggested approach:

- move the pure controlled scaffold intake builder behavior into runtime-owned code
- keep the existing adapter intake module as a compatibility surface if current imports need it
- adapter intake may re-export or call the runtime-owned pure builder
- runtime run should import the runtime-owned pure builder and contract-owned intake shapes
- contract-owned shapes and version constants remain in contracts

Do not change the public builder name unless all current imports remain valid.

Do not change buildControlledScaffoldInputFromAdapterIntake behavior.

Do not change runControlledScaffoldRuntimeRun behavior.

Do not change intake gates.

Do not change runtime gates.

Do not change status behavior.

Do not change result shapes.

4. Required Adapter Compatibility

The existing intake adapter import surface should keep working unless all current tests and imports are safely updated.

Suggested file to keep compatible:

- src/adapters/project-development-feedback/controlled-scaffold-intake/index.ts

Rules:

- adapter intake module may import runtime-owned pure builder
- adapter intake module may re-export contract-owned intake shapes and version constants
- adapter intake module must not add file access, command execution, or public proof artifact behavior
- adapter intake module must not own runtime orchestration
- adapter intake module must not decide proof truth

5. Required Boundary Guards

Update architecture-boundary tests.

They should prove:

- no runtime source file imports adapters
- the previous controlled scaffold runtime adapter exception is removed
- architecture-boundary test no longer contains an allowed runtime adapter import exception
- controlled scaffold runtime run imports contract-owned intake shapes
- controlled scaffold runtime run imports runtime-owned intake orchestration
- controlled scaffold intake adapter keeps compatibility exports without adding source behavior
- policy still does not import runtime
- policy still does not import adapters
- contracts still do not import runtime
- contracts still do not import policy
- contracts still do not import adapters
- contracts still do not import core
- controlled scaffold adapter import boundary cleanup from v0.66.2 remains locked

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
- contract module exports still work from src/contracts/index.ts
- source behavior checks still pass
- proof-surface exclusion tests still pass
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup

7. Structure Documentation

Update STRUCTURE.md minimally.

Mark v0.66.3 as the active runtime adapter exception removal step.

Keep the v0.66.4 through v0.66.5 plan intact.

Record that runtime no longer imports adapters after v0.66.3.

Record that v0.66.3 preserves behavior and only removes the controlled scaffold runtime adapter exception.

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

Commit only after all required runtime adapter exception removal work is complete and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.66.3 controlled scaffold runtime adapter exception removal commit message.
