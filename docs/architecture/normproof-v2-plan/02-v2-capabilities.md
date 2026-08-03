# NormProof v2 Capabilities

## Current capability boundary

The current supervisor supports explicit task and repair packet delivery, repair result
intake, one reconciliation pass, bounded repair control, manual generation-bound advancement, and
candidate-bound completion-claim intake. It also projects deterministic intent fulfilment and
execution readiness from canonical durable records without mutation or execution. A shared host-neutral
evidence admission capability is implemented and integrated through internal `/np admit` for bounded durable non-proof
process records. Proof preview, sealed proof publication, and internal publication recovery are
integrated capabilities. The stable attach entry delegates to the same lifecycle without adding
proof authority.

The implemented internal supervisor supports this sequence:

1. Start a supervised agent session.
2. Send a task packet to the agent.
3. Let the agent work in its line-oriented supervised child session.
4. Create a checkpoint after a work turn or user command.
5. Capture changed files, diff pointer, workspace revision, and allowed-path status.
6. Run allowed verification commands.
7. Store command text, exit code, bounded output pointers, and hashes.
8. Build a gate result from proof obligations and evidence pointers.
9. Produce a JSON repair packet if evidence is missing or a boundary is violated.
10. Send the repair packet explicitly with `/np send repair`.
11. For native terminal sessions, prepare and confirm an explicit operator handoff through owner-local control.
12. Intake a structured repair result bound to either a sent repair delivery or a confirmed handoff.
13. Reconcile that result once against canonical verification and Gate records.
14. Advance the bounded repair-control loop by one explicit generation-bound command.
15. Intake one CompletionClaim bound to a fresh canonical `completion_candidate`.
16. Create the final checkpoint and fresh required verification records.
17. Admit bounded canonical file-backed evidence candidates.
18. Run a read-only proof preview.
19. Publish or recover the sealed final proof through the proof-owned publication lifecycle.

The supervisor does not decide proof truth. Final `verdict.json` and `ledger.json` creation remains
owned by the proof runtime and sealed publication lifecycle.

## Implemented

- Pipe transport is implemented for line-oriented children.
- Stable pipe-compatible attach and explicit pipe task and repair delivery are implemented.
- Explicit Linux PTY transport, raw terminal interaction, resize, restoration, complete Linux procfs
  preflight, and controlled process-group settlement are implemented.
- Source-process and isolated installed-package PTY acceptance are implemented.
- The installed command, private local package, and installed workflow acceptance are implemented.
- Proof preview, sealed publication, and publication recovery are implemented.
- Independent owner-local Supervisor control is implemented through the stable `np control` command
  (`np control --manifest <task-manifest> -- /np <operation>`), a Linux Unix-socket endpoint, a
  validated descriptor with process-start identity, and explicit
  operation and durable-mutation outcomes. Pipe and native terminal compatibility, terminal byte
  isolation, and installed-package acceptance are covered by the current workflow.
- Explicit task and repair operator handoff is implemented through `/np handoff task`,
  `/np handoff repair`, and `/np confirm handoff <handoff-id>`. Preparations and confirmations are
  deterministic, bounded, exact-packet- and session-bound non-proof records. Native terminal
  handoff operations use owner-local control and never write PTY bytes; repair-result intake accepts
  a confirmed handoff binding as an alternative to a Supervisor delivery.
- Automated installed native workflow acceptance is implemented. Hands-on installed native
  workflow acceptance has not been performed and remains an operator follow-up.
- The tested support environment is Node.js 24 on Linux.

## Planned

- A real installed Codex TUI smoke remains an operator-run check when the executable,
  authentication, controlling terminal, and second-terminal prerequisites are available; it is not
  automated acceptance or proof truth.
- Structured Codex protocol integration is an optional later capability.

## Not supported

- automatic structured injection into a native terminal interface;
- parsing terminal screen output to advance Supervisor state;
- a single-terminal Supervisor command overlay;
- remote Supervisor control;
- unsupported operating-system PTY behavior;
- guaranteed containment of every detached descendant;
- registry distribution;
- a public package SDK.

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
becoming proof. Completion-claim intake, bounded evidence admission, proof preview, sealed
publication, bounded publication recovery, stable attach, isolated package installation, and
automated installed workflow dogfood are implemented. Proof truth remains owned by the proof
runtime. Enforcement, registry publication, public release readiness, additional platform support,
and completed human acceptance remain outside the current capability.
