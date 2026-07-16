# Controlled Execution Acceptance Closeout

## Objective

Close the remaining execution-result semantics without adding product capability or changing the controlled execution architecture.

Keep the existing command, readiness, exact-binding, ownership, serialization, durable finalization, quarantine, and generation boundaries unchanged.

Do not add production files.

## Reconciliation Attempt Reuse

The existing reconciliation operation may return an attempt_recorded result with reused true.

Map it accurately:

- reused false:
  - status executed;
  - executionPerformed true;
  - canonical fact reconciliation_attempt_stored.

- reused true:
  - status already_satisfied;
  - executionPerformed false;
  - canonical fact reconciliation_attempt_reused.

Do not describe a reused attempt as newly stored or newly executed.

Preserve the existing attempt session projection and shared finalizer behavior.

## Late Delivery Race

A canonical delivery may appear after the first fresh readiness decision but before the selected send action begins.

When the existing sender returns packet_already_sent or packet_delivery_unknown:

1. Load and validate canonical bound delivery records through the existing delivery runtime facade.
2. Select only records bound to the exact repair packet chosen by the original readiness decision.
3. Do not derive readiness again to select another action.
4. Do not resend or write to child input.

Required outcomes:

### Exact sent delivery

When exactly one valid matching sent delivery proves that the action was completed:

- return already_satisfied;
- executionPerformed false;
- expose a bounded reuse fact;
- provide the existing delivery summary for session projection;
- quarantineRequired false;
- recoveryRequired false;
- direct the operator to /np next.

### Exact unknown delivery

When exactly one valid matching attempt-only delivery proves an unknown outcome:

- return unknown;
- executionPerformed false;
- expose a bounded unknown-reuse fact;
- provide the existing unknown delivery summary for session projection;
- quarantineRequired true;
- recoveryRequired true;
- do not provide an automatic next control.

### Invalid or ambiguous history

Fail closed when:

- no exact matching canonical record supports the sender result;
- more than one matching record prevents unique selection;
- the record belongs to another packet, run, or invalid binding;
- sent and unknown records conflict;
- the delivery store is invalid, partial, or unreadable.

An unrelated delivery must never satisfy the selected action.

Do not trust the sender reason alone as proof of reuse. The returned execution classification must be justified by reloaded canonical records.

## Result Model

Extend the existing closed canonical fact union only as required to distinguish:

- reconciliation attempt stored;
- reconciliation attempt reused;
- repair delivery reused as sent;
- repair delivery reused with unknown outcome.

Keep output bounded. Do not expose full delivery records, paths, packet bodies, hashes, internal states, transitions, or readiness internals.

Generation committed remains false for every result.

## Tests

Add focused coverage for:

- a newly stored reconciliation attempt;
- an identical reused reconciliation attempt;
- consistent status, executionPerformed, and canonical fact values;
- a sent delivery appearing after readiness and before send;
- an unknown attempt appearing after readiness and before send;
- no child write or resend in either race;
- sent reuse refreshing the delivery session projection;
- unknown reuse enabling quarantine and recovery;
- unrelated delivery records not satisfying the action;
- multiple or conflicting exact delivery records failing closed;
- invalid delivery storage failing closed;
- committed sequence remaining unchanged;
- shared finalizer behavior for already_satisfied and unknown;
- existing prepare, send, reconciliation, blocked-state, ownership, serialization, quarantine, and manual-command behavior remaining unchanged.

Reuse existing mocks, delivery loaders, binding helpers, session updates, finalizer fixtures, and end-to-end Supervisor fixtures.

Do not create another test harness.

## Scope Boundaries

Do not add or change:

- commands;
- repair-control states, events, intents, transitions, counters, or policy;
- readiness derivation semantics;
- generation commits;
- delivery, reconciliation, or repair record formats;
- retry, polling, approval, stop, or automatic advancement behavior;
- storage mechanisms, heads, locks, state machines, transaction systems, or recovery systems;
- completion claims or proof behavior;
- dependencies, package scripts, or benchmark expectations.

Do not refactor unrelated code.

Documentation changes are unnecessary unless an existing current statement becomes false.

## Validation

Run focused execution, delivery race, reconciliation attempt, finalizer, quarantine, ownership, serialization, and regression tests.

Then run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Review the final diff and confirm:

- reused work is never reported as newly executed;
- late sent and unknown delivery records are classified only after canonical reload;
- no blind resend is possible;
- unknown delivery always preserves quarantine and recovery;
- no generation is committed;
- no new product capability or durable authority is introduced;
- no proof artifact is written.

After all checks pass, commit and push. Inspect GitHub Actions and report the commit identifier, run identifier, modified files, focused cases, validation results, and remaining risks.

GOAL.md may be committed.
