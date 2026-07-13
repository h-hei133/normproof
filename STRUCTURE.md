# NormProof Structure Baseline

This document owns repository structure, directory purpose, dependency direction, public artifact
names, and stable cleanup rules. It does not authorize runtime, proof, artifact, or benchmark
behavior changes. The original structure baseline is preserved for compatibility tests.

v0.36 cleanup line is complete.
No source flat exception remains.

## Directory Purpose

- `src/contracts`: shared data contracts, artifact paths, validators, parsers, and DTO shapes.
- `src/core`: host-agnostic proof state, evidence binding, proof gaps, ledgers, verdicts, and summaries.
- `src/engine`: obligation evaluation, norm execution, gates, Task IR, artifact requirements, review, audit, and advisory builders.
- `src/runtime`: orchestration and validated process-record stores.
- `src/runtime/agent-task`: task packet construction and non-proof task record storage.
- `src/runtime/repair-control`: internal bounded repair policy, semantic identities, pure transitions, committed heads, canonical binding, exact measurements, loop-scoped storage admission, complete initialization and transition commits, and replay restoration of non-proof process records. `store.ts` exposes only complete initialization, generation-bound transition commit, and restoration; `admission.ts`, `layout.ts`, `settlement.ts`, `commit.ts`, `binding.ts`, `measurements.ts`, and `restoration.ts` retain their focused internal responsibilities.
- `src/adapters`: filesystem, CLI, process, workspace, capture, and host glue; adapters never decide proof truth.
- `src/manifest`: task manifest and profile loading.
- `src/policy`: enforcement and repair/resume policy decisions.
- `src/legacy`: compatibility-only code.
- `src/utils`: narrow domain-neutral helpers.

Tests mirror ownership: `test/contracts`, `test/core`, `test/engine`, `test/runtime`,
`test/adapters`, `test/policy`, `test/manifest`, `test/benchmark`, `test/fixtures`,
`test/legacy`, and `test/utils` contain executable contracts and regression protection.

## Dependency Direction

- `contracts` may depend only on contracts and domain-neutral utilities.
- `core` may depend on contracts and utilities; it must not depend on runtime, adapters, or benchmark code.
- `manifest` may depend on contracts and utilities.
- `engine` may depend on contracts, core, manifest, and utilities; it must not depend on runtime or adapters.
- `policy` may depend on contracts, core, and utilities; it must not depend on adapters.
- `runtime` composes contracts, core, engine, manifest, policy, and utilities.
- `adapters` own external state and may call runtime, contracts, and safe utilities.
- Utilities must not import product-semantic layers.
- Test helpers must not become hidden product owners.

## Public Artifact Names

These names are stable contract names:

- `verdict.json`
- `ledger.json`
- `enforcement.json`
- `open-obligations-summary.json`
- `report.md`
- `evidence/run-trace.jsonl`
- `context-bundle.json`
- `norm-review-result.json`
- `feedback-to-norm-proposal.json`
- `sidecar-result.json`
- `evidence/verification-runs.json`
- `repair-plan.json`
- `test/benchmark/summary.json`
- `test/benchmark/report.md`
- `test/benchmark/cross-domain/summary.json`
- `test/benchmark/cross-domain/report.md`

Public artifact names must not be renamed by structure cleanup.

## Documentation Ownership

`NER_ARCHITECTURE.md` is the concise long-term model. The current implementation map records
implemented ownership and current boundaries. The v2 plan at
`docs/architecture/normproof-v2-plan/` owns the compact product line; it describes the
terminal-first proof sidecar and agent supervisor and stable entry `np attach <agent-cli>`.
The internal supervisor runbook owns operator usage. The project-development
capability map is compatibility detail; research and completed plans are under `docs/research/`
and `docs/archive/`.

## Stable Structure Rules

- New source and test files use short lowercase kebab-case names.
- Keep responsibilities grouped by stable ownership, not temporary mechanics.
- Keep public artifact names and exports stable.
- Keep source directories focused and avoid new top-level layers without a documented ownership reason.
- Structure cleanup must not change runtime behavior, proof semantics, artifact semantics, benchmark totals, or generated meaning.
- Tests should mirror source ownership and preserve negative boundary coverage.

## Preserved structure history

