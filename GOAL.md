# Completion Claim Intake

## Objective

Add one explicit Supervisor command:

- /np intake completion <claim-file>

The command accepts one structured CompletionClaim as a canonical process record bound to the current completion candidate.

A completion claim is an agent claim only. It is not proof evidence, proof truth, evidence admission, a verdict, a ledger entry, or authorization to finalize the run.

## Structure

Add focused modules consistent with the existing repository layout:

- src/adapters/cli-supervisor/completion-claim/file-reader.ts
- src/runtime/agent-completion/claim-store.ts
- src/runtime/agent-completion/index.ts

Responsibilities:

- the adapter file reader owns bounded external file access and protocol validation;
- the runtime store owns canonical eligibility, binding, persistence, loading, reuse, conflict, and ambiguity checks;
- existing Supervisor files own command integration, session projection, output, ownership, serialization, and finalization.

Do not place claim intake in repair-control driver, controlled execution, repair-result storage, or the Proof Kernel.

Reuse existing containment, JSON validation, hashing, deterministic identity, record loading, durable projection, session update, and finalizer primitives. Do not create a generic intake framework or duplicate filesystem infrastructure.

## Command Contract

Support exactly:

- /np intake completion <claim-file>

The command accepts one safe relative file path and no other arguments.

Malformed forms must be rejected before file access, readiness observation, canonical loading, or durable mutation.

The command is run-mutating and must:

- require an attached configured run;
- confirm existing live ownership;
- execute inside the existing serialized Supervisor operation;
- never be forwarded to the child;
- respect durable-invalid and child-input quarantine restrictions;
- invoke the existing shared finalizer once after the result.

It must not call /np run, /np next, /np execute, /np approve, /np stop, or /np exit.

## Source File

Read the claim file using the same safety model as repair-result intake:

- relative path only;
- physical containment inside the workspace;
- regular non-symlink file;
- path-policy enforcement;
- bounded byte size;
- one bounded read;
- JSON parsing through validateCompletionClaim;
- source file hash derived from the exact bytes.

Reject missing, unreadable, oversized, malformed, policy-denied, escaping, symlinked, or replaced sources.

Do not expose the physical source path, raw bytes, summary, or source hash in command output.

## Canonical Eligibility

The runtime store must independently restore current durable truth. Do not rely on session-cached repair-control fields.

Intake is eligible only when:

- exactly one valid repair-control loop exists for the run;
- the current committed state is completion_candidate;
- the committed head, sequence, active round, Gate, and Gate decision bindings validate;
- the candidate Gate resolves to its canonical checkpoint;
- the claim runId matches the current run;
- no admission, recovery, ambiguity, or durable validation failure exists.

An absent loop, non-candidate state, changed candidate, invalid Gate binding, stale sequence, or ambiguous durable state must fail closed before claim storage.

The intake operation does not change repair-control state, sequence, counters, events, transitions, intents, or policy.

## Candidate Identity

Derive one deterministic completion-candidate identity from canonical durable fields, including:

- runId;
- loopId;
- committed sequence;
- round storage identity;
- round number;
- Gate ID;
- Gate decision ID;
- checkpoint ID.

Derive the stored claim record identity from this canonical candidate identity, not from the agent-supplied claimId.

Use existing deterministic hashing and compact identity conventions.

Revalidate the candidate immediately before persistence. A changed sequence, state, Gate, round, or checkpoint must fail closed.

## Canonical Records

Store one candidate-bound pair:

- completion-claim/<record-id>.json
- completion-claim/<record-id>.meta.json

The JSON record is the validated CompletionClaim.

The metadata must bind at least:

- record ID;
- payload claimId;
- runId;
- source session ID;
- source file hash;
- canonical claim hash;
- loopId;
- committed sequence;
- round storage ID;
- round number;
- Gate ID;
- Gate decision ID;
- checkpoint ID;
- received timestamp;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Use contained, validated, exclusive writes and confirmed rereads.

A partially written, invalid, mismatched, physically uncontained, or conflicting pair must fail closed.

Do not add another transaction, lock, head, state machine, recovery mechanism, or mutable index.

## Loading and Durable Projection

Provide one stable runtime loader for completion-claim records.

The loader must:

- validate every JSON and metadata pair;
- verify canonical hashes and cross-record bindings;
- reject orphaned or partial files;
- reject duplicate record identities;
- reject more than one claim bound to the same completion candidate;
- reject reuse of one payload claimId across different candidates;
- preserve valid historical claims without treating them as current;
- identify at most one claim bound to the current candidate.

Extend the existing durable process projection and restoration path to expose only bounded current-claim metadata such as:

- record ID;
- claimId;
- committed sequence;
- Gate ID;
- checkpoint ID.

Do not place the claim summary or hashes in Supervisor session output.

Invalid completion-claim storage must make durable projection fail closed and block later mutations through the existing mechanism.

## Idempotency and Conflicts

