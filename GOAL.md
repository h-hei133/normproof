# v0.36.0 Goal: Structure Cleanup Baseline

Purpose:

Start the v0.36 cleanup line by defining structure rules, cleanup order, and safety checks.
Do not perform large file moves in this version.

v0.36 cleanup plan:

- v0.36.0: structure rules and cleanup baseline
- v0.36.1: contracts grouping
- v0.36.2: engine grouping
- v0.36.3: runtime, adapters, and core boundary cleanup
- v0.36.4: tests, benchmark, exports, names, and final structure lock

Core rule:

v0.36 is cleanup only.
It must not add product features.
It must not change proof truth.
It must not change artifact truth.
It must not change benchmark truth.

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
- Task IR semantics
- Artifact Requirement Compiler semantics
- context bundle proof behavior
- NormReviewResult behavior
- Trace Store behavior
- Audit Replay behavior
- Benchmark Metrics behavior
- Feedback-to-Norm Proposal behavior
- benchmark verdict totals
- generated artifact meaning

1. Define clean structure rules.

Add a short structure baseline document.

Required file:

- STRUCTURE.md

STRUCTURE.md must define:

- directory purpose for src and test
- allowed responsibility for each top-level source directory
- dependency direction between layers
- public artifact names that must not be renamed
- internal source names that may be shortened later
- maximum preferred flat file count per directory
- rule for when a directory must be split
- rule that cleanup must not change runtime semantics
- rule that tests should mirror stable source structure
- rule that new files must be short, lowercase kebab-case, domain-neutral, and necessary

Preferred v0.36 target shape:

src:
- contracts
- core
- engine
- runtime
- adapters
- utils only when a helper is truly cross-layer and domain-neutral

test:
- contracts
- core
- engine
- runtime
- adapters
- benchmark
- fixtures

2. Create current structure inventory.

Add a compact inventory section in STRUCTURE.md.

It must list current notable flat areas:

- src/contracts
- src/engine
- test/engine
- test/runtime
- test/benchmark

For each listed area include:

- current issue
- cleanup risk
- planned v0.36 subversion
- allowed cleanup type
- forbidden cleanup type

Do not create generated inventory dumps.
Do not add bulky reports.
Do not add automated large tree output.

3. Define v0.36 subversion boundaries.

STRUCTURE.md must describe:

v0.36.1 contracts grouping:
- group contract files by stable domain
- keep contract shapes unchanged
- keep validators unchanged
- keep public artifact JSON unchanged

v0.36.2 engine grouping:
- group builders and engines by responsibility
- keep outputs unchanged
- keep proof and artifact semantics unchanged

v0.36.3 runtime, adapters, and core boundary cleanup:
- core must not depend on runtime, adapters, or benchmark
- runtime remains run orchestration
- adapters remain external entry and file or CLI glue
- adapters must not decide proof truth

v0.36.4 tests, benchmark, exports, names, and final structure lock:
- tests mirror stable source structure
- benchmark runner, cases, generated outputs, and assertions are distinct
- exports are explicit and limited
- internal names become shorter only when directory context preserves meaning

4. Add lightweight structure guard tests.

Add tests only if they are simple and low-risk.

Allowed guard checks:

- no forbidden development-only wording in tracked source and test files
- no new oversized flat directory in src without an allowed exception list
- public artifact filenames remain unchanged
- forbidden top-level source directories are not introduced

Do not add a heavy custom framework.
Do not add a new dependency.
Do not add a complex linter.
Do not scan generated benchmark output unless already tracked and required.

5. Keep file names clean.

Do not add new files unless needed.

Allowed new file:

- STRUCTURE.md

If a new test file is required, keep the name short and domain-neutral.

Do not add files or content containing the user-specified development-only wording.

6. Allowed files.

Keep changes focused in:

- GOAL.md
- STRUCTURE.md
- package.json only if adding a simple npm script is necessary
- test/structure.test.ts only if adding lightweight guard tests

Do not move contract files yet.
Do not move engine files yet.
Do not move runtime files yet.
Do not move adapter files yet.
Do not move core files yet.
Do not rename public artifacts.
Do not rename internal source files yet unless needed for a small guard test.

7. Verification.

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
Use a concise commit message for v0.36.0 structure cleanup baseline.
