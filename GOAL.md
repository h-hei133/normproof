# v0.36.1 Goal: Contracts Grouping Cleanup

Purpose:

Group src/contracts by stable responsibility and remove the contracts flat-directory pileup.
This is a cleanup-only version.
Do not change contract behavior, public artifact names, proof truth, artifact truth, or benchmark truth.

Base:

Use STRUCTURE.md as the cleanup baseline.
Update STRUCTURE.md only where v0.36.1 completion state must be recorded.

Core rule:

Move and regroup contract files only.
Do not change runtime semantics.
Do not change validator semantics.
Do not change public JSON shapes.
Do not add product features.

Do not change:

- RunInputs
- sidecar input contract
- sidecar result contract
- verdict semantics
- proof ledger semantics
- proof gap semantics
- closure rule semantics
- evidence registry semantics
- evidence binding semantics
- norm pack semantics
- Gate Engine status semantics
- Task Intermediate Representation semantics
- Artifact Requirement Compiler semantics
- context bundle proof behavior
- NormReviewResult behavior
- Trace Store behavior
- Audit Replay behavior
- Benchmark Metrics behavior
- Feedback-to-Norm Proposal behavior
- benchmark verdict totals
- generated artifact meaning

1. Create contracts groups.

Regroup src/contracts into stable subdirectories.

Required target groups:

- src/contracts/base
- src/contracts/proof
- src/contracts/artifacts
- src/contracts/sidecar
- src/contracts/evaluation
- src/contracts/advisory

Suggested ownership:

base:
- shared primitive contract types
- compact text helpers
- schema validation helpers
- generic DTO helpers

proof:
- proof-facing contracts
- claim map contracts
- citation map contracts
- gate contracts
- task IR contracts
- artifact requirement contracts when used as proof obligation shape

artifacts:
- artifact path and artifact shape contracts
- context bundle contracts
- NormReviewResult contracts
- Trace Store contracts

sidecar:
- sidecar input contracts
- sidecar result contracts
- sidecar artifact path constants

evaluation:
- Benchmark Metrics contracts

advisory:
- Feedback-to-Norm Proposal contracts

2. Keep compatibility exports.

src/contracts/index.ts must remain the stable public barrel.

Rules:

- existing imports from src/contracts/index.ts must continue working
- existing direct imports may be updated to new grouped paths
- exports must be explicit and easy to audit
- avoid wildcard chains that hide ownership
- no duplicate public contract owners
- no circular contract imports

3. Preserve public behavior.

Moving files must not change:

- exported type names
- exported constant names
- validator names
- validator behavior
- validation error behavior unless imports require harmless path-only changes
- public artifact path constants
- serialized JSON field names
- required fields
- optional fields
- enum values
- status values
- compactness rules
- raw-content rejection rules

4. Update all imports.

Update all source and test imports affected by the file moves.

Rules:

- no compatibility shim files unless absolutely necessary
- no long-lived duplicate wrappers
- no broad aliasing layer
- if a temporary bridge is unavoidable, keep it tiny and remove it in the same version when possible
- prefer direct grouped imports in internal source
- keep public barrel imports stable where they are already used as a stable public surface

5. Update structure guards.

Update test/structure.test.ts and STRUCTURE.md to reflect v0.36.1 completion.

Required guard expectations:

- src/contracts root must no longer be an oversized flat exception
- src/contracts group directories must be present
- public artifact path constants remain unchanged
- top-level src and test directory expectations remain stable
- filename rules remain enforced
- no reserved local-only wording is allowed in tracked source, test, GOAL.md, or STRUCTURE.md
- generated benchmark output may be excluded from wording scan if needed

Do not make the guard brittle against future planned v0.36.2 engine grouping.

6. Tests.

Move contract tests only if needed to mirror the new contract grouping.
Do not weaken any test.
Do not delete coverage.
Do not change fixtures only to make tests pass.
Do not change generated artifacts except through normal benchmark commands.

7. Keep file names clean.

New directories and files must be short, lowercase kebab-case, domain-neutral, and necessary.

Allowed new directories:

- src/contracts/base
- src/contracts/proof
- src/contracts/artifacts
- src/contracts/sidecar
- src/contracts/evaluation
- src/contracts/advisory
- matching test directories only if needed

Do not add files or content containing the reserved local-only wording.

8. Allowed changes.

Allowed:

- GOAL.md
- STRUCTURE.md
- src/contracts/**
- test/structure.test.ts
- test/contracts/** if needed
- source and test files whose imports must change because contract files moved

Not allowed:

- engine grouping
- runtime grouping
- adapter grouping
- core grouping
- benchmark layout cleanup beyond import updates
- public artifact rename
- product feature work
- new dependency
- heavy custom tool
- database, daemon, UI, server, or network service work

9. Verification.

Run all checks below and do not claim complete until every one passes:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

Then verify GitHub Actions:

gh workflow run CI --ref main
gh run watch
gh run list --limit 5
gh run view

If any local check fails, fix it and rerun the full local verification list.
If GitHub Actions fails, fix it, rerun the full local verification list, push, and rerun GitHub Actions.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only after every GOAL.md item is complete and all local checks pass.
Use a concise commit message for v0.36.1 contracts grouping cleanup.
