# Durable Projection and Typed Boundary Consolidation

## Objective

Complete the Supervisor structure cleanup by closing the typed command boundary, deriving durable session state from one canonical repair-control snapshot, removing repeated completion-store scans, and replacing rigid file inventories with responsibility-based guards.

Preserve all command behavior, durable records, public output, safety semantics, proof authority, and benchmark meaning.

## Typed Repair-Control Boundary

Keep CLI grammar ownership inside the Supervisor command model.

Requirements:

- remove operationControlInput and all typed-operation conversion back into ControlInputClass;
- make manual repair-control action, controlled execution, and bounded advancement consume typed inputs directly;
- remove command-name and argument-count parsing from repair-control action, execution, and driver modules;
- retain runtime validation of durable state, bindings, policy, readiness, ownership, and execution prerequisites;
- preserve every existing malformed-command message at the command-model boundary;
- represent missing action output as an explicit discriminated state rather than an absent unrelated field;
- keep one typed operation paired with one matching typed result.

Do not create a general command framework or duplicate runtime operations.

## Canonical Durable Snapshot

Build one canonical repair-control snapshot for each durable projection.

The snapshot must contain the restored loop state, committed history required by projection, canonical readiness inputs, and the information needed to validate completion-claim bindings.

Derive from that snapshot:

- repair-control projection fields;
- readiness and required canonical identity;
- active round and stop state;
- current completion candidate identity;
- completion-claim selection.

Requirements:

- restore repair-control durable state once per projection;
- derive readiness without a second durable restoration;
- scan and load completion-claim records once per projection;
- validate completion records against the same restored history;
- select the current completion claim through a pure function with no file access;
- keep completion candidate and record ambiguity fail closed;
- preserve snapshot-change detection where separate external stores must still be observed;
- keep process-record validation and proofArtifactsWritten false.

Do not weaken binding checks or accept partially observed state.

## Completion Intake Safety

Completion intake must retain independent write-time safety.

Preserve:

- candidate validation before storage;
- exact canonical reuse and conflict handling;
- exclusive claim and metadata writes;
- post-write record validation;
- final candidate revalidation after storage;
- mutationPerformed reporting when storage occurred before a later failure.

Projection reuse must not turn write-time validation into stale cached acceptance.

## Module Responsibilities

Keep files grouped by stable responsibility.

Suggested ownership:

- agent-completion candidate binding and pure selection;
- completion record loading and validation;
- completion storage;
- durable snapshot construction;
- durable projection mapping;
- typed repair-control action, execution, and bounded coordination.

Split large files only where the extracted module owns a complete responsibility. Avoid one-function wrappers, mirrored directory trees, generic stores, and broad utility modules.

Preserve existing public imports through narrow entry files when needed.

## Repository Guards

Replace exact source-file inventories that prevent legitimate decomposition.

Guards must enforce:

- stable public entry modules;
- dependency direction;
- adapter and runtime authority boundaries;
- process-record and proof-artifact separation;
- bounded directory width;
- prohibited internal imports;
- no proof writers in Supervisor or process-record modules.

Do not freeze exact private filenames when responsibility and dependency checks provide the intended protection.

Benchmark output inventories and public artifact names remain exact where they are contractual.

## Documentation

Finish the active documentation cleanup by replacing stale text rather than adding competing statements.

Requirements:

- remove the unqualified statement that intents are not executed;
- state that repair-control runtime does not execute intents by itself and typed Supervisor controls may execute one exact intent;
- rewrite the restoration description to include repair-result, reconciliation, and completion-claim records;
- distinguish the current internal Supervisor entry from the future stable command direction in STRUCTURE.md;
- describe the canonical durable snapshot and pure readiness and completion selection flow;
- strengthen the centralized capability test to reject stale contradictory wording;
- keep package and document-specific tests limited to their own ownership.

Evidence admission, proof evaluation, verdict, ledger, final proof summary, and the public stable entry remain outside this task.

## Compatibility Boundaries

Do not change:

- command names, arguments, public fields, messages, or established reason meanings;
- ownership confirmation, serialized execution, quarantine, shutdown, or recovery;
- one-action, one-generation, advancement ceiling, or stop conditions;
- process-record schemas, identities, paths, ordering, or persistence;
- CompletionClaim or RepairResult contracts;
- repair-control policy, states, transitions, counters, committed heads, or settlement;
- session status keys;
- proof authority or proof artifact writers;
- dependencies, scripts, or benchmark baselines.

Do not begin evidence admission, proof handoff, verdict, ledger, or final proof work.

GOAL.md is the active task source and must be committed with the implementation.

## Tests

Add focused tests that prove:

- typed operations are never converted back into raw command input;
- repair-control modules do not parse CLI command strings;
- every operation has one matching completed or missing result;
- existing malformed-command output remains unchanged;
- one durable projection performs one repair-control restoration;
- readiness derives from the restored snapshot without additional file observation;
- completion records are loaded once and current selection performs no file access;
- invalid, partial, stale, changed, and ambiguous durable state remains fail closed;
- completion intake still revalidates before and after storage;
- status and mutation finalization consume the same canonical projection flow;
- guards allow responsible decomposition while preserving authority boundaries;
- stale documentation statements are rejected.

## Validation

Run focused typed-boundary, durable snapshot, completion intake, projection, guard, documentation, and Supervisor tests.

Then run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Inspect the final diff for repeated command parsing, repeated repair-control restoration, repeated completion scans, hidden file access in pure selection, weakened fail-closed behavior, rigid private inventories, dependency inversion, and proof authority changes.

After all checks pass, commit and push, inspect GitHub Actions, and report the commit, run identifier, final typed flow, snapshot flow, module changes, validation results, and remaining risks.
