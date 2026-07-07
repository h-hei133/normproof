# Architecture Cleanup Stage 3: Project-development Feedback Adapter Orchestrator Cleanup

Clean up project-development feedback adapter orchestration.

This is an adapter architecture cleanup step.

Keep behavior unchanged.

Keep public outputs compatible.

Keep proof truth unchanged.

## Goal

Make the longest project-development feedback adapter entries easier to review by extracting stage composition, observed metadata flow, repair projection, blocked projection, and result assembly into focused internal modules.

## Target Adapters

Clean these adapter modules only:

- src/adapters/project-development-feedback/guarded-project-development-loop-entry
- src/adapters/project-development-feedback/minimal-active-host-feedback-loop

## Required Internal Shape

Use focused files where practical:

- index.ts
- input.ts
- observed-metadata.ts
- stages.ts
- repairs.ts
- blocked-reasons.ts
- result.ts

Keep index.ts as the public adapter entry barrel or thin entry point.

Do not move adapter directories.

Do not move tests into new directories.

Avoid duplicating existing contract logic.

Reuse existing contract validators, builders, audits, and adapter helpers.

## Required Work

1. Split guarded-project-development-loop-entry/index.ts into focused internal files.

2. Split minimal-active-host-feedback-loop/index.ts into focused internal files.

3. Keep exported public functions and types compatible.

4. Preserve single-observation behavior.

5. Preserve existing output shapes.

6. Preserve repair and blocked reason behavior.

7. Preserve shadow artifact behavior.

8. Preserve failure fallback behavior.

9. Add focused adapter architecture tests.

Prefer extending existing tests:

- test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts
- test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts

Add a new test only if needed:

test/adapters/project-development-feedback-adapter-architecture-cleanup.test.ts

Test that:

- old adapter imports still work
- public exported functions still work
- guarded loop output is unchanged on representative fixtures
- minimal feedback output is unchanged on representative fixtures
- single-observation behavior remains visible through stage ids
- new internal adapter files do not import forbidden proof-writing or command-execution APIs
- no package script changes are needed

10. Update docs minimally:

- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-development-feedback-module-map.md

Document that Stage 3 starts adapter orchestrator cleanup and preserves behavior.

## Boundaries

Do not change contract JSON shapes.

Do not change adapter output shapes.

Do not change public function names.

Do not move adapter directories.

Do not move tests into new directories.

Do not change package.json.

Do not add scripts.

Do not add dependencies.

Do not change artifact names.

Do not change verdict.json or ledger.json proof truth.

Do not bind proof evidence.

Do not write ledger.

Do not close obligations.

Do not execute host commands.

Do not invoke Continuous Integration.

Do not validate real diffs.

Do not start production active runtime loop.

Do not add large dependency.

## Verification

Run:

- npm run typecheck
- npm test -- test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit after all checks pass.
