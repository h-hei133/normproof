# v0.36.2 Goal: Engine Grouping Cleanup

Purpose:

Group src/engine by stable responsibility and remove the engine flat-directory pileup.
Also fix the v0.36.1 reserved wording guard gap.
This is a cleanup-only version.

Base:

Use STRUCTURE.md as the cleanup baseline.
Update STRUCTURE.md only where v0.36.2 completion state must be recorded.

Core rule:

Move and regroup engine files only.
Do not change runtime semantics.
Do not change proof truth.
Do not change artifact truth.
Do not change benchmark truth.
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

1. Create engine groups.

Regroup src/engine into stable subdirectories.

Required target groups:

- src/engine/task
- src/engine/gates
- src/engine/artifacts
- src/engine/proof
- src/engine/audit
- src/engine/evaluation
- src/engine/advisory

Suggested ownership:

task:
- Task Intermediate Representation builder and directly related task-shaping logic

gates:
- Gate Engine and gate evaluation logic

artifacts:
- Artifact Requirement Compiler
- NormReviewResult builder

proof:
- norm engine
- compiled obligations
- closure logic

audit:
- Audit Replay

evaluation:
- Benchmark Metrics builder

advisory:
- Feedback-to-Norm Proposal builder

2. Keep imports explicit.

Update all affected imports in source and tests.

Rules:

- no compatibility shim files unless absolutely necessary
- no duplicate long-lived wrappers
- no broad aliasing layer
- no circular engine imports
- no hidden ownership through wildcard chains
- prefer direct grouped imports in internal source
- if an engine barrel is added, it must be tiny, explicit, and stable

3. Preserve behavior exactly.

Moving files must not change:

- exported type names
- exported function names
- builder outputs
- validation behavior
- proof closure behavior
- gate status behavior
- task IR output
- artifact requirement output
- NormReviewResult output
- Audit Replay output
- Benchmark Metrics output
- Feedback-to-Norm Proposal output
- serialized JSON field names
- required fields
- optional fields
- enum values
- status values
- compactness rules
- raw-content rejection rules

4. Update tests only for imports and structure.

Move or update tests only where needed to follow the new engine grouping.

Rules:

- do not weaken tests
- do not delete coverage
- do not change fixtures only to make tests pass
- do not change generated artifacts except through normal benchmark commands
- keep benchmark totals unchanged

5. Update structure guards.

Update test/structure.test.ts and STRUCTURE.md to reflect v0.36.2 completion.

Required guard expectations:

- src/engine root must no longer be an oversized flat exception
- src/engine group directories must be present
- src/contracts grouping must remain locked
- public artifact path constants remain unchanged
- top-level src and test directory expectations remain stable
- filename rules remain enforced
- reserved wording scan must cover all user-specified reserved wording using code-point construction so the reserved wording itself is never written literally in files
- generated benchmark output may be excluded from wording scan if needed

Reserved wording guard requirement:

- cover code points 114,111,117,116,101
- cover code points 21442,32771
- cover code points 23398,20064
- cover code points 20854,20182,20179,24211,21517

Do not write the decoded reserved wording in any file.

6. Update STRUCTURE.md.

Record v0.36.2 completion state.

STRUCTURE.md must state:

- src/engine is grouped by stable responsibility
- engine root contains only necessary stable entry files if any
- v0.36.1 contracts grouping remains complete
- v0.36.3 will clean runtime, adapters, and core boundaries
- v0.36.4 will align tests, benchmark, exports, names, and final structure lock

7. Keep file names clean.

New directories and files must be short, lowercase kebab-case, domain-neutral, and necessary.

Allowed new directories:

- src/engine/task
- src/engine/gates
- src/engine/artifacts
- src/engine/proof
- src/engine/audit
- src/engine/evaluation
- src/engine/advisory
- matching test directories only if needed

Do not add files or content containing the user-specified reserved wording.

8. Allowed changes.

Allowed:

- GOAL.md
- STRUCTURE.md
- src/engine/**
- test/structure.test.ts
- test/engine/** if needed
- source and test files whose imports must change because engine files moved

Allowed only for import updates:

- src/adapters/**
- src/runtime/**
- src/core/**
- src/manifest/**
- src/policy/**
- src/legacy/**
- src/utils/**
- test/**

Not allowed:

- contracts regrouping beyond import path updates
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
Use a concise commit message for v0.36.2 engine grouping cleanup.
