# NormProof v2 Product Definition

## One-sentence definition

NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work.

## Product shape

NormProof v2 has four layers:

1. Proof Kernel
2. Machine JSON Protocol
3. Terminal Agent Supervisor
4. Optional Integrations

The first three layers are the v2 product. Optional integrations can come later and must not define the core product.

## Proof Kernel

The proof kernel evaluates obligations, evidence pointers, proof gaps, verdicts, and ledgers.

It does not execute agent work. It does not decide terminal UI behavior. It does not accept an agent claim as proof.

`verdict.json` and `ledger.json` remain the proof truth surfaces.

## Machine JSON Protocol

The machine protocol is the stable interface between NormProof and the agent session. It defines task packets, checkpoints, observations, gate results, repair packets, completion claims, and final proof summaries.

The agent-facing payload should be JSON-first. A second language model is not required to rewrite NormProof output before the agent can use it.

## Terminal Agent Supervisor

The terminal supervisor is the main v2 user surface.

The stable command contract is `np attach --manifest <task-manifest> -- <agent-cli> [args...]`,
with `np attach -- <agent-cli> [args...]` as the exact-manifest convenience form. The repository TypeScript entry
and installed package bin delegate to the same attach lifecycle.

The product has two transport families. Pipe transport remains the default for line-oriented,
machine-friendly children. Explicit `np attach --terminal` selects the implemented Linux PTY for
native full-screen applications after TTY and complete Linux procfs visibility preflight. Native
terminal bytes belong to the attached application and bypass the Supervisor line parser. The outer
terminal data listener is the only production source of PTY keyboard bytes; internal Supervisor line
submission has no terminal effect. Terminal mode has no terminal-local Supervisor command parsing or
packet injection. Owner-local control remains separate and supports explicit operator handoff from a
second terminal without writing PTY bytes. Incomplete visibility is rejected before spawn and any later
inspection uncertainty retains ownership. Terminal output and screen content are not proof evidence or
proof truth; proof evaluation and publication authority remain independent of transport.

## Implemented behavior

The implemented supervisor supports task packet initialization, internal attach, explicit task and repair
packet delivery, checkpoint, allowlisted verification capture, gate result, optional repair packet
storage, exact `/np observe final`, and exit. `run-norm-context/context.json` stores one immutable
selection and `final-candidate-observations/<candidate-identity>.json` stores one candidate-bound
`FinalCandidateObservation`. Required final commands run once at the final checkpoint; optional
allowlisted commands do not run automatically. The result reports final verification eligibility
only and remains a process record, not proof evidence or proof truth. The internal and controlled-delivery sessions are recorded under
`docs/dogfood/runs/`; those records are historical observations. Delivery requires `/np send task`
or `/np send repair`; packets are not sent automatically or automatically executed. Every send
confirms durable lease ownership, delivery history is rebound to canonical packets, and a write
deadline may produce an unknown outcome meaning partial child input cannot be ruled out. Canonical
JSON remains packet truth, deterministic projections are child-facing text only, and delivery
records state child-input write outcomes without proving receipt, understanding, execution, or
success. Explicit `/np handoff task`, `/np handoff repair`, and `/np confirm handoff <handoff-id>`
store deterministic packet- and session-bound preparation and confirmation records. A confirmation is
only the operator claim `operator_claimed_delivered`; it does not prove Agent receipt, execution,
repair success, evidence admission, or proof truth. These are process records only. Ordinary Supervisor controls do not write
`verdict.json` or `ledger.json`; sealed publication delegates final artifact creation to the
proof-owned runtime.

The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly through shared admission and stores durable non-proof process records.

The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and bounded recovery. Enforcement remains unimplemented.

`verdict.json` and `ledger.json` remain proof-owned truth and cannot be replaced by process records.
The line-oriented Supervisor prepares, binds, and delegates final publication; it does not acquire
independent proof authority.

Implemented process-record hardening includes physical path containment, pre-write validation, gate-time workspace freshness, controlled storage failures, a hard byte ceiling, and verification pointer integrity.

## Current repair-control behavior

Repair result intake and single reconciliation are implemented process-record capabilities.
Manual generation-bound Supervisor advancement is implemented. Each manual command commits at most one
generation. Readiness intents remain process guidance.