Return exact reuse only when the current candidate binding and canonical CompletionClaim content match the stored record.

Formatting-only source-file differences may reuse the same canonical claim. Do not rewrite original provenance metadata during reuse.

Fail closed when:

- the current candidate already has different claim content;
- the same claimId appears with different content;
- the same claimId is bound to another candidate;
- multiple records claim the current candidate;
- the expected record pair is partial or invalid;
- a conflicting record appears during write;
- the candidate changes before confirmed persistence.

Never select the latest claim or silently replace an existing record.

## Result and Output

Return a closed bounded result with statuses:

- stored;
- reused;
- blocked;
- failed.

Expose only safe fields:

- operation;
- status;
- reason;
- message;
- record ID when available;
- claimId when available;
- committed sequence when available;
- Gate ID when available;
- checkpoint ID when available;
- mutationPerformed;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

mutationPerformed is true only for a newly confirmed canonical record pair.

Reuse is not a mutation.

Do not output:

- claim summary;
- raw claim content;
- source path;
- file hash;
- canonical hash;
- session token;
- complete repair-control state;
- internal record paths;
- proof claims.

## Session and Finalizer

Add the minimal session projection needed to display and restore the current completion claim.

After every command outcome:

- use the existing shared durable finalizer once;
- rebuild canonical projection from durable stores;
- preserve existing live safety restrictions;
- fail closed on invalid claim storage;
- keep proofArtifactsWritten false.

A successful or reused intake does not stop the child, exit the Supervisor, advance repair control, or initiate proof work.

## Tests

Add focused coverage for:

- exact command recognition;
- argument rejection before file access;
- ownership confirmation and serialization;
- no child forwarding;
- safe relative file reading;
- physical containment, symlink, policy, size, JSON, and protocol rejection;
- runId mismatch;
- absent loop and non-candidate state;
- exact completion-candidate binding;
- candidate change before persistence;
- deterministic candidate-bound record identity;
- successful storage and confirmed reread;
- exact canonical reuse;
- formatting-only source differences reusing;
- same candidate with different claim conflict;
- same claimId across candidates conflict;
- partial JSON or metadata failure;
- invalid hashes and bindings;
- multiple current claims failing closed;
- valid historical claims not satisfying the current candidate;
- durable restoration and status projection;
- invalid storage causing mutation block;
- one shared finalizer invocation;
- no repair-control sequence or state change;
- no execution, advancement, polling, verification, evidence admission, or proof writes;
- bounded output excluding summary, paths, hashes, and raw content;
- existing repair-result intake, driver, manual commands, quarantine, ownership, and finalizer behavior remaining unchanged.

Reuse existing protocol fixtures, path-safety tests, contained JSON helpers, repair-result intake patterns, repair-control fixtures, Supervisor integration fixtures, durable projector tests, and structure guards.

Do not create a parallel test harness or production-only injection points.

## Documentation

After acceptance passes:

- document /np intake completion <claim-file>;
- document that intake requires the canonical completion_candidate state;
- document candidate binding, exact reuse, conflict, and ambiguity behavior;
- state that CompletionClaim is a process record and not proof;
- mark completion-claim intake completed in the compact product table;
- state that the compact Supervisor capability line is complete;
- keep evidence admission, proof evaluation, verdict, ledger, final proof summary, and public stable entry outside this capability;
- update STRUCTURE.md for the new modules.

Do not describe claim intake as completion proof or finalization.

## Scope Boundaries

Do not change:

- CompletionClaim protocol shape or protocol version;
- repair-control states, events, intents, transitions, counters, policy, or committed-head format;
- repair-result or reconciliation record formats;
- proof contracts, evidence admission, verdict logic, ledger logic, or proof writers;
- existing command meanings;
- package scripts, dependencies, or benchmark expectations.

Do not add:

- automatic claim discovery;
- child-output parsing;
- directory polling;
- automatic checkpoint or verification;
- automatic repair-control advancement;
- evidence admission;
- proof preview;
- Proof Kernel evaluation;
- verdict or ledger writes;
- final proof summary generation;
- automatic child shutdown;
- background work;
- retry loops.

## Validation

Run focused completion-claim, file safety, canonical storage, durable projection, ownership, serialization, finalizer, command parser, structure, documentation, and regression tests.

Then run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Review the final diff and confirm:

- claim intake is authorized only by fresh canonical completion_candidate state;
- record identity comes from the candidate, not the agent claimId;
- exact reuse is deterministic;
- conflicting, stale, partial, or ambiguous records fail closed;
- historical claims cannot satisfy a new candidate;
- no repair-control generation changes;
- no proof authority or proof artifact is introduced;
- existing commands and safety boundaries remain intact.

After all checks pass, commit and push. Inspect GitHub Actions and report the commit identifier, run identifier, modified files, canonical binding, reuse and conflict behavior, projection behavior, validation results, and remaining risks.

GOAL.md may be committed.
