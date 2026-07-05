# v0.66.2 Goal: Controlled Scaffold Adapter Import Boundary Cleanup

NormProof v0.66.2 should clean up controlled scaffold adapter import boundaries after v0.66.1 contract shape extraction.

This is the third cleanup step in the v0.66 structure cleanup series.

This is not a feature version.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.66.1 moved stable controlled scaffold Data Transfer Object shapes and version constants into contracts.

v0.66.2 should lock controlled scaffold adapter import boundaries so host-facing adapter modules consume contract-owned shapes instead of implementation-layer Data Transfer Object imports.

This version should prepare v0.66.3 runtime adapter exception removal.

Do not remove the current runtime-to-intake adapter exception in this version.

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

3. Required Adapter Boundary Cleanup

Controlled scaffold adapter modules must not import policy implementation modules for stable Data Transfer Object shapes or version constants.

Controlled scaffold adapter modules must not import sibling adapter implementation modules for stable Data Transfer Object shapes or version constants.

Controlled scaffold adapter modules should import stable shapes and version constants from contracts.

Target modules:

- src/adapters/project-development-feedback/controlled-scaffold-intake/index.ts
- src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.ts
- src/adapters/project-development-feedback/controlled-scaffold-review-summary/index.ts

Rules:

- intake adapter keeps using intake contracts for intake shapes and version
- dry run packet adapter keeps using packet and resume contracts for packet and resume shapes
- review summary adapter keeps using summary, packet, and resume contracts for summary, packet, and resume shapes
- adapters may still import contract-safe functions when they already owned that behavior
- adapters must not import policy resume module for Data Transfer Object shapes or version constants
- review summary adapter must not import dry run packet adapter implementation for Data Transfer Object shapes or version constants
- do not change builder behavior
- do not change status behavior
- do not change gate ids
- do not change hostAction values
- do not change compactSummary behavior
- do not change result shapes

4. Required Test Import Cleanup

Where tests only need stable Data Transfer Object shapes or version constants, import them from contracts.

Where tests directly exercise a builder, keep importing the builder from its implementation module.

Do not hide product behavior in test helpers.

Do not move test fixtures in this version.

Test fixture consolidation is reserved for v0.66.4.

5. Required Boundary Guards

Update architecture-boundary tests.

They should prove:

- controlled scaffold adapter modules do not import policy implementation modules for Data Transfer Object shapes or version constants
- controlled scaffold review summary adapter does not import dry run packet adapter implementation for Data Transfer Object shapes or version constants
- controlled scaffold implementation modules import stable Data Transfer Object shapes from contract modules
- new controlled scaffold contract modules still do not import runtime
- new controlled scaffold contract modules still do not import policy
- new controlled scaffold contract modules still do not import adapters
- new controlled scaffold contract modules still do not import core
- current runtime-to-intake adapter exception remains exact for this version
- implementation modules keep source behavior unchanged

Do not weaken existing architecture-boundary tests.

6. Required Tests

Update focused tests proving:

- intake version remains 0.61
- resume version remains 0.63
- dry run packet version remains 0.64
- review summary version remains 0.65
- existing intake behavior remains unchanged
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

Mark v0.66.2 as the active adapter import boundary cleanup step.

Keep the v0.66.3 through v0.66.5 plan intact.

Record that v0.66.2 preserves behavior and only locks controlled scaffold adapter import boundaries.

Record that runtime-to-intake adapter exception remains until v0.66.3.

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

Commit only after all required adapter import boundary cleanup work is complete and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.66.2 controlled scaffold adapter import boundary cleanup commit message.