The repair-control runtime does not execute intents by itself. Typed Supervisor controls may
execute one exact intent through `/np execute`. Restoration validates repair-result,
reconciliation, and completion-claim records as non-proof process state. Each projection builds one
canonical durable snapshot: it restores repair-control once, loads completion records once, and
derives readiness and current completion claim from the same restored history. Current-claim
selection is pure and performs no file access. Snapshot timing establishes an initial bounded file
fingerprint before any canonical store loader and a second bounded file fingerprint after all protocol
loads; the two must match. Final confirmation covers the task packet and meta plus every canonical
process-record directory through bounded file identity confirmation without another restoration or
protocol load. It confirms the repair-control observation before the second bounded file fingerprint,
which is the projection's last durable store observation. Each file records device, inode, size, hash,
mtimeNs, and ctimeNs; each directory records directory path, device, inode, mtimeNs, and ctimeNs so
persistent, partial, and ABA changes fail closed. Status uses read-only durable projection refresh,
while run-mutating controls use run-mutation finalization and rebuild the canonical durable
projection once.

Deterministic intent fulfilment and execution readiness are implemented as a read-only projection
from the canonical decision shared with advancement. Canonical action records and the next
generation-bound transition remain the durable accounting path. Controlled intent execution is
implemented through exact `/np execute`. Each invocation selects one fresh exact-bound action, performs
at most that action, and never advances a generation. Automatic bounded repair advancement is implemented
through exact `/np run`. Every internal step starts from fresh canonical readiness and performs one
exact-bound action or commits at most one generation. The invocation has a fixed internal ceiling of 16
steps and stops on external wait, approval, terminal state, reconciliation attempt, unknown delivery,
failure, recovery requirement, no progress, or the fixed ceiling. Initialization, approval, repair-result
intake, completion-claim intake, and session exit remain explicit. Actions and generations retain separate
durable boundaries. No driver record or enclosing transaction exists. Completion-claim intake is implemented
through exact `/np intake completion <claim-file>` as non-proof process handling. Internal Supervisor evidence
admission, read-only proof preview, sealed publication, publication recovery, and the stable attach
entry are implemented. Enforcement, registry publication, public release readiness, additional
platform support, and completed human acceptance remain outside this capability.

## Compatibility-only behavior

The v1 self-development command workflow remains available for compatibility and internal use. It is not the primary v2 terminal supervisor flow.

## Test-only behavior

Fixture agents and temporary workspaces exercise supervisor lifecycle and storage behavior in tests. They are not product integrations or proof authorities.

## Proof truth

`verdict.json` and `ledger.json` are the established terminal proof truth surfaces. Only proof-kernel decisions may produce them; supervisor process records and agent claims cannot substitute for them.

## Process records

Session state, checkpoints, observations, verification results, gate results, repair packets, and their internal meta files are process records. They support orchestration, binding, audit, and repair guidance but are neither proof evidence nor proof truth.

## Entry point

### Repository development entry

```bash
tsx src/adapters/cli-supervisor/cli.ts --manifest <task-manifest> -- <agent-cli> [args...]
```

The earlier internal entry remains available for focused development and compatibility. The stable
source entry uses the same command contract through `stable-attach/entry.ts`.

### Stable command contract

```bash
np attach --manifest <task-manifest> -- <agent-cli> [args...]
np attach -- <agent-cli> [args...]
```

The convenience form requires exactly `.normproof/task.json` under the invocation directory. The
installed package exposes this contract through `node_modules/.bin/np`; the package remains private
and is not published to a registry.

The supervisor should:

- launch the terminal agent;
- preserve normal agent interaction;
- intercept NormProof control commands;
- create checkpoints;
- collect bounded workspace evidence;
- run allowed verification commands;
- build gate results;
- produce repair packets.

## Optional Integrations

Optional integrations include an MCP server, GitHub automation, editor extensions, desktop companions, and service APIs.

These are not the v2 starting point. They should reuse the protocol after the terminal supervisor is proven.

## Product boundary

NormProof v2 is not:

- an autonomous coding agent;
- a general shell runner;
- a replacement for CI;
- a UI wrapper only;
- a plugin-only product;
- a proof decision made by model text.

NormProof v2 is:

- a proof sidecar;
- an agent supervisor;
- a checkpoint gate;
- an evidence accountant.
