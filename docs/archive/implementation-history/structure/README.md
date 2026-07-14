# Structure history

This record preserves completed structure work. It explains earlier decisions but does not define
current behavior, proof truth, or active product planning.

## v0.66 Controlled Scaffold Structure Cleanup

v0.66 controlled scaffold structure cleanup is complete.

The controlled scaffold structure target keeps contracts responsible for stable DTO shapes and version constants, policy responsible for resume projection decisions, runtime responsible for in-memory orchestration, adapters responsible for host-facing packaging, and fixtures as thin data builders. The completed cleanup preserved behavior, public artifact names, benchmark totals, and proof-surface exclusions.

Completed v0.66 cleanup order:

1. `v0.66.0 structure inventory and boundary plan`.
2. `v0.66.1 contract shape extraction`.
3. `v0.66.2 adapter import boundary cleanup`.
4. `v0.66.3 runtime adapter exception removal`.
5. `v0.66.4 controlled scaffold test fixture consolidation`.
6. `v0.66.5 final structure lock`.

Runtime no longer imports adapters after the historical cleanup. Software benchmark totals remain 6/2/3/1 and cross-domain totals remain 23/4/18/1.

## v0.36 grouping history

The completed grouping history records contracts, engine, runtime/adapters/core boundaries, tests,
benchmarks, exports, names, and final structure locks. It is retained to explain current directory
ownership and must not be used as permission to change proof or artifact truth.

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
