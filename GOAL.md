# Architecture Cleanup Stage 2: Contract Responsibility Extraction

Clean up the internal responsibility split created in Stage 1.

This is a contract architecture cleanup step.

Keep behavior unchanged.

Keep public exports compatible.

Keep proof truth unchanged.

## Goal

Move real responsibility into the split contract files for the three Stage 1 target modules.

Stage 1 created compatible barrels and internal files.

Stage 2 should make those internal files meaningful instead of leaving most logic concentrated in validators.ts.

## Target Modules

Clean these modules only:

- src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts
- src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts
- src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts

## Required Internal Shape

For each target module:

- index.ts is the public barrel only
- types.ts owns exported types
- constants.ts owns versions, contract names, key sets, enum sets, and stable constants
- validators.ts owns validators and field-level validation helpers
- parsers.ts owns parse functions
- builders.ts owns builder functions
- audits.ts owns audit functions

Avoid circular imports.

Avoid duplicating logic.

Preserve existing public export names.

Preserve existing old import paths.

## Required Work

1. Move exported types out of validators.ts into types.ts.

2. Move public version constants, contract name constants, stable key sets, enum sets, and fixed safety helpers into constants.ts where practical.

3. Move parser functions into parsers.ts.

4. Move builder functions into builders.ts.

5. Move audit functions into audits.ts.

6. Keep validators.ts focused on validation and shared field helpers.

7. Keep each index.ts as a clean barrel.

8. Keep src/contracts/proof/project-development-feedback/index.ts working.

9. Keep src/contracts/index.ts working.

10. Update tests only as needed to prove behavior did not change.

11. Update docs minimally:

- docs/architecture/project-development-feedback-module-map.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-architecture-cleanup-diagnosis.md if needed
- STRUCTURE.md if needed

Document that Stage 2 extracts internal contract responsibilities while preserving public behavior.

## Tests

Extend or add focused tests to prove:

- old module paths still expose the same key exports
- domain barrel still exposes the same key exports
- src/contracts/index.ts still exposes the same key exports
- parser functions still parse the same valid JSON
- validator functions still reject unsafe or invalid metadata
- builder functions produce the same representative outputs
- audit functions produce the same representative audit statuses
- no target module imports adapters, runtime, engine, core, policy, or manifest
- no JSON shape changes
- no proof boundary changes

Prefer extending:

test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts

Add a new test only if the existing test becomes too large.

## Boundaries

Do not change JSON shapes.

Do not change validator behavior.

Do not change parser behavior.

Do not change builder behavior.

Do not change audit behavior.

Do not move adapter files.

Do not move tests into new directories.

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
