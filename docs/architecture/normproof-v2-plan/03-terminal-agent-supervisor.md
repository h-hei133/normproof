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

Pipe transport remains the default. Explicit `--terminal` selects the implemented Linux PTY
transport without inspecting the child command, arguments, brand, output, or screen. TTY stdin,
stdout, and stderr plus complete supported Linux procfs visibility are required before spawn. Machine
JSON framing is incompatible with terminal mode, and the executable and child arguments remain
unchanged.

The terminal adapter owns PTY creation, raw input, output backpressure, dimensions and resize,
process-group signals and inspection, restoration, and cleanup. Failure to confirm leader and group
absence, descriptor cleanup, listener removal, or outer-terminal restoration retains ownership and
fails closed. Publication and shutdown consume the same common Agent session settlement boundary.

### Terminal input ownership

Every ordinary terminal byte belongs to the attached application. Terminal mode does not recognize
`/np` commands, inject task or repair packets, reserve keyboard shortcuts, simulate typing, parse the
screen, or infer completion from terminal text. Internal Supervisor line submission is a no-op while
terminal input ownership is active. Process-session absence requires complete supported inspection;
unreadable or malformed procfs metadata fails closed and retains ownership. Pipe mode retains the
existing line-oriented control and explicit packet-delivery behavior. Owner-local control is a separate
transport and supports explicit operator handoff without writing PTY bytes or changing terminal input
ownership.

Native terminal handoff uses `/np handoff task`, `/np handoff repair`, and `/np confirm handoff
<handoff-id>` from a second local control process. Preparation and confirmation are bounded,
deterministic, exact-packet- and session-bound process records under the run's
`operator-handoff/preparations/` and `operator-handoff/confirmations/` directories. Repair handoff
records also bind the current repair round and generation. Preparation gives the operator a contained
packet path; confirmation records only the operator claim `operator_claimed_delivered`. Stale,
foreign-session, conflicting, or path-escaping records fail closed, and both records remain outside
proof truth.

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
- `/np handoff task`
- `/np handoff repair`
- `/np confirm handoff <handoff-id>`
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
- `/np intake repair handoff <handoff-id> <confirmation-id> <result-file>`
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

Pipe transport remains available for children that accept ordinary stdin and emit stdout and stderr.
Explicit Linux terminal transport provides full-screen interaction, resize, restoration, and
controlled foreground process-group settlement. Owner-local control remains available through the
separate endpoint, including the explicit handoff workflow, and the ownership boundary does not
contain descendants that deliberately detach from the controlled session or process group.

## Remaining boundaries

The internal `/np admit` Supervisor admission command is implemented with bounded candidate assembly, shared output-pair validation, and durable non-proof storage. The exact internal `/np preview` command performs only the in-memory non-proof evaluation described above. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and final proof artifact commit. Stable source and installed attach, owner-local control, and explicit task and repair operator handoff are implemented. Completion-claim intake remains process handling without proof authority. Enforcement, registry publication, public release readiness, additional platform support, and completed human acceptance remain outside this capability.

Internal supervisor lifecycle hardening is complete. Safe manual recovery requires positive absence checks for both the owner and child process; elapsed time alone is insufficient. Controlled packet delivery is complete and always user-initiated: every send confirms durable lease ownership including host match, delivery history is rebound to canonical packets, ownership cleanup waits for active control settlement, unknown delivery quarantines the current child to status and exit only, and child stdin has a lifecycle-level error observer that remains active through disposal until final settlement. Its settlement interval is finite and validated. Committed integration tests lock no-write-after-release behavior, and projection fixtures bind through real canonical delivery storage. Explicit task and repair packet delivery remains required. Repair result intake, single reconciliation, and manual generation-bound Supervisor advancement are implemented process-record capabilities. Session state, leases, delivery records, repair-control records, child output, and cleanup results are process records, not proof evidence or proof truth.
