# Architecture Cleanup Stage 1: Project-development Feedback Contract Architecture Cleanup

Clean up the project-development feedback contract layer.

This is a real architecture cleanup step.

Keep behavior unchanged.

Keep public exports compatible.

Keep proof truth unchanged.

## Goal

Make project-development feedback contracts easier to review and maintain by introducing bounded contract modules and splitting the highest-pressure contract files.

## Required Work

1. Add a project-development feedback module map:

docs/architecture/project-development-feedback-module-map.md

Map current contract files and tests into these bounded areas:

- observation
- evidence handoff
- binding readiness
- shadow binding
- guarded entry
- controlled scaffold
- source alignment
- harnesses
- shared metadata

For each area, include current files, current tests, public exports, cleanup risk, and later split direction.

2. Add a project-development feedback contract domain barrel:

src/contracts/proof/project-development-feedback/index.ts

It must re-export existing project-development feedback contract surfaces.

Keep src/contracts/index.ts as the compatibility public surface.

No public export may be lost.

3. Split these contract modules into smaller internal files while keeping old index.ts paths compatible:

- src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.ts
- src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.ts
- src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.ts

Use this internal shape where practical:

- types.ts
- constants.ts
- validators.ts
- parsers.ts
- builders.ts
- audits.ts
- index.ts

Keep each old index.ts as the public barrel for that module.

4. Add export compatibility tests.

Suggested test:

test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts

Test that:

- key exports from the three split modules still work from their old paths
- key exports work from src/contracts/proof/project-development-feedback/index.ts
- key exports still work from src/contracts/index.ts
- validators, parsers, builders, and audits keep the same behavior on focused fixtures
- the new domain barrel does not import adapters, runtime, engine, core, policy, or manifest

5. Update docs minimally:

- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-architecture-cleanup-diagnosis.md if needed

Document that Stage 1 started contract architecture cleanup and preserved behavior.

## Boundaries

Do not change JSON shapes.

Do not change validator behavior.

Do not change parser behavior.

Do not change builder behavior.

Do not change audit behavior.

Do not move adapter files.

Do not move tests yet.

Do not change package.json.

Do not add scripts.

Do not add dependencies.

Do not change artifact names.

Do not change verdict.json or ledger.json proof truth.

Do not bind proof evidence.

Do not write ledger.

Do not close obligations.

Do not start production active runtime loop.

Do not add large dependency.

## Verification

Run:

- npm run typecheck
- npm test -- test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit after all checks pass.
