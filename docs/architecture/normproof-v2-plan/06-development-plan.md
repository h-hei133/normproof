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
| delivery | Add controlled packet delivery | Explicit task and repair sends use deterministic projections and non-proof delivery records |

## Immediate next five work items

### v2.0 — concise planning replacement

Replace the earlier planning package with this concise English package and add a doc lock test that prevents accidental claims of implemented active behavior.

Allowed work:

- docs;
- doc tests;
- system map wording.

Not allowed:

- source behavior;
- commands;
- package scripts;
- proof behavior.

### v2.1 — protocol and checkpoint contracts

Add contract modules for agent packets and checkpoints.

Expected outputs:

- strict validators;
- builders only when needed;
- fixture packets;
- tests for unknown fields and raw-content rejection.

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

Internal supervisor lifecycle hardening is complete. Exclusive ownership precedes every run mutation; lease publication is complete-before-visible and binds the child process id; `termination_unconfirmed` retains ownership; and ownership cleanup failure is a failed session and CLI result. Safe recovery requires positive absence checks for both owner and child. Controlled task and repair delivery is complete through user commands: durable lease ownership is confirmed before every send, delivery history is rebound to canonical packets, and a write deadline may produce unknown when partial child input cannot be ruled out. Explicit task and repair packet delivery remains the only send path; packets are not sent automatically and are not automatically executed. Canonical packets remain JSON truth, projections are child-facing text, and delivery records state only child-input write outcomes. Automatic repair, repair result intake, post-work reconciliation, completion-claim handling, evidence admission, self-directed execution, and final proof remain unimplemented. Session state, leases, delivery records, child output, and cleanup results are process records, not proof evidence or proof truth. The next capability direction is repair result intake and post-work reconciliation.

## Future release entry condition

Only a future milestone that explicitly adds final proof can use this target sequence:

```text
attach -> work -> checkpoint -> evidence -> gate -> repair -> checkpoint -> final proof
```

The useful v2 line does not require a long sequence of artificial version numbers.
