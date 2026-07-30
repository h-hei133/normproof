# Terminal Agent Supervisor

## Goal

The terminal supervisor supervises an external coding agent while keeping host work, process
records, and proof truth separate. The stable command contract is
`np attach --manifest <task-manifest> -- <agent-cli> [args...]`; the convenience form is
`np attach -- <agent-cli> [args...]` when the invocation directory contains exact
`.normproof/task.json`.

The stable repository source invocation is:

```bash
node --import tsx src/adapters/cli-supervisor/stable-attach/entry.ts attach --manifest path/to/task.json -- agent-command agent-arg
```

The repeatable repository example is:

```bash
node --import tsx src/adapters/cli-supervisor/stable-attach/entry.ts attach --manifest examples/internal-supervisor/task.json -- agent-command agent-arg
```

The installed package bin exposes the same attach contract. The earlier manifest-driven
`tsx src/adapters/cli-supervisor/cli.ts` entry remains available for focused development and
compatibility.

## Ownership and flow

The adapter validates the manifest and physical git workspace before child spawn, acquires the exclusive run lease, restores the durable session projection, starts the child in the manifest workspace, classifies lines, presents status, and controls shutdown.

Runtime modules construct and validate task, checkpoint, observation, verification, gate, repair, and meta records. They preserve deterministic ordering and cross-record bindings. Adapters collect input and run allowed commands, but they do not decide terminal proof truth.

### Transport families and selection

Pipe transport is implemented. PTY transport is planned and not implemented. The current pipe
transport remains the default. Terminal mode will be selected explicitly and must not inspect the
child command name or infer an adapter from an agent brand. The outer input and output must satisfy
native terminal requirements before PTY selection succeeds. Machine JSON framing is incompatible
with native terminal mode, and child arguments remain unchanged.

The planned native terminal adapter owns terminal creation, raw mode, resize, signal handling,
foreground process-group settlement, restoration, and cleanup. Failure to confirm terminal or
process-group settlement retains ownership and fails closed. This boundary does not claim arbitrary
containment of descendants that detach from the controlled terminal session. Publication and
shutdown must eventually consume confirmed session settlement rather than direct-child-only hooks,
without moving transport ownership into the proof runtime.

### Native terminal data and control planes

Native terminal bytes belong to the attached application. Supervisor control for a native terminal
session uses an independent local control channel, so application input and Supervisor commands do
not compete for the same bytes. The planned owner-local operating-system channel may use a Unix
domain socket; it has no network listener and permits no remote control. It requires restricted
runtime-directory and descriptor permissions, bounded requests, strict field validation, and one
command per request. Requests reuse
the existing command parser and control actions. The attach owner remains the mutation authority;
the control client does not write durable records directly.

Endpoint descriptors are live coordination records, not proof records or authority objects.
Endpoint publication occurs only after the terminal session identity and ownership are fully
established. The endpoint itself is not implemented by this documentation task.

### Operator handoff

Operator handoff is planned and is distinct from automatic delivery. It presents one exact task or
repair instruction bound to a canonical packet and requires explicit operator confirmation before
the related control state advances. Operator confirmation is not agent acknowledgement and does not
prove that the agent received, understood, accepted, or executed the instruction. It does not create
proof evidence or proof truth. Confirmation remains bound to the current run, session, packet
identity, checkpoint, and repair round; stale, conflicting, or mismatched confirmation fails closed.

In the planned adapter model, automatic task and repair delivery will be available only when declared
adapter capabilities include structured child-input writes. Native terminal interaction must not use
keyboard simulation as a substitute for structured delivery.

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
persistent, partial, and ABA changes fail closed. Status uses read-only durable projection refresh.
Run-mutating controls use run-mutation finalization and rebuild the canonical durable projection
once.

Input flow:

```text
user line
  -> /np command handler or child stdin
  -> explicit send command validates packet eligibility
  -> deterministic child-facing projection
```

Output flow:

```text
child stdout and stderr
  -> supervisor relay
  -> terminal
```

Agent output is not strong proof. It remains host output or a claim until bounded evidence is
admitted through the implemented admission flow and evaluated by the proof kernel at the required
authority.

## Control command namespace

