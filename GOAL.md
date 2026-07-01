# v0.36.3 Goal: Runtime Adapter Core Boundary Cleanup

Purpose:

Clean runtime, adapters, and core boundaries after contracts and engine grouping.
Keep this cleanup small, strict, and behavior-preserving.

Core rule:

Do not change product behavior.
Do not add product features.
Do not rename public artifacts.
Do not change proof, artifact, or benchmark truth.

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

1. Clean runtime boundary.

Runtime must remain run orchestration.

Allowed:

- split runtime helpers only when it reduces mixed responsibility
- move runtime-only helpers within src/runtime
- update imports
- add small boundary tests

Required:

- runtime must not import adapters
- runtime must not decide host-specific file policy
- runtime must not own CLI behavior
- runtime must not become a dumping area for artifact-specific builders already owned by engine or contracts

2. Clean adapter boundary.

Adapters must remain external entry and file or CLI glue.

Allowed:

- keep adapter-owned file reading, command execution, CLI handling, and host glue in adapters
- update imports after previous grouping
- simplify adapter imports when they point through stable runtime or contract surfaces

Required:

- adapters must not decide proof truth
- adapters must not close obligations
- adapters must not compute verdict semantics directly
- adapters must not bypass runtime to call proof internals when a stable runtime path exists

3. Clean core boundary.

Core must remain host-agnostic proof state and proof mechanics.

Allowed:

- move core-only helpers within src/core if needed
- add boundary tests
- update imports

Required:

- core must not import runtime, adapters, benchmark, manifest, or policy
- core must not know sidecar file paths
- core must not know CLI behavior
- core must not know benchmark generated output
- core must not depend on engine grouping internals

4. Address known structure leftovers.

Resolve or explicitly document any remaining flat-directory exception.

Required:

- review src/engine/proof flat exception
- if safe, split it into a small stable subdirectory without behavior change
- if not safe, keep it documented in STRUCTURE.md with a clear reason and planned owner
- do not perform broad engine regrouping in this version

5. Update structure guards.

Required:

- keep contracts grouping locked
- keep engine grouping locked
- keep public artifact path constants locked
- keep reserved wording scan using code-point construction
- add or tighten boundary checks for runtime, adapters, and core
- keep top-level src and test directory expectations stable
- avoid brittle checks that block v0.36.4 test and benchmark cleanup

6. Update STRUCTURE.md.

Record v0.36.3 completion state.

Required:

- runtime role is orchestration
- adapters role is external entry and file or CLI glue
- core role is host-agnostic proof state and proof mechanics
- v0.36.1 contracts grouping remains complete
- v0.36.2 engine grouping remains complete
- v0.36.4 remains tests, benchmark, exports, names, and final structure lock

7. Allowed changes.

Allowed:

- GOAL.md
- STRUCTURE.md
- src/runtime/**
- src/adapters/**
- src/core/**
- test/runtime/**
- test/adapters/**
- test/core/**
- test/structure.test.ts
- import updates in affected source and tests
- src/engine/proof/** only if resolving the documented flat exception safely

Not allowed:

- contracts regrouping beyond import updates
- engine regrouping beyond the documented proof exception
- benchmark layout cleanup beyond import updates
- public artifact rename
- product feature work
- new dependency
- heavy custom tool
- database, daemon, UI, server, or network service work
- files or content containing reserved wording

8. Verification.

Run all checks before completion:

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
Use a concise commit message for v0.36.3 runtime adapter core boundary cleanup.
