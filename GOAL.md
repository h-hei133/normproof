Project Milestone: v0.18.1 - Contract Purity and Runtime Debt Burn Down

1. Purpose

v0.18 created the runtime layer and slimmed the pi-shadow adapter.

v0.18.1 must pay down the remaining structural debt in one pass.

This is a mandatory cleanup milestone.

Do not add product capability.

Do not change proof semantics.

The goal is to make contracts pure, runtime safe, adapter evidence handling honest, trace output safe, and tests strong enough to prevent regression.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- contracts no longer depend on core, policy, runtime, or adapters
- runtime uses the artifact contract helper instead of hand-written schema metadata
- schema contract status mirrors real validation results
- trace output contains no raw evidence content, command output, final answer text, report body, secrets, or large strings
- trace includes a completion event before it is written
- adapter no longer uses Promise.withResolvers
- adapter does not silently hide evidence scan errors
- evidence registry presence is based on evidence pointers, not parsed in-memory objects
- run metadata and repair plan parsing happen once per runtime flow
- report formatter has no dead commented code
- adapter integration test calls writeRunArtifacts against a real temp run directory
- architecture tests include negative samples for important boundary rules
- legacy fallback has explicit boundary tests
- all required checks pass

3. Contracts Purity

src/contracts must be a lower-level contract layer.

It must not import from:

- src/core
- src/policy
- src/runtime
- src/adapters

If shared output shapes are needed, define contract DTO types inside src/contracts.

Core, policy, and runtime may use contract DTO types.

Contracts must not depend on product implementation modules.

Add architecture tests to enforce this.

4. Runtime Artifact Contract

Runtime must use createArtifactContractMetadata from the contracts layer.

Do not hand-write schema id, schema version, or pass status inside runtime.

If validation fails, schemaContracts must show failure.

Add tests for passing and failing validation metadata.

5. Trace Safety

Trace must be bounded and safe.

Trace must not contain:

- raw evidence text
- host final answer text
- command output
- full report body
- secrets
- tokens
- large arbitrary strings

Trace may contain small booleans, counts, ids, statuses, and validation outcomes.

Write the completion event before writing run-trace.jsonl.

Add tests proving trace contains completion status and does not contain raw command text or final answer text.

6. Adapter Evidence Integrity

The pi-shadow adapter must preserve evidence scan errors.

Do not silently hide unreadable evidence files or unreadable evidence directories.

Use pointer error fields or a clear adapter-level diagnostic item.

Remove Promise.withResolvers and use a compatible timeout helper.

Add tests for unreadable scan behavior and path containment.

7. Evidence Registry Presence

Evidence registry presence must come from evidence pointers.

task_manifest must not become present only because a parsed manifest object exists.

run_metadata must not become present only because parsed metadata exists.

Remove unused registry options if they are no longer needed.

Add tests for this behavior.

8. Runtime Parse Once

Runtime must parse run metadata once.

Runtime must parse repair plan once.

Parsed values and validation errors must be reused by summary and report creation.

Do not parse the same JSON text multiple times in the same flow.

9. Report Cleanup

Report formatting must remain a human projection.

Report must not become a proof source.

Remove dead commented code.

Keep key sections for verdict, manifest, enforcement, summary, ledger, proof gaps, artifact contract, obligations, evidence, and next action.

10. Tests Required

Add or update tests proving:

- contracts do not import core, policy, runtime, or adapters
- runtime contract metadata comes from the contract helper
- failed validation appears as failed metadata
- trace contains completion event
- trace omits raw command text and final answer text
- adapter writeRunArtifacts works against a temp run directory and writes all expected artifacts
- adapter scan errors are preserved
- registry presence is pointer-based
- runtime parses run metadata and repair plan once
- legacy fallback only runs when no manifest is present
- architecture negative samples catch forbidden imports
- existing fixture tests still pass

11. Scope Limits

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

12. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

13. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.18.1 contract purity and runtime debt burn down.
