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
| v2.5 | Add repair packet flow | Agent receives repair packet and returns repair result |
| v2.6 | Complete first self-development session | Real NormProof task reaches final proof through the supervisor |
| v2.7 | Harden internal release | Runbook, examples, tests, and safety notes are complete |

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

## After v2.4

The project should then move to repair packet sending, one repair cycle, final proof, and the first self-development session.

## Release entry condition

The project enters the useful v2 line when one real NormProof development task runs through:

```text
attach -> work -> checkpoint -> evidence -> gate -> repair -> checkpoint -> final proof
```

The useful v2 line does not require a long sequence of artificial version numbers.
