# Supervisor Command Pipeline Cleanup

## Objective

Replace duplicated Supervisor command interpretation and optional result bags with one typed command pipeline. Separate read-only durable refresh from mutation finalization without changing behavior, durable records, public output, ownership, proof authority, or benchmark meaning.

This goal must produce production code changes. Adding tests alone does not complete the task.

## Typed Command Model

Create one focused command model inside the Supervisor adapter.

It must define every supported command as a closed discriminated operation and own:

- exact command and argument recognition;
- operation identity and typed arguments;
- read-only, run-mutating, and session-exit classification;
- supported-command display data;
- operation-specific result identity.

The processing flow must be:

user input
→ classify control input
→ parse one typed operation
→ reject malformed or unknown input
→ confirm ownership when required
→ execute one matching action
→ handle one matching result
→ refresh or finalize durable state
→ render output

Malformed input must be rejected before ownership checks, file access, durable observation, child writes, or mutation.

Supported-command output and mutation classification must derive from the same command model. Do not preserve parallel command lists.

## Action Execution and Results

Replace the optional ControlActionResults bag with one closed discriminated result type.

Requirements:

- one operation produces at most one matching result;
- TypeScript must enforce operation and result pairing;
- action execution must consume typed arguments rather than reinterpret raw argument arrays;
- command handling must not search unrelated optional fields;
- missing-result diagnostics remain operation-specific;
- existing runtime operations remain the execution authority;
- runtime public boundaries may retain defensive validation.

Do not create a repository-wide command framework or duplicate existing runtime behavior.

## Durable Refresh and Finalization

Separate the current combined finalizer into:

- read-only durable projection refresh;
- run-mutation finalization.

Status must use only the read-only refresh.

Mutation finalization must:

- apply approved live safety state;
- rebuild canonical durable projection once;
- preserve one-finalizer behavior;
- keep operation outcome separate from durable validation outcome;
- preserve fail-closed mutation blocking;
- preserve proofArtifactsWritten false.

Replace completion-specific finalizer flags with a narrow generic safe durable-failure message option.

Do not change durable projection loading or begin snapshot consolidation in this task.

## Ownership and Compatibility

Preserve:

- ownership confirmation before every valid run mutation;
- serialized control execution;
- child-input quarantine;
- shutdown and recovery behavior;
- one-action and one-generation limits;
- bounded advancement ceiling and stop conditions;
- command names, arguments, output fields, and reason meanings;
- session status keys;
- process-record schemas, identities, paths, and persistence;
- repair-control states, events, intents, transitions, policy, counters, sequence, and heads;
- CompletionClaim and RepairResult contracts;
- proof boundaries and proof writers;
- dependencies, scripts, and benchmark meaning.

Do not begin session restructuring, store restructuring, single-snapshot durable projection, evidence admission, proof handoff, verdict, ledger, or final proof work.

## File Structure

Use focused names and locations under the existing Supervisor adapter.

Keep command parsing, action execution, result handling, output, ownership classification, durable refresh, and mutation finalization clearly separated.

Avoid oversized registries, broad utility modules, pass-through wrappers, circular imports, duplicate parsers, and unnecessary facades.

Preserve stable entry points where compatibility requires them.

## Documentation

Complete the remaining active documentation work:

- document structured-input ownership in STRUCTURE.md;
- distinguish the current internal Supervisor entry from the future stable command direction;
- state that repair-control runtime does not execute intents by itself while explicit Supervisor controls may execute one exact intent;
- include repair-result, reconciliation, and completion-claim records in restoration descriptions;
- centralize cross-document current-capability consistency assertions in one documentation test;
- keep other documentation tests limited to their own document or package ownership.

Evidence admission, proof evaluation, verdict, ledger, final proof summary, and the public stable entry remain outside the Supervisor capability.

GOAL.md is the active task source and must be included in the final commit so the implementation and CI input remain reproducible.

## Tests

Add focused coverage for:

- every supported command and exact typed operation;
- malformed and unknown rejection ordering;
- read-only, mutating, and exit classification;
- supported-command text derived from the command model;
- one operation producing one matching result;
- operation-specific missing-result diagnostics;
- no ownership check, file access, child write, observation, or mutation for malformed commands;
- ownership confirmation before every valid mutation;
- status using read-only refresh;
- every mutation using mutation finalization once;
- durable-invalid, quarantine, shutdown, intake, reconciliation, manual advancement, controlled execution, and bounded advancement behavior remaining unchanged;
- documentation ownership and consistency.

Keep the recently added completion finalizer regression matrix, but do not treat it as completion of this goal.

## Validation

Run focused command, ownership, finalizer, Supervisor, documentation, and regression tests.

Then run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Inspect the final diff for duplicate command interpretation, parallel mutation lists, optional result bags, operation-specific finalizer flags, dependency inversion, proof authority changes, and unintended behavior changes.

After all checks pass, commit and push, inspect GitHub Actions, and report the commit, run identifier, final command flow, modified structure, compatibility evidence, validation results, and remaining risks.
