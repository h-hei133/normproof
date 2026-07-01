# v0.36.4 Goal: Final Structure Lock

Purpose:

Finish the v0.36 cleanup line.
Remove remaining structure exceptions and lock the final layout.
Keep the change behavior-preserving.

Core rule:

No product features.
No public artifact renames.
No proof, artifact, benchmark, or runtime behavior changes.

Do not change:

- RunInputs
- sidecar contracts
- public artifact paths
- verdict semantics
- ledger semantics
- proof gap semantics
- closure rule semantics
- evidence registry semantics
- evidence binding semantics
- norm pack semantics
- Gate Engine semantics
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

1. Remove final source flat exception.

Clean src/adapters/pi-shadow.

Required:

- remove src/adapters/pi-shadow from flat-directory exceptions
- split files into stable small groups
- keep package scripts working
- keep CLI behavior unchanged
- keep adapter responsibility as external entry, file handling, command handling, and host glue
- do not move proof truth into adapters
- do not let adapters call proof internals when a stable runtime path exists

Allowed target groups:

- src/adapters/pi-shadow/cli
- src/adapters/pi-shadow/capture
- src/adapters/pi-shadow/check
- src/adapters/pi-shadow/fixtures
- src/adapters/pi-shadow/validation

Use fewer groups if cleaner.
Do not create empty groups.

2. Align tests with final structure.

Clean remaining flat test areas.

Required:

- regroup test/engine to mirror src/engine groups
- regroup test/runtime if needed
- regroup test/benchmark so runner, cases, generated outputs, and assertions are distinct
- keep all existing coverage
- do not weaken tests
- do not change fixtures only to pass tests
- do not change benchmark totals

Allowed target test groups:

- test/engine/task
- test/engine/gates
- test/engine/artifacts
- test/engine/proof
- test/engine/audit
- test/engine/evaluation
- test/engine/advisory
- test/runtime
- test/benchmark/runners
- test/benchmark/assertions
- test/benchmark/cases
- test/benchmark/generated

Use only groups that are useful.

3. Lock proof input compatibility.

Add a lightweight test that proves engine compiled obligation documents remain assignable to core proof input shape.

Required:

- no runtime behavior change
- no generated artifact change
- no new dependency
- no duplicate contract owner
- test must fail if engine compiled obligation shape drifts away from core proof input shape

4. Lock final structure guards.

Update test/structure.test.ts.

Required:

- no oversized flat source exceptions remain unless explicitly justified in STRUCTURE.md
- contracts grouping remains locked
- engine grouping remains locked
- engine proof closures grouping remains locked
- adapter grouping remains locked
- test grouping is locked where final groups exist
- public artifact paths remain locked
- reserved wording scan remains active by code-point construction
- top-level src and test directory expectations remain stable

5. Update STRUCTURE.md.

Record v0.36.4 completion.

Required:

- mark v0.36 cleanup line complete
- list final src ownership
- list final test ownership
- state that no source flat exception remains unless explicitly justified
- state that future work must not re-flatten contracts, engine, adapter, or test groups
- state that future feature files must enter the correct stable group

6. Allowed changes.

Allowed:

- GOAL.md
- STRUCTURE.md
- src/adapters/pi-shadow/**
- test/**
- import updates in affected source and tests
- package.json only if script paths must change

Not allowed:

- contracts regrouping beyond import updates
- engine regrouping beyond import updates
- runtime regrouping beyond import updates
- core regrouping beyond import updates or the compatibility test
- public artifact rename
- product feature work
- new dependency
- heavy custom tool
- database, daemon, UI, server, or network service work
- files or content containing user-specified reserved wording

7. Verification.

Run before completion:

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

If any check fails, fix it and rerun the full local verification list.
Commit only after every item is complete and all checks pass.
Use a concise commit message for v0.36.4 final structure lock.
