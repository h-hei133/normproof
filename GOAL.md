# Documentation Refresh Goal: Current Technical Solution Maps

Refresh the current technical solution documentation after v0.77 through v0.81.

This is documentation and test-lock work only.

This does not create a new feature version.

This does not change product behavior.

This does not change proof runtime behavior.

This does not change contract semantics.

This does not change adapter behavior.

This does not change benchmark behavior.

This does not implement Continuous Integration status pointer policy.

This does not execute commands beyond verification.

This does not scan real workspaces.

This does not read file bodies.

This does not validate real diffs.

This does not validate real command output.

This does not invoke Continuous Integration.

This does not write proof artifacts.

This does not close obligations.

This does not make metadata into proof evidence.

1. Purpose

Update the current technical solution docs so they accurately describe the project after v0.77, v0.78, v0.79, v0.80, and v0.81.

The docs should make the layered technical solution clear:

- proof truth surfaces
- sidecar proof kernel
- contracts
- project-development feedback metadata chain
- proof-owned handoff boundary
- deterministic diff evidence policy boundary
- verification command observation policy boundary
- runtime and adapter boundaries
- source-pack and proposal boundaries
- tests and benchmark baselines
- explicit not-implemented gaps
- safe next-use direction

This refresh should reduce drift between docs, capability map, structure notes, and tests.

2. Documents To Review And Update

Review current docs before editing.

At minimum, review:

- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/old-v0.49-direction-docs/00_docs_index.md

Update only what is stale or misleading.

Do not rewrite stable docs unnecessarily.

Keep wording precise and compact.

3. Current Facts To Capture

Ensure docs reflect:

- NormProof is a Norm Engineering Runtime.
- Current public implementation is a detachable sidecar proof kernel plus review benchmarks.
- The system checks whether host completion claims are supported by explicit evidence.
- The system does not perform the host task.
- verdict.json and ledger.json remain proof truth surfaces.
- report.md, run-trace.jsonl, context-bundle.json, norm-review-result.json, feedback-to-norm-proposal.json, and sidecar-result.json are not proof truth surfaces.
- RunInputs remains frozen to runId, taskText, taskAllowsMutation, and evidences.
- Public artifact paths remain unchanged.
- Software benchmark total remains 6/2/3/1.
- Cross-domain benchmark total remains 23/4/18/1.
- v0.77 read-only workspace inventory adapter contract is implemented as metadata-only boundary.
- v0.78 read-only workspace inventory adapter dry-run harness is implemented as metadata-only boundary.
- v0.79 proof-owned evidence pointer handoff contract, builder, and audit are implemented as metadata-only boundary.
- v0.80 deterministic diff evidence policy contract, readiness builder, and policy audit are implemented as metadata-only boundary.
- v0.80 handoff upstream consistency audit is implemented as metadata-only boundary.
- v0.81 verification command observation policy contract, readiness builder, and policy audit are implemented as metadata-only boundary.

4. Boundaries To Preserve

Docs must clearly state:

- inventory metadata is not proof evidence.
- harness metadata is not proof evidence.
- handoff metadata is not proof evidence.
- diff policy metadata is not proof evidence.
- command observation metadata is not proof evidence.
- metadata verifier output is not proof evidence.
- metadata cannot validate real diff.
- metadata cannot execute command.
- metadata cannot validate command output.
- metadata cannot write ledger.
- metadata cannot close obligations.
- metadata cannot finalize completion.
- command observation policy does not execute commands.
- deterministic diff evidence policy does not parse or validate real diff content.
- proof-owned handoff does not bind evidence.
- read-only inventory contract does not scan directories or read file bodies.
- project-development feedback chain is not production active runtime loop.

5. Not Implemented List

Keep these clearly listed as not implemented:

- production host resume runtime integration
- proof-runtime controlled scaffold verifier
- production active runtime loop
- real command execution adapter
- real file scanning adapter
- real file reading adapter
- real diff validation adapter
- real Continuous Integration invocation
- feedback metadata as proof evidence
- controlled scaffold metadata as proof evidence
- source-pack metadata as proof evidence
- alignment metadata as proof evidence
- dogfood v2 metadata as proof evidence
- context budget metadata as proof evidence
- metadata verifier output as proof evidence
- metadata verifier completion finalization
- full database-development source pack
- full academic-research source pack
- full reverse-research source pack

6. Technical Solution Layers

Make the layered map easier to use.

The docs should distinguish:

- contract-level surfaces
- metadata-only surfaces
- test-harness surfaces
- source-pack surfaces
- proposal-only surfaces
- proof-runtime surfaces
- adapter surfaces
- policy surfaces
- documentation locks

Avoid mixing metadata-only planning surfaces with proof-runtime behavior.

Avoid saying a metadata chain implements real adapter behavior.

Avoid saying a policy contract implements real execution.

7. Next Direction

Update next direction consistently.

The next technical direction after the current v0.72 through v0.81 metadata chain should be:

Continuous Integration status pointer policy contract

Make clear:

- this is not real Continuous Integration invocation
- this is not command execution
- this is not proof evidence binding
- this is not ledger writing
- this is not obligation closure
- this should reuse v0.81 command observation readiness metadata as compact status-readiness metadata

8. Tests

Update focused documentation tests so they lock the refreshed docs.

At minimum, update existing tests under:

- test/contracts/current-implementation-system-map.test.ts
- test/contracts/project-development-feedback-capability-map.test.ts
- test/core/architecture-boundaries.test.ts only if needed

Tests should prove:

- current system map includes v0.72 through v0.81 metadata chain
- v0.77 through v0.81 capabilities are documented with correct boundaries
- next direction is Continuous Integration status pointer policy contract
- real command execution adapter remains not implemented
- real file scanning adapter remains not implemented
- real file reading adapter remains not implemented
- real diff validation adapter remains not implemented
- real Continuous Integration invocation remains not implemented
- metadata as proof evidence remains not implemented
- metadata verifier completion finalization remains not implemented
- proof truth surfaces remain verdict.json and ledger.json
- public artifact paths remain stable
- benchmark totals remain 6/2/3/1 and 23/4/18/1
- docs do not claim command execution is implemented
- docs do not claim command output validation is implemented
- docs do not claim real diff validation is implemented
- docs do not claim Continuous Integration invocation is implemented
- docs do not claim proof evidence binding is implemented
- docs do not claim ledger writing is implemented
- docs do not claim obligation closure is implemented
- new and edited docs do not contain user specified reserved terms

9. Structure Rules

Keep documentation structure clean.

Prefer updating existing docs over adding new files.

Only add a new doc if it removes duplication and has a clear owner.

Do not add a new version milestone.

Do not change source contracts unless a doc test needs a stable exported name already present.

Do not change product code.

Do not change runtime code.

Do not change adapter code.

Do not change proof kernel code.

Do not change benchmark fixtures.

Do not add large dependencies.

Do not add duplicate owners for the same concept.

Do not introduce user specified reserved terms in file names or file contents.

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

11. Commit

Commit only after all required documentation updates and tests are complete and all verification commands pass.

Use a concise documentation refresh commit message.
