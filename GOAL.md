# v0.66.0 Goal: Controlled Scaffold Structure Inventory And Boundary Plan

NormProof v0.66.0 should start the controlled scaffold structure cleanup line.

This is the first cleanup step in the v0.66 structure cleanup series.

This is not a feature version.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.60 through v0.65 added a stable controlled scaffold chain:

- controlled active integration scaffold
- controlled scaffold intake
- controlled scaffold runtime run
- controlled scaffold host resume projection
- controlled scaffold dry run packet
- controlled scaffold review summary

The chain is now accepted, but the structure baseline still needs a current inventory and cleanup plan for this chain.

v0.66.0 should document the current controlled scaffold ownership, record the structure cleanup plan, and add lightweight boundary guards for the upcoming cleanup work.

Do not move implementation code in this version.

Do not change behavior in this version.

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

3. Required Documentation Update

Update STRUCTURE.md.

Add a v0.66 controlled scaffold structure cleanup section.

The section must record:

- v0.60 through v0.65 controlled scaffold chain exists
- contracts should own stable DTO shapes and version constants
- policy should own resume projection decisions only
- runtime should own in-memory orchestration only
- adapters should own host-facing packaging only
- tests should mirror stable source ownership
- test helpers must not become hidden product owners

Record the planned v0.66 cleanup order:

- v0.66.0 structure inventory and boundary plan
- v0.66.1 contract shape extraction
- v0.66.2 adapter import boundary cleanup
- v0.66.3 runtime adapter exception removal
- v0.66.4 controlled scaffold test fixture consolidation
- v0.66.5 final structure lock

Record that v0.66.0 does not move implementation code.

Record that later v0.66 work must preserve behavior, public artifact names, benchmark totals, and proof-surface exclusions.

4. Required Boundary Guard Update

Update architecture-boundary tests.

Suggested file:

- test/core/architecture-boundaries.test.ts

Add a focused controlled scaffold structure guard section.

For v0.66.0, the guard should document current known boundaries without moving code.

It should verify:

- controlled scaffold runtime-to-intake adapter exception remains exact
- policy still must not import runtime
- policy still must not import adapters
- contracts still must not import runtime
- contracts still must not import policy
- contracts still must not import adapters
- controlled scaffold review summary source still has no command, file access, or public proof artifact behavior
- controlled scaffold dry run packet source still has no command, file access, or public proof artifact behavior
- controlled scaffold resume source still has no command, file access, or public proof artifact behavior

Add explicit comments or assertions that later v0.66 versions will remove temporary implementation-layer DTO imports after contract extraction.

Do not weaken existing architecture-boundary tests.

5. Required Tests

Update or add focused tests proving:

- STRUCTURE.md mentions v0.66.0
- STRUCTURE.md lists v0.66.1 through v0.66.5 cleanup order
- STRUCTURE.md records that v0.66.0 does not move implementation code
- STRUCTURE.md records that contracts should own stable DTO shapes and version constants
- architecture-boundary tests still protect policy from importing runtime
- architecture-boundary tests still protect policy from importing adapters
- architecture-boundary tests still protect contracts from importing runtime, policy, and adapters
- existing runtime-to-intake adapter exception remains exact for now
- no product behavior changed
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup

6. Direction Docs

Update direction docs only if needed.

If updated, keep it minimal.

The direction docs should say v0.66 starts controlled scaffold structure cleanup and v0.66.0 is inventory plus boundary plan only.

Do not authorize production runtime integration.

7. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

8. Commit

Commit only after all required structure inventory and boundary guard work is complete and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.66.0 controlled scaffold structure inventory commit message.