The following completed structure locks remain historical compatibility records, not active product
roadmaps:

## v0.66 Controlled Scaffold Structure Cleanup

v0.66 controlled scaffold structure cleanup is complete.

The controlled scaffold structure target keeps contracts responsible for stable DTO shapes and version constants, policy responsible for resume projection decisions, runtime responsible for in-memory orchestration, adapters responsible for host-facing packaging, and fixtures as thin data builders. The completed cleanup preserved behavior, public artifact names, benchmark totals, and
proof-surface exclusions.

Completed v0.66 cleanup order:

1. `v0.66.0 structure inventory and boundary plan`.
2. `v0.66.1 contract shape extraction`.
3. `v0.66.2 adapter import boundary cleanup`.
4. `v0.66.3 runtime adapter exception removal`.
5. `v0.66.4 controlled scaffold test fixture consolidation`.
6. `v0.66.5 final structure lock`.

Runtime no longer imports adapters after the historical cleanup. Software benchmark totals remain 6/2/3/1 and cross-domain totals remain 23/4/18/1.

### v0.36 grouping history

The completed grouping history records contracts, engine, runtime/adapters/core boundaries, tests,
benchmarks, exports, names, and final structure locks. It is retained to explain current directory
ownership and must not be used as permission to change proof or artifact truth.

## Current Structure Inventory

| Area | Current ownership | Boundary |
| --- | --- | --- |
| `src/contracts` | grouped stable DTO and validator domains | no runtime or adapter imports |
| `src/core` | proof state and accounting | no host-specific policy or filesystem logic |
| `src/engine` | obligations, gates, and norm execution | no runtime or adapter imports |
| `src/runtime` | orchestration and process records | no CLI or host-specific file policy |
| `src/adapters` | external state and command boundaries | no terminal proof decisions |
| `test/benchmark` | runners, cases, assertions, and baselines | totals and generated meanings stay locked |

## Final Ownership Lock

- `src/contracts`: shared contracts, artifact paths, validators, and DTO shape checks.
- `src/core`: host-agnostic proof state, evidence binding, proof gaps, ledgers, verdicts, and summaries.
- `src/engine`: obligation evaluation, norm execution, gates, Task IR, artifact requirements, review, audit, metrics, and proposals.
- `src/runtime`: orchestration across contracts, core, engine, manifest, policy, and utilities.
- `src/adapters`: filesystem, CLI, host, process, capture, and external-state glue.
- `src/manifest`: manifest and profile loading.
- `src/policy`: enforcement and repair policy decisions.
- `src/legacy`: compatibility only.
- `src/utils`: narrow helpers with no product semantics.

## v0.36 Cleanup Boundaries

### v0.36.1 Contracts Grouping

`src/contracts` is grouped into stable responsibility directories: `base`, `proof`, `artifacts`,
`sidecar`, `evaluation`, `advisory`, and `norm-sources`. Preserve shapes, validators, public JSON,
RunInputs, sidecar contracts, artifact names, and context-bundle proof behavior.

### v0.36.2 Engine Grouping

`src/engine` is grouped into `task`, `gates`, `artifacts`, `proof`, `audit`, `evaluation`, and
`advisory`; proof closures live under `src/engine/proof/closures`. Preserve engine outputs,
closure semantics, gate status, Task IR, artifact requirements, review, replay, metrics, and proposals.

### v0.36.3 Runtime, Adapters, And Core Boundary Cleanup

Runtime remains orchestration, adapters remain external entry/filesystem/CLI glue, and core remains
host-agnostic proof logic. Core must not import runtime, adapters, benchmark code, manifest, policy,
or grouped engine internals. Adapters must not decide proof truth.

### v0.36.4 Tests, Benchmark, Exports, Names, And Final Structure Lock

Tests mirror stable source structure; benchmark runners, cases, generated outputs, and assertions
remain distinct; exports stay explicit; public filenames and benchmark totals remain unchanged.

## Forbidden Semantic Changes

Structure cleanup must not change RunInputs, sidecar contracts, verdict or ledger semantics, proof
gaps, closure rules, evidence registry/binding, norm packs, gate status, Task IR, artifact
requirements, context-bundle proof behavior, review results, trace behavior, replay behavior,
benchmark totals, or generated artifact meaning.
