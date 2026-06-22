Project Milestone: v0.18 - Runtime Flow Split and Adapter Slimming

1. Purpose

v0.17.2 made evidence binding strict and host-neutral.

v0.18 is a mandatory project structure cleanup milestone.

The goal is to make the project tree cleaner by moving check-run flow control out of the pi-shadow adapter and into a runtime layer.

Adapters must become thin host and filesystem normalization layers.

Runtime must own the end-to-end check-run flow.

Core, engine, manifest, policy, and contracts must keep their current ownership boundaries.

This is not optional polish.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- src/runtime exists
- check-run flow control lives in src/runtime
- pi-shadow adapter file no longer owns the full check-run flow
- pi-shadow adapter keeps filesystem reading, run directory normalization, and CLI entrypoint behavior only
- runtime flow calls manifest loading, norm profile loading, compiled evaluation, ledger creation, enforcement, summary creation, report creation, and artifact writing
- adapter does not decide terminal proof truth
- runtime does not contain host-specific filesystem scanning logic beyond calling adapter-provided functions
- public behavior of the check-run command remains compatible
- artifact file set remains unchanged
- architecture boundary tests protect runtime ownership
- all required checks pass

3. Target Structure

Create a clear runtime layer.

Required new structure:

- src/runtime/check-run.ts
- test/runtime/check-run-flow.test.ts

Allowed adapter structure:

- src/adapters/pi-shadow/check-run.ts

The adapter file may keep:

- CLI argument parsing
- filesystem-backed evidence reader
- run directory path handling
- file read and file write helpers when they are adapter-specific
- command line main function
- thin call into runtime check-run flow

The adapter file must not keep:

- compiled norm evaluation flow
- proof ledger creation flow
- enforcement decision flow
- open obligation summary creation flow
- report assembly flow
- direct control over terminal proof semantics

4. Runtime Ownership

src/runtime/check-run.ts must own the check-run flow.

It may call:

- manifest parsing and profile loading
- norm profile compilation
- compiled run evaluation
- evidence registry and proof ledger creation through public APIs
- enforcement policy
- open obligation summary
- report formatter
- adapter-provided reader and artifact writer functions

It must not:

- scan arbitrary host state itself
- invent evidence pointer rules
- parse host-specific output directly
- decide proof semantics outside core, engine, and policy
- duplicate adapter filesystem logic

5. Adapter Ownership

The pi-shadow adapter must become thin.

It may:

- parse CLI arguments
- build adapter-specific filesystem paths
- read and write files
- expose filesystem evidence reader
- provide artifact writer dependencies to runtime
- call the runtime check-run function
- print verdict JSON
- set process exit code based on enforcement result

It must not:

- own the full check-run flow
- duplicate runtime flow steps
- make terminal proof decisions
- own norm profile compilation
- own ledger construction
- own enforcement policy logic

6. Public Compatibility

The existing command behavior must remain compatible.

The following artifact set must remain unchanged:

- verdict.json
- ledger.json
- enforcement.json
- open-obligations-summary.json
- report.md
- evidence/run-trace.jsonl

The return shape used by tests must remain compatible.

Existing fixtures must continue to pass unless their content changes only because paths or timestamps already vary in existing fixture regeneration behavior.

Do not change terminal verdict semantics.

Do not change RunInputs.

Do not change evidence pointer rules.

7. Runtime API Contract

Expose a narrow runtime function from src/runtime/check-run.ts.

The runtime function must accept explicit dependencies instead of importing pi-shadow filesystem details.

The runtime input should include only what the flow needs, such as:

- run directory
- mutation allowance
- enforcement mode
- evidence reader
- artifact writer or artifact write callbacks
- logger or trace writer if needed

The exact type may be chosen during implementation, but it must remain narrow.

Do not pass adapter-local state blobs through runtime.

Do not hide filesystem access behind broad untyped objects.

8. Architecture Boundary Tests

Add or update architecture boundary tests.

Required checks:

- src/runtime may import core, engine, manifest, policy, contracts, and adapters only through explicit adapter public surfaces when needed
- src/adapters may import src/runtime
- src/core must not import src/runtime
- src/engine must not import src/runtime
- src/manifest must not import src/runtime
- src/contracts must not import src/runtime
- src/policy must not import src/adapters
- src/runtime must not import adapter CLI main functions
- pi-shadow adapter check-run file must not directly import norm-engine
- pi-shadow adapter check-run file must not directly import proof-ledger
- pi-shadow adapter check-run file must not directly import enforcement policy

These tests must fail if ownership is violated.

9. Tests Required

Add or update tests proving:

- runtime check-run flow produces the same artifact set
- runtime check-run flow returns verdict, ledger, enforcement, and open obligation summary
- pi-shadow adapter delegates flow execution to runtime
- pi-shadow adapter keeps filesystem reader containment behavior
- pi-shadow adapter file no longer imports norm-engine directly
- pi-shadow adapter file no longer imports proof-ledger directly
- pi-shadow adapter file no longer imports enforcement policy directly
- runtime does not import adapter CLI main behavior
- architecture boundary tests protect src/runtime ownership
- existing fixture tests still pass
- terminal verdict semantics remain unchanged

These tests are required.

10. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add per-evidence authority maps.

Do not add broad domain rule systems.

Do not add files or content containing the user specified banned terms.

11. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

12. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.18 runtime flow split and adapter slimming.
