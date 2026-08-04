# GOAL — v2.22.3 Native Control Boundary Closure

## Objective

Close the remaining automated-proof gaps in local-control response framing and native terminal process isolation.

The prior repair already preserves complete status beyond the retired short text bound, fails closed when a response cannot fit the local-control frame, normalizes Supervisor-owned controlled SIGTERM, preserves genuine child signal semantics, and verifies installed shell survival.

Do not redesign these capabilities.

The operator has already removed the development plan and design documents under docs/superpowers. Do not recreate them or add replacement development-process documents.

Keep the implementation deterministic, bounded, attributable, replayable, and fail closed.

## Authority invariant

Preserve the existing authority boundary:

- the Agent executes work but cannot prove completion
- the Supervisor observes, records, coordinates, and requests operations but cannot determine proof truth
- only the Proof Kernel determines obligation closure, verdicts, ledger acceptance, and final proof
- local-control responses are operational observations, not proof
- terminal process settlement is not proof
- handoff preparation and confirmation are not Agent acknowledgement
- delivery, status, exit, and cleanup must not create proof authority

Every affected handoff projection must continue to expose:

- proofEvidence=false
- proofTruth=false
- finalizationAllowed=false

Do not alter verification, gate, reconciliation, admission, publication, or proof semantics.

## Required investigation

Before editing, inspect the current repository and all relevant definitions, callers, tests, and installed acceptance paths, including:

- local-control response framing and encoding
- local-control server response delivery
- local-control client parsing
- complete Supervisor status projection
- response size constants
- UTF-8 frame handling
- stable attach exit classification
- Linux terminal process ownership
- process, process-group, and session inspection
- installed PTY acceptance helpers
- shell survival assertions
- endpoint and lease cleanup assertions
- existing response-boundary tests
- current structure and documentation guards

Reuse existing protocol encoders, socket helpers, process inspection, PTY fixtures, installed package harness, and lifecycle owners.

Do not introduce a second response protocol, process controller, terminal harness, status model, or process inspection implementation.

## Near-bound response success

Add an exact automated test for a valid local-control response whose complete encoded frame is close to, but does not exceed, MAX_LOCAL_CONTROL_RESPONSE_BYTES.

The test must derive the message size from the actual encoded response overhead rather than using a guessed margin.

It must prove:

- the complete response encodes successfully
- the encoded frame does not exceed the protocol limit
- the frame includes its required final newline
- the frame parses successfully
- status remains completed
- mutation remains not_started for status
- operation remains status
- the complete message round-trips without truncation or substitution
- the first and final message bytes are preserved
- complete identifiers and hashes remain intact
- Unicode content near the boundary remains valid UTF-8

Exercise both the protocol encoder and a real local-control server and client socket round-trip.

The successful near-bound case and the existing over-bound failure case must be adjacent enough to prove the actual boundary behavior.

Do not weaken the response-frame limit.

Do not truncate the successful near-bound response.

## Over-bound response failure

Retain explicit fail-closed behavior when the complete response cannot fit.

The client-visible response must remain one valid bounded response with:

- status=response_delivery_failed
- operation preserved when known
- mutation=not_started for the read-only status operation
- no partial original message
- no partial identifier
- no partial hash
- no claim that the original status completed successfully

Add or strengthen assertions proving that the rejected original content does not leak into the fallback response.

## Response encoding diagnostics

Do not classify every response encoding failure as a frame-size failure.

Distinguish at least:

- complete response exceeds bounded frame size
- response cannot be encoded because its structure violates the local-control response contract

Use stable bounded diagnostics.

Do not expose stack traces, arbitrary exception strings, secrets, raw records, packet content, or filesystem details.

Both outcomes must remain fail closed.

For a malformed internal response:

- do not emit completed
- preserve the known operation when safe
- use mutation=not_started for status
- return a stable response_delivery_failed result when a valid fallback can be encoded
- close the connection if even the fallback cannot be safely encoded

Add focused tests for both size failure and structural encoding failure.

## Installed terminal process identity proof

Strengthen the existing installed native terminal-control acceptance instead of adding another harness.

The installed acceptance must execute the packed installed binary and record the relevant identities for:

- the outer shell process
- the attach process
- the managed PTY leader
- the managed process group
- the managed process session

Use the existing Linux process and session inspection foundations.

Before controlled exit, assert:

- the outer shell identity is distinct from the managed PTY session
- the attach process is not owned by the managed process group
- the managed leader, process group, and session are observable
- the local-control endpoint belongs to the active run
- control commands do not write bytes into the Agent terminal

After independent local control sends /np exit, assert:

- the control response is completed for operation exit
- the attach command returns zero
- the outer shell remains alive and executes a command after attach returns
- the outer shell identity remains the same
- the managed PTY leader is absent
- no process remains in the managed process group
- no process remains in the managed process session
- the attach process has exited
- the endpoint descriptor is absent
- the socket is absent
- the endpoint directory is absent
- the run lease is absent
- a later status control returns endpoint_unavailable with mutation=not_started
- no control bytes reached the Agent terminal

The test must prove process absence through the existing inspection boundary, not only through missing files.

Do not use broad kill commands or scan unrelated user processes.

## Exit semantic preservation

Retain and verify:

- Supervisor-requested SIGTERM for controlled exit is clean
- genuine child exit codes propagate
- genuine child signals propagate
- attach process signals propagate
- SIGKILL escalation remains forced
- termination_unconfirmed remains unconfirmed
- operation_settlement_unconfirmed remains unconfirmed
- process inspection failure retains ownership
- cleanup failure retains ownership
- terminal restoration failure remains visible
- successful controlled exit restores the outer terminal lifecycle

Do not normalize a signal merely because its name is SIGTERM. Normalization requires exact ownership by the active controlled exit request.

## Documentation

Update only the existing owning runbook or installed workflow documentation when the verified behavior or operator command guidance needs correction.

Do not add planning documents, execution checklists, dated development documents, or duplicate design documents.

Keep documentation aligned with actual exit statuses and installed commands.

## Repository structure and naming constraint

Keep the project structure clear and place changes in the narrowest existing modules and tests.

Reuse existing helpers and semantic owners.

Except for this formal requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly written file names, source content, tests, documentation, comments, diagnostics, durable records, and public output must not contain route、参考、学习、其他仓库名、mvp, temporary development version numbers, or temporary development labels.

Do not add unrelated cleanup, generated archives, audit directories, copied smoke workspaces, broad formatting changes, or speculative abstractions.

The two removed docs/superpowers development documents must remain absent.

## Required validation

Run focused tests for:

- local-control protocol framing
- local-control server delivery
- local-control client round-trip
- Supervisor status projection
- shutdown classification
- terminal lifecycle
- stable attach
- installed native PTY control
- endpoint cleanup
- process-session cleanup
- structure and documentation guards

Then run the complete repository checks required by existing package scripts, including:

- type checking
- complete test suite
- build
- package archive verification
- package import verification
- installed package acceptance
- installed workflow acceptance
- required benchmarks
- documentation and structure guards
- git diff validation

Inspect the final tree and staged diff.

Confirm:

- no development plan or design document was recreated
- no generated package archive is tracked
- no temporary fixture or audit directory is tracked
- no unrelated files changed
- GOAL.md remains exact operator input
- the working tree is clean after commit

## Completion report

Report:

- files changed
- exact near-bound frame calculation
- successful near-bound encoded byte count
- over-bound failure behavior
- structural encoding failure behavior
- process identities captured by installed acceptance
- process absence assertions
- controlled exit result
- focused test results
- complete validation results
- remaining limitations
- commit identifier

The work may be committed after every required check passes.
