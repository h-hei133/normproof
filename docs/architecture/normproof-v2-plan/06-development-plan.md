# v2 Development Plan

## Version line

The v2 line should be driven by capability completion, not by reaching a large version number.

Suggested line:

| Version | Goal | Completion signal |
| --- | --- | --- |
| v2.0 | Replace and lock the concise v2 plan | Planning docs and tests pass |
| v2.1 | Add JSON protocol and checkpoint contracts | Strict validators and fixtures pass |
| v2.2 | Add terminal supervisor shell | Fixture agent can be attached and controlled |
| v2.3 | Add checkpoint and workspace evidence capture | Changed files, diff pointer, revision, and stale checks pass |
| v2.4 | Add verification capture and gate result | Allowed commands produce evidence pointers and gate status |
| v2.5 | Add repair packet flow | Store a repair packet as a process record; explicit delivery is separate from storage and automatic execution is prohibited |
| v2.6 | Complete first self-development session | v2.6 complete: internal task initialization and the first real supervisor session are recorded without adding final proof |
| v2.7 | Harden internal release | Ownership, lease publication, child settlement, cleanup outcomes, runbook, and safety tests are complete |
| v2.8 | Controlled packet delivery | Explicit task and repair sends use deterministic projections and non-proof delivery records |
| v2.8.1 | Delivery consistency closeout | Latest-gate binding, durable ownership confirmation, canonical delivery history, bounded unknown write outcomes |
| v2.8.2 | Delivery lifecycle settlement | In-flight control settlement barrier, lifecycle stdin error observer, unknown-session quarantine, projection fixtures, host confirmation |
| v2.8.3 | Delivery settlement regression closeout | Final-settlement stdin observation, committed ownership integration lock, canonical fixture binding, validated settlement interval |
| v2.9 | Repair result intake and single reconciliation | Admit repair results under controlled intake and one reconciliation pass (not yet implemented) |
| v2.10 | Bounded repair loop | Planned bounded repair iteration after intake (not yet implemented) |
| v2.11 | Completion claim and proof preview | Planned completion claim handling and proof preview (not yet implemented) |
| v2.12 | Final proof | Planned final proof path only (not yet implemented) |

## Current and next capability sequence

Completed through delivery settlement regression closeout:

- controlled task and repair packet delivery;
- delivery consistency closeout (durable ownership, canonical binding, unknown write outcomes);
- delivery lifecycle settlement and regression closeout (operation barrier, final-settlement stdin observation, quarantine, canonical fixture binding, validated settlement interval).

Next capability:

- repair result intake and single reconciliation.

Still unimplemented:

- automatic repair and repair loops;
- completion claim handling;
- evidence admission;
- final checkpoint and final proof.

Version numbers in this release planning section only.

### v2.2 — terminal supervisor shell

Add the first `np attach <agent-cli>` shell with a fixture agent.

Expected outputs:

- session state;
- input command handling;
- pass-through to agent stdin;
- output pass-through;
- `/np status`;
- `/np checkpoint`;
- clean failure handling.

### v2.3 — checkpoint and workspace evidence capture

Connect manual checkpoint creation to workspace state.

Expected outputs:

- run directory creation;
- checkpoint files;
- HEAD sha and dirty diff hash;
- changed files summary;
- diff pointer;
- allowed path status;
- stale detection.

### v2.4 — verification capture and gate result

Capture allowed verification commands and build a gate result.

Expected outputs:

- command allowlist;
- exit code file;
- bounded stdout and stderr files;
- verification checkpoint;
- gate result packet;
- repair-required result for missing evidence.

## After v2.6

v2.6 completed the first real internal self-development session using task packet initialization, attach, checkpoint, allowlisted verification, gate, optional repair storage, and exit. The observed historical run remains recorded under `docs/dogfood/runs/`.

Internal supervisor lifecycle hardening is complete. Exclusive ownership precedes every run mutation; lease publication is complete-before-visible and binds the child process id; `termination_unconfirmed` retains ownership; and ownership cleanup failure is a failed session and CLI result. Safe recovery requires positive absence checks for both owner and child. Controlled packet delivery, delivery consistency closeout, and delivery lifecycle settlement are complete: ownership cleanup waits for active run-mutating control work; unconfirmed control settlement retains ownership; child stdin has a lifecycle-level error observer; unknown delivery quarantines the current child input to status and exit only; projection bytes, hashes, and sizes are compatibility-locked; and live ownership confirmation includes host matching. Explicit task and repair packet delivery remains the only send path; packets are not sent automatically and are not automatically executed. Canonical packets remain JSON truth, projections are child-facing text, and delivery records state only child-input write outcomes. Automatic repair, repair result intake, post-work reconciliation, completion-claim handling, evidence admission, self-directed execution, and final proof remain unimplemented. Session state, leases, delivery records, child output, and cleanup results are process records, not proof evidence or proof truth. The next capability direction is repair result intake and single reconciliation (post-work reconciliation).

## Future release entry condition

Only a future milestone that explicitly adds final proof can use this target sequence:

```text
attach -> work -> checkpoint -> evidence -> gate -> repair -> checkpoint -> final proof
```

The useful v2 line does not require a long sequence of artificial version numbers.