The exact `/np observe final` command consumes `run-norm-context/context.json` and stores at most one `final-candidate-observations/<candidate-identity>.json`. `normProfile` accepts one safe single-segment profile selector; an explicit `enforcementMode` is rejected before ownership and child spawn. The canonical context separates the full command allowlist from required final commands, so optional allowlisted commands are never run automatically. Projection order is the initial bounded fingerprint, one validated context, task and bound process records, pure projection, and final bounded confirmation. `FinalCandidateObservation` reports final verification eligibility only and remains a non-proof process record, not proof evidence or proof truth.

The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly through the shared admission runtime and stores one durable non-proof admission record.

The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and bounded recovery. The stable source-level and installed attach entries delegate to these controls without adding proof authority. Enforcement remains unimplemented.

Stored admissions persist a bounded canonical source and must replay the complete record exactly. Current selection binds source identity to the confirmed workspace revision, replayable older attempts remain history, and candidate targets derive from frozen norm evidence requirements and obligation authority.

The host-neutral evidence admission capability is implemented and remains the sole owner of admission policy, disposition, decision, and audit semantics.

Implemented commands:

- `/np status`
- `/np send task`
- `/np send repair`
- `/np checkpoint`
- `/np observe final`
- `/np admit`
- `/np preview`
- `/np publish`
- `/np recover publication`
- `/np gate`
- `/np repair`
- `/np verify <command-id>`
- `/np intake repair <delivery-id> <result-file>`
- `/np intake completion <claim-file>`
- `/np reconcile repair <result-record-id>`
- `/np start`
- `/np next`
- `/np approve`
- `/np stop`
- `/np execute`
- `/np run`
- `/np exit`

The adapter also accepts a displayed numeric alias such as `/np verify 1`. Aliases never replace deterministic ids in runtime calls or stored records.

The repair command stores a process record only. `/np send repair` is a separate explicit delivery command; it never creates or executes a repair. `/np send task` is likewise explicit, and no packet is sent during attach. Canonical JSON packets remain packet truth. Deterministic projections contain only validated packet data and are child-facing text.

Manual generation-bound Supervisor advancement is implemented. `/np start`, `/np next`, `/np approve`,
and `/np stop` use the existing ownership check, serialized control operation, stable runtime entry, shared
durable finalizer, and canonical session projection. Each command initializes or commits at most one
durable generation. Canonical prerequisites may block without mutation, and an approval pause requires
explicit `/np approve`. `/np stop` affects only the repair-control loop; `/np exit` owns session shutdown.
Readiness intents remain process guidance. `completion_candidate` remains a non-proof process state.
Deterministic readiness is read-only, shares canonical decision derivation with advancement, and is
refreshed in `/np status` after every run mutation. Controlled intent execution is implemented through
exact `/np execute`. It consumes one fresh readiness decision, performs at most one exact-bound repair
preparation, delivery, or reconciliation, never advances a generation, and never retries, polls,
approves, stops, or calls `/np next`. Automatic bounded repair advancement is implemented through exact
`/np run`. Every internal step starts from fresh canonical readiness and performs one exact-bound action
or commits at most one generation. The invocation has a fixed internal ceiling of 16 steps and stops on
external wait, approval, terminal state, reconciliation attempt, unknown delivery, failure, recovery
requirement, no progress, or the fixed ceiling. Initialization, approval, repair-result intake, and
session exit remain explicit. Actions and generations retain separate durable boundaries. No driver
record or enclosing transaction exists. The existing durable finalizer runs once after the invocation.

Completion-claim intake is explicit and accepts one safe relative JSON file only when fresh durable
repair control is exactly `completion_candidate`. The canonical record identity comes from the current
loop, committed sequence, round, Gate decision, and checkpoint rather than the payload claim id. Exact
canonical content is reused without rewriting provenance. Conflicting, stale, partial, or ambiguous
records fail closed. A CompletionClaim remains a process record and cannot admit evidence, authorize
finalization, or write proof artifacts.

## Session ownership and restoration

`.normproof/runs/<run-id>/session-lease.json` gives one active supervisor exclusive ownership before any run mutation. Lease creation is complete-before-visible, and the child process id is bound immediately after spawn. A live local owner or child returns `run_in_use`, a lease from another host fails closed, and abandoned local ownership is recovered only when both recorded processes are definitely absent. Token-guarded update and release prevent one process from changing or deleting another process lease.

