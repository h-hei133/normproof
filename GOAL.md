# GOAL — v2.22.2 Local Control Status Integrity and Native Exit Acceptance

## Objective

Repair the installed native Supervisor workflow defects exposed by the operator smoke test.

The implementation must preserve complete, deterministic, bounded, fail-closed status observation through independent local control and must establish that controlled native exit terminates only the managed Agent session, restores the outer terminal, removes the endpoint, returns the correct attach status, and leaves the invoking shell alive.

Do not redesign the Supervisor, duplicate existing status models, create a second lifecycle controller, or introduce new proof authority.

## Confirmed defect

The current local-control projection truncates the complete /np status message to MAX_LOCAL_CONTROL_TEXT_BYTES before response encoding.

Once task and repair handoffs are confirmed and repair control reaches completion_candidate, the status exceeds that text bound. The returned completed response is silently cut at an arbitrary byte position, including inside a packet hash, and omits mandatory trailing fields such as:

- operatorHandoffProofEvidence
- operatorHandoffProofTruth
- operatorHandoffFinalizationAllowed
- durableStateValid
- durableStateInvalidReason
- mutationsBlocked
- publication and cleanup observations
- the final status note

The outer JSON response remains syntactically valid while its message contains an incomplete status document. This is not acceptable.

## Required status behavior

### Complete projection

A successful local-control /np status response must contain one complete status projection.

It must never:

- truncate in the middle of a field
- truncate in the middle of a line
- truncate a compact identifier or hash
- omit mandatory fields because of message growth
- report completed while carrying an incomplete status document
- silently replace unavailable tail fields with absence

Human output and --json output must expose the same complete status semantics.

The JSON response may retain the existing response envelope, but its status content must be complete and independently parseable according to the existing CLI contract.

### Bounded fail-closed handling

Keep request and response transport bounded.

Do not solve the defect by changing 4096 to another arbitrary message limit and continuing to truncate.

Reuse the existing local-control response frame bound and protocol validation. Derive any message capacity from the complete encoded response budget rather than an unrelated constant.

Before delivery, either:

- encode and return the complete response within the protocol bound, or
- return an explicit closed failure response indicating that the complete response cannot be delivered within the bound

An oversized status must not produce a partially successful completed response.

Failure handling must remain deterministic and must not report that a mutation occurred for the read-only status operation.

### Projection design

Reuse the existing canonical Supervisor status projection and existing output adapters.

Prefer a small operation-aware response projection over adding a parallel status model.

Remove or narrow generic text truncation where it can corrupt structured command output. Short diagnostics may remain bounded, but structured status output must use completeness-preserving behavior.

Keep field ordering deterministic.

Preserve complete values for identifiers, hashes, counters, policy summaries, authority flags, durable-state observations, publication observations, cleanup observations, and operator actions.

## Native controlled exit behavior

Investigate the installed terminal behavior observed during the smoke test and establish the required contract with automated coverage.

When independent local control sends /np exit to an active terminal attachment:

- the managed Codex process session must be settled
- the outer invoking shell must not receive the managed session termination signal
- the endpoint descriptor must be removed
- later control requests must return endpoint_unavailable or the existing equivalent closed result
- no managed process from that attachment may remain
- outer terminal raw mode, flow state, resize handling, and input behavior must be restored
- the attach command must return zero for a successful controlled exit
- the invoking shell must remain alive and execute commands after attach returns

Do not classify a Supervisor-requested clean exit as a child signal failure merely because SIGTERM was used internally to settle the managed process.

If the current implementation already returns zero and preserves the shell, retain it and add evidence. If it propagates a child signal status for a successful /np exit, repair the ownership and exit-classification logic without weakening failure reporting for genuine child-initiated signals or unconfirmed termination.

Preserve existing behavior for:

- genuine child exit codes
- genuine child signals
- termination_unconfirmed
- operation_settlement_unconfirmed
- ownership cleanup failure
- terminal restoration failure
- signal-driven shutdown of the attach command itself

## Proof and authority boundaries

The Agent executes but cannot prove completion.

The Supervisor observes, records, and coordinates but cannot decide proof truth.

Only the Proof Kernel may determine obligation closure, verdicts, ledger acceptance, and final proof.

Operator handoff and local control must continue to report:

- proofEvidence=false
- proofTruth=false
- finalizationAllowed=false

Status repair and exit repair must not:

- create proof artifacts
- admit completion
- publish a verdict
- treat handoff confirmation as Agent acknowledgement
- treat delivery or exit as proof
- add hidden approval
- bypass verification, gate, reconciliation, admission, or publication rules

## Automated validation

Add focused tests at the existing protocol, Supervisor, stable attach, terminal lifecycle, and installed workflow boundaries where appropriate.

At minimum cover the following.

### Full local-control status

Construct a realistic durable state containing:

- an attached live session
- a confirmed task handoff
- a confirmed repair handoff
- repair control restored or advanced through a repair round
- an accepted repair reconciliation
- repairControlStateKind=completion_candidate
- complete identifiers and hashes
- populated counters and policy
- publication fields
- cleanup fields
- proof and finalization flags

The rendered status must exceed the old 4096-byte threshold.

Assert for human local control:

- exit status is zero
- the first expected field is present
- the final expected field is present
- all mandatory authority and durable-state fields are present
- all hashes retain their complete expected value
- the output ends at a complete status line
- no silent truncation occurs

Assert for --json local control:

- exactly one JSON response is emitted
- the response parses
- status is completed
- mutation is not_started
- the complete status content is present
- the same mandatory fields and full hashes are present
- the final status note is present

### Response boundary

Test a complete response near the protocol limit.

Test a response that cannot fit.

The oversized case must return or surface an explicit closed failure and must never emit a completed response containing partial status content.

Include Unicode boundary coverage without relying on partial structured output.

### Controlled terminal exit

Use the existing PTY and process-session foundations.

Cover a terminal attachment controlled from an independent local-control client and assert:

- /np exit is accepted
- the managed session terminates
- cleanup completes
- the endpoint disappears
- the outer terminal lifecycle reports restoration
- attach returns zero
- an outer shell command after attach executes successfully
- no process from the controlled session remains

Record process identifiers, process-group identifiers, and session identifiers in the test seam so the test proves that only the controlled session was targeted.

Also retain or add negative cases for unconfirmed termination, cleanup failure, genuine child signal propagation, and restoration failure.

### Installed acceptance

Extend the existing installed-package acceptance path rather than introducing another packaging harness.

Build and install the packed artifact with its existing native PTY dependencies into an isolated consumer.

Exercise enough of the real workflow to prove:

- status remains complete after task and repair handoff state growth
- JSON status remains complete
- controlled exit removes the endpoint
- the attach process returns the required status
- the wrapper shell remains alive

The test must use the installed executable rather than repository source imports for the final acceptance boundary.

## Documentation

Update the existing internal Supervisor runbook and installed workflow documentation where necessary.

Document:

- completed status is never silently truncated
- oversized complete responses fail closed
- /np send task and /np send repair intentionally return handoff_required with a nonzero command status in terminal mode
- interactive smoke shells must not use unguarded errexit around expected nonzero commands
- successful controlled /np exit returns attach control to the invoking shell
- operator handoff and exit observations are not proof truth

Keep documentation concise and aligned with the actual commands and exit statuses.

## Repository hygiene and naming constraint

Keep the project structure clear and use existing modules, adapters, fixtures, process inspection, protocol framing, status projection, terminal lifecycle, and installed acceptance foundations.

Place changes in the narrowest existing locations with names that describe durable product behavior.

Except for this formal requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly written file names, source content, tests, documentation, comments, diagnostics, durable records, and public output must not contain the words route、参考、学习、其他仓库名、mvp, temporary development version numbers, or temporary phase, stage, milestone, and iteration labels.

Do not add duplicate utility layers, parallel protocol implementations, speculative abstractions, unrelated cleanup, or broad formatting changes.

Remove newly exposed dead imports or obsolete truncation helpers only when their removal follows directly from this repair.

## Required checks

Run the repository checks required by the existing package scripts, including:

- formatting or formatting verification
- lint
- type checking
- unit and integration tests
- build
- installed workflow acceptance
- package verification

Run focused tests during development and the complete required suite before completion.

Inspect the final diff for accidental generated files, temporary fixtures, audit data, packaged archives, and unrelated changes.

## Completion report

Report:

- root cause
- status projection design
- bounded failure behavior
- controlled exit findings
- files changed
- tests added or strengthened
- commands run and results
- installed acceptance result
- remaining limitations
- final commit identifier if committed

The work may be committed after all required checks pass.
