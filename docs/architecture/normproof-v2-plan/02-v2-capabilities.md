# NormProof v2 Capabilities

## Current capability boundary

The current internal supervisor supports explicit task and repair packet delivery, repair result
intake, one reconciliation pass, bounded repair control, manual generation-bound advancement, and
candidate-bound completion-claim intake. It also projects deterministic intent fulfilment and
execution readiness from canonical durable records without mutation or execution. A shared host-neutral
evidence admission capability is implemented and integrated through internal `/np admit` for bounded durable non-proof
process records. Proof evaluation, verdict, ledger, final proof summary, and the public stable entry remain
outside this compact Supervisor capability.

The implemented internal supervisor supports this sequence:

1. Start a supervised agent session.
2. Send a task packet to the agent.
3. Let the agent work in its normal terminal session.
4. Create a checkpoint after a work turn or user command.
5. Capture changed files, diff pointer, workspace revision, and allowed-path status.
6. Run allowed verification commands.
7. Store command text, exit code, bounded output pointers, and hashes.
8. Build a gate result from proof obligations and evidence pointers.
9. Produce a JSON repair packet if evidence is missing or a boundary is violated.
10. Send the repair packet explicitly with `/np send repair`.
11. Intake a structured repair result bound to the sent repair delivery.
12. Reconcile that result once against canonical verification and Gate records.
13. Advance the bounded repair-control loop by one explicit generation-bound command.
14. Intake one CompletionClaim bound to a fresh canonical `completion_candidate`.

The supervisor does not run an automatic repair cycle or finalize with `verdict.json` and
`ledger.json`; those remain proof-owned capabilities outside this flow.

## Initial domains

The v2 line should focus on development work first.

Priority order:

1. Project development
2. Software development
3. Database development

Other domains should wait until NormProof can develop itself through the v2 supervisor.

## Project development expectations

Project development should cover:

- task manifest exists;
- allowed mutation paths are declared;
- changed files evidence exists;
- diff evidence exists;
- required docs or tests are updated;
- verification evidence exists when required;
- final proof is separate from preview metadata.

## Software development expectations

Software development should cover:

- changed files;
- diff pointer;
- allowed paths;
- forbidden paths;
- typecheck result;
- test result;
- dependency change approval when package files change;
- public API change summary and test evidence when needed.

## Database development expectations

Database development should cover:

- migration file evidence;
- schema diff pointer;
- migration command result;
- rollback plan when required;
- destructive change approval when required;
- database test result;
- no production credential access.

## Success signal

The current flow demonstrates that validated packets can cross the child-input boundary, return as
bound repair results, be reconciled once, and produce read-only execution readiness without
becoming proof. Completion-claim intake is complete with deterministic candidate binding, exact
canonical reuse, and fail-closed conflict or ambiguity handling. The internal `/np admit` Supervisor admission command is implemented for bounded non-proof process records; proof
evaluation, verdict, ledger, final proof summary, and the public stable entry remain unimplemented.