Before reattach spawns a child, the supervisor validates the task record and all checkpoint, verification, gate, repair, delivery, and repair-control records. It restores checkpoint count and the latest checkpoint, verification command, gate status, repair packet, valid delivery summary, and read-only repair-control session fields without loading stdout or stderr bodies. Missing, partial, invalid, stale, cross-run, cross-session, cross-manifest, ambiguous, busy, recovery-required, or physically uncontained records fail closed. Stale or superseded repair packets cannot be sent, and restored readiness never causes execution without exact `/np execute`.

## Storage layout

The implemented process-record layout is:

```text
.normproof/runs/<run-id>/
  session-lease.json
  task/
    task-packet.json
    meta.json
  run-norm-context/context.json
  checkpoints/<checkpoint-id>.json
  observations/observation-<checkpoint-id>.json
  verification/<command-id>/<record-id>/
    result.json
    meta.json
    stdout.txt
    stderr.txt
  gate/<gate-id>.json
  gate/<gate-id>.meta.json
  repair/<repair-packet-id>.json
  repair/<repair-packet-id>.meta.json
  delivery/<delivery-id>/{attempt.json,result.json}
  repair-result/<result-record-id>.{json,meta.json}
  reconciliation/<result-record-id>.json
  reconciliation/attempts/<attempt-id>.json
  repair-control/<loop-id>/
    loop.json
    head.json
    rounds/<round-storage-id>.json
    transitions/<sequence>.json
  completion-claim/<record-id>.{json,meta.json}
  final-candidate-observations/<candidate-identity>.json
```

The lease exists only while a supervisor owns the run. Verification stdout and stderr are bounded pointer files inside their record directories.

`verdict.json` and `ledger.json` remain proof-owned truth artifacts. Session leases, task records, checkpoints, observations, verification results, gate results, repair packets, delivery records, hashes, meta files, agent output, and dogfood records are process records, not proof evidence or proof truth. A sent delivery records only a completed child input write outcome; it is not agent acknowledgement and does not prove receipt, understanding, execution, or repair success. Ordinary Supervisor controls do not write `verdict.json` or `ledger.json`; sealed `/np publish` and `/np recover publication` delegate final artifact mutation to the proof-owned publication runtime. Recovery may confirm durability, recreate the current commit point, or publish reconstructed eligible inputs according to lifecycle state.

## Shutdown and compatibility

All exit paths use one idempotent sequence: close child stdin, wait for a bounded grace period, send `SIGTERM`, wait again, then send `SIGKILL` if required. `SIGINT` and `SIGTERM` enter the same path. Timers and process handlers are removed in every final path. Ownership cleanup occurs only after a close event or a positive child-absence check confirms settlement. `termination_unconfirmed` returns failure and retains the lease. Ownership cleanup failure also becomes the final failed session and CLI result.

The current interface is line-oriented and pipe-based. Pipe transport is implemented for children
that accept ordinary stdin and emit stdout and stderr. PTY transport is planned and not implemented;
full-screen terminal interaction, resize, independent local control, and foreground-session
settlement are unavailable. Current process-tree ownership is limited to the direct child and does
not claim terminal-session settlement or guaranteed containment of detached descendants.

## Remaining boundaries

The internal `/np admit` Supervisor admission command is implemented with bounded candidate assembly, shared output-pair validation, and durable non-proof storage. The exact internal `/np preview` command performs only the in-memory non-proof evaluation described above. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and final proof artifact commit. Stable source and installed attach are implemented. Completion-claim intake remains process handling without proof authority. Enforcement, registry publication, public release readiness, additional platform support, and completed human acceptance remain outside this capability.

Internal supervisor lifecycle hardening is complete. Safe manual recovery requires positive absence checks for both the owner and child process; elapsed time alone is insufficient. Controlled packet delivery is complete and always user-initiated: every send confirms durable lease ownership including host match, delivery history is rebound to canonical packets, ownership cleanup waits for active control settlement, unknown delivery quarantines the current child to status and exit only, and child stdin has a lifecycle-level error observer that remains active through disposal until final settlement. Its settlement interval is finite and validated. Committed integration tests lock no-write-after-release behavior, and projection fixtures bind through real canonical delivery storage. Explicit task and repair packet delivery remains required. Repair result intake, single reconciliation, and manual generation-bound Supervisor advancement are implemented process-record capabilities. Session state, leases, delivery records, repair-control records, child output, and cleanup results are process records, not proof evidence or proof truth.
