# Internal Supervisor Runbook

> **Status: retired. Every command below is unavailable.** The supervisor's transport was removed from the
> repository — `np attach`, `np control`, the session lifecycle, the local Unix socket, operator handoff, and
> the repair-control state machine no longer exist as code, and no package entry reaches them. This document is
> kept as the operator record of what those commands were and how they behaved, because immutable history is
> not deleted merely because it stopped being current.
>
> What survived the retirement is the *role*, not the process: the judgement, the completion gate's obligation
> feedback, and the progress fingerprint that distinguishes repair which closed a gap from repair which moved
> without closing one. Those live behind `normproof judge` and `normproof gate stop`, reachable from a single
> stateless invocation with no session to attach to. `STRUCTURE.md` records the current surface;
> `docs/product-direction/assurance.md` records why the transport was retired and what evidence settled it.
>
> Read the sections below in the past tense. The one part still true of the shipping product is the installed
> boundary described under "Current boundaries" — Node.js 24 on Linux, `normproof` as the executable-only
> public surface, and an archive that declares no runtime dependencies.

This runbook described the manifest-driven terminal supervisor and its source-level and installed attach
command. Local package installation, export restrictions, and automated installed workflow dogfood were part of
the command boundary; registry publication and completed human acceptance were not.

## Start a session

The canonical syntax is:

```bash
np attach --manifest config/task.json -- agent-command agent-arg
```

On Linux x64 or arm64, request native terminal interaction explicitly:

```bash
np attach --terminal --manifest config/task.json -- agent-command agent-arg
```

Terminal mode requires TTY stdin, stdout, and stderr plus complete supported Linux procfs visibility,
and cannot be combined with `--json`. Insufficient or incomplete visibility is rejected before child
spawn. It gives all raw input bytes to the child, so `/np` commands are not intercepted in this mode;
the outer terminal data listener is the only production source of PTY keyboard bytes, and internal
Supervisor line submission is a no-op.

The convenience syntax is `np attach -- agent-command agent-arg`. It is accepted only when the exact path `.normproof/task.json` exists under the invocation working directory. No directory scanning or manifest guessing occurs. An explicit relative manifest is resolved against that same working directory. The first separator is mandatory; everything after it is passed to the child exactly, including empty arguments, spaces, Unicode, option-looking values, and later separators.

For source execution during repository development, run the contract through the TypeScript entry:

```bash
node --import tsx src/adapters/cli-supervisor/stable-attach/entry.ts attach --manifest examples/internal-supervisor/task.json -- agent-command agent-arg
```

For installed execution, build and pack from the repository, then install the private archive into an empty temporary consumer. The installed command is `normproof`, not the supervisor entry: the supervisor is retained as a role and retired as a transport, so it is reachable through source execution above and is not a command this package ships.

```bash
npm run build
archive_dir="$(mktemp -d)"
consumer_dir="$(mktemp -d)"
npm pack --pack-destination "$archive_dir"
npm install --offline --prefix "$consumer_dir" "$archive_dir"/normproof-*.tgz
"$consumer_dir"/node_modules/.bin/normproof --version
"$consumer_dir"/node_modules/.bin/normproof --help
```

Remove both directories after use. The installed boundary supports Node.js 24 on Linux. The `normproof` bin is the executable-only public surface; package-root and undeclared subpath imports fail with `ERR_PACKAGE_PATH_NOT_EXPORTED`. The archive contains native emitted ESM plus the required JSON profiles under `norm-packs`, and declares no runtime dependencies, so installing it compiles nothing. It does not require `tsx`, Vitest, TypeScript, compiler tools, or install scripts at runtime. Installed execution resolves package metadata and profile resources relative to the installed package, not the invocation working directory. Source execution uses repository TypeScript and development tooling; installed execution uses `node_modules/.bin/normproof`. Use `npm run verify:package-archive`, `npm run verify:package-imports`, and `npm run test:package` to check the local archive and isolated-install boundary.

The previous internal development entry remains available:

```bash
tsx src/adapters/cli-supervisor/cli.ts --manifest examples/internal-supervisor/task.json -- agent-command agent-arg
```

Replace `agent-command agent-arg` with the installed pipe-compatible coding-agent command. The child starts in the physical git top-level declared by `workspace`. The manifest itself must be physically contained by that workspace. Repository subdirectories and non-git workspaces are rejected before child spawn. Arguments after the first `--` are passed to the child unchanged.

The supervisor inherits the current environment. Use only a child command and environment appropriate for the task; the supervisor does not sandbox the child.

## Independent local control

While an attach session is active, use a second local process to send one Supervisor command:

```bash
np control --manifest config/task.json -- /np status
np control --json --manifest config/task.json -- /np send task
np control --json --manifest config/task.json -- /np exit
```

The separator is mandatory and the command after it uses the existing Supervisor grammar. Explicit
relative manifests resolve against the invocation directory. Without `--manifest`, only the exact
`.normproof/task.json` default is accepted; the client never scans directories or processes.

The client reads the run root selected by the manifest and the owner-only
`local-control-endpoint.json`. That descriptor points to the owner-local Unix socket `control.sock`
under a secure per-user runtime directory and binds the run, session, host, user, Supervisor PID,
Linux process-start identity, endpoint id, and an independent secret. The secret, lease token,
process handles, and internal authority objects are never printed or returned. A mismatched PID
start identity, foreign identity, malformed record, unsafe path, stale endpoint, or uncertain
inspection returns a fail-closed result and the ordinary client removes no endpoint resource.

Each connection carries exactly one bounded request and receives one bounded response. Operation
status and durable mutation are separate fields: blocked and failed operations do not automatically
mean a mutation, and `status` and `preview` always report `mutation: not_started`. A run-mutating
operation that exceeds the server execution window returns `execution_uncertain` with its known
operation and `mutation: uncertain` unless the shared command result is more precise. Read-only
uncertainty remains `not_started`; exit may have requested shutdown but has no durable run mutation.
An invalid or oversized response, a client response deadline, or a failed response write is
`response_delivery_failed`, not server execution uncertainty. Human output and `--json` output
project the same result; JSON mode writes one response record to stdout and no human text there. The
complete `/np status` projection is never silently truncated: it retains the canonical field order,
identifiers, hashes, observations, and final note beyond the diagnostic text bound. The existing
response frame remains the only capacity limit; if the complete response cannot fit, local control
returns one `response_delivery_failed` response with `mutation: not_started` and never reports a
partial status as completed.
Every successful `/np status` response also includes one recalculated, read-only `guidance` projection.
Human status renders its fields near the beginning as `guidance.*`; JSON status carries the same strict
object. The projection identifies `workflowPhase`, `operatorCondition`, `actionKind`, `reason`, one
`recommendedCommand` when a deterministic command exists, `requiresExternalInput`, `blockingClass`,
and `sourceOwner`. Its `proofEvidence`, `proofTruth`, and `finalizationAllowed` flags are always false.
It also reports the derived `previewAvailable` and `publicationAvailable` booleans; these are
availability projections only and do not create preview state or publication authority.
Handoff transfer and Agent-result states do not fabricate commands, and inspection/recovery states do
not recommend ordinary continuation. Guidance is recalculated from the existing durable projection on
each status request; it is not stored, executed, or proof authority.
endpoint accepts at most 1,024 distinct request identities during its lifetime; the next identity
returns `endpoint_unavailable` with `mutation: not_started`. Pipe task and repair delivery still use
the existing child input and delivery-record boundaries. In terminal mode, local control never
writes the PTY, calls the terminal input primitive, parses screen output, or injects command text.
Terminal `/np send task` and `/np send repair` intentionally return `handoff_required` with
`mutation: not_started` and command status `70`; no handoff or delivery record is created
implicitly by this capability. Use the explicit operator-handoff commands for native terminal
sessions.

Endpoint creation follows manifest validation, lease acquisition, restoration, publication projection,
and session identity establishment, and completes before child spawn or terminal raw mode. An
owner-specific runtime directory is preferred; the shared temporary fallback is accepted only when
its physical owner, permissions, and sticky protection are safe, and the newly created child is
validated as owner-only. Stale cleanup revalidates the endpoint identity and removes the runtime
child only when it is the same empty directory. Runtime server and socket errors keep an error owner
until the resource settles and make cleanup fail closed. Shutdown stops new requests, lets accepted
operations settle within the existing bound, removes the socket and descriptor, restores terminal
resources, and releases the lease only after cleanup is confirmed. Cleanup uncertainty retains
ownership. Root help includes `np control --help` and the explicit
`np control --manifest path -- /np status` form. Local control and operator handoff are Linux
owner-local only; remote control is not implemented; daemon operation, keyboard automation, overlays,
and screen parsing remain unsupported. Control requests, endpoint records, sockets, child
output, process exit, handoff records, and mutation results are process records, not proof truth;
`verdict.json`, `ledger.json`, and final proof remain owned by the Proof Kernel/publication path.

## Operator handoff

Native terminal sessions cannot receive Supervisor packet bytes through the PTY. Use the second
terminal's owner-local control endpoint for an explicit operator-mediated handoff:

```bash
np control --manifest config/task.json -- /np handoff task
np control --manifest config/task.json -- /np handoff repair
np control --manifest config/task.json -- /np confirm handoff HANDOFF_ID
```

`/np handoff task` and `/np handoff repair` select the current canonical packet and store one
deterministic preparation under `operator-handoff/preparations/<handoff-id>.json`. The response
contains a bounded safe packet path, packet identity and hash, handoff identity, current state, and
the next operator action. The operator transfers the packet to the native-terminal Agent outside
NormProof, then confirms the exact preparation. `/np confirm handoff HANDOFF_ID` stores one
no-replace confirmation under `operator-handoff/confirmations/<handoff-id>.json`; exact replay is
reported as reuse.

Preparation and confirmation bind the run, active session, manifest hash, norm-context identity, and
exact packet id, packet hash, packet-bytes hash, and contained path. Repair handoff records also bind
the current repair round and generation. Stale, foreign-session, superseded, conflicting, malformed,
or path-escaping records fail closed. Both records carry `proofEvidence=false`, `proofTruth=false`,
and `finalizationAllowed=false`. Preparation is not delivery; confirmation is the operator claim
`operator_claimed_delivered`, not Agent receipt, Agent execution, repair success, evidence admission,
or proof truth. Neither command writes PTY bytes or creates a delivery record.

For a confirmed repair handoff, intake uses the explicit binding form:

```bash
/np intake repair handoff HANDOFF_ID CONFIRMATION_ID result.json
```

The result is accepted only when the handoff and confirmation match the active run, session, exact
repair packet, packet hash, and current repair round. Reconciliation still validates the structured
repair result and canonical repair-control records; the handoff claim does not close an obligation.

## Output and exit contract

Human mode preserves child stdout on stdout. All child stderr and Supervisor status, control, diagnostic, publication, and recovery messages go to stderr. Human text is operator guidance, not an automation authority.

`np attach --json ...` writes only complete newline-terminated JSON records to stdout under schema `normproof.attach.event`, with `schema`, `event`, optional `code` or `reason`, and event-specific `data`. Events are `attach_started`, `child_stdout`, `child_stderr`, `supervisor_output`, `command_result`, `child_exit`, `attach_exit`, and `attach_error`. Publication and recovery command results project operation outcome, recovery requirement, durable mutation reporting, operator action, and proof authority without serializing sessions, lease tokens, authority objects, handles, stack traces, or test capabilities. stderr is used only if the JSON writer itself cannot be established.

| status | meaning |
| ---: | --- |
| 0 | controlled clean completion |
| 64 | invalid invocation |
| 65 | manifest, task, workspace, or preflight rejection |
| 70 | Supervisor startup or runtime failure |
| child status | a normal child exit propagated exactly |
| 128 + signal number | child signal exit or SIGINT, SIGTERM, or SIGHUP termination |

The final `attach_exit` or `attach_error` identifies whether the numeric status is child-owned or Supervisor-owned. Process success, command success, durable mutation, and proof publication authority are independent; `current-proof-publication.json` remains the proof authority surface. The supported publication platform remains the existing Linux backend. Unsupported publication capability fails closed with its existing reason and operator guidance.

## Manifest behavior

Supported manifest fields:

- `version` must be `0.5`.
- `taskId` becomes the run id and must be a compact id.
- `mode` must permit mutation for this coding workflow.
- `goal` supplies the task packet goal.
- `workspace` must resolve to the physical git top-level containing the manifest.
- `allowsMutation` must be `true` because the child is not sandboxed.
- `verification.commands` defines the explicit argv allowlist. When `verification.required` is `true`, every listed command becomes a required final command; when it is `false`, every listed command remains optional.
- `normProfile` accepts one safe single-segment profile selector.
- `constraints.allowedPaths` and `constraints.forbiddenPaths` constrain checkpoint observation and gate freshness checks.
- The task manifest may carry one optional immutable `repairControl` policy. Preflight validates it
  with the runtime policy validator before session ownership and child spawn.

Rejected manifest fields and values:

- `read_only` and `no-mutation` modes are rejected.
- `allowsMutation: false` is rejected.
- An explicit `enforcementMode` is rejected before ownership and child spawn because Supervisor enforcement does not consume a proof verdict.
- `constraints.includePatterns` and `constraints.excludePatterns` are rejected because their supervisor meaning is not implemented.

Unsupported semantics fail before child spawn. The supervisor reuses the existing manifest parser and preserves the exact-byte manifest hash.

A successful local-control `/np exit` settles the managed session, removes its endpoint and lease,
restores the outer terminal, and returns the attach command with status `0`. A Supervisor-issued
SIGTERM is not exposed as a child-signal failure. When attach is wrapped by an interactive shell,
the shell remains alive and can execute the command after attach; genuine child signals and
unconfirmed or cleanup failures retain their failure statuses.

## Session controls

The current control commands are:

- `/np status`
- `/np preview`
- `/np publish` — attempts sealed publication only from unrestricted state.
- `/np recover publication` — performs the bounded action selected below.
- `/np send task`
- `/np send repair`
- `/np handoff task`
- `/np handoff repair`
- `/np confirm handoff <handoff-id>`
- `/np checkpoint`
- `/np verify <command-id-or-alias>`
- `/np gate`
- `/np repair`
- `/np intake repair <delivery-id> <result-file>`
- `/np intake repair handoff <handoff-id> <confirmation-id> <result-file>`
- `/np intake completion <claim-file>`
- `/np observe final`
- `/np admit`
- `/np reconcile repair <result-record-id>`
- `/np start`
- `/np next`
- `/np approve`
- `/np stop`
- `/np execute`
- `/np run`
- `/np exit`

At startup and in status output, allowlisted verification commands are displayed as numeric aliases. For example, `/np verify 1` resolves to the first deterministic command id. Numeric aliases are adapter-only: runtime calls and stored task, verification, gate, and repair records retain full deterministic ids.

Ordinary input lines are forwarded to child stdin. Lines beginning with `/np` are consumed by the supervisor.

The exact `/np observe final` command consumes `run-norm-context/context.json` and stores at most one `final-candidate-observations/<candidate-identity>.json`. The canonical context separates the full command allowlist from required final commands, so optional allowlisted commands are never run automatically. Projection order is the initial bounded fingerprint, one validated context, task and bound process records, pure projection, and final bounded confirmation. `FinalCandidateObservation` reports final verification eligibility only and remains a non-proof process record, not proof evidence or proof truth; it does not grant evidence-admission eligibility or write `verdict.json` or `ledger.json`.

The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly, stores one durable non-proof admission record, and does not perform proof preview, proof publication, or final proof artifact writing.

Every stored admission includes one bounded canonical source that must replay eligibility, candidates, shared output, audit, binding, and record identity exactly. Admission confirms the current workspace before construction and again before publication. Replayable older attempts remain history, current selection uses exact source identity, and frozen norm evidence requirements determine candidate targets and authority.

One host-neutral evidence admission capability is implemented under shared proof contracts and runtime ownership. It accepts explicit eligibility plus bounded metadata candidates and returns immutable deterministic admitted and rejected buckets with a deterministic audit. The audit independently recomputes result, pointer, rejection, ordering, uniqueness, eligibility, boundary, authority, source-kind, hash, size, path, and canonical-hash invariants. It has no file, command, `RunInputs`, proof evaluation, verdict, ledger, or artifact-writing authority. The compatibility adapter evaluates workflow prerequisites, makes one shared runtime call, and performs DTO conversion. For its exact stable contract and supported contract version only, the adapter accepts the historical SHA-256 prefix format of 3 to 63 lowercase hexadecimal characters; neutral callers require canonical 64-character lowercase SHA-256 metadata. The internal `/np admit` Supervisor admission command is implemented for bounded non-proof process records.

The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and bounded recovery; enforcement remains unimplemented. The stable attach command delegates to this existing flow.

An audited proof publication candidate is implemented. It rebuilds one canonical final integrated `RunInputs`, performs one primary and one independent evaluation through the shared Proof Kernel, rebuilds the ledger with the final checkpoint creation time, validates both ledgers with the existing artifact contract, and binds environment-independent canonical bytes, hashes, sizes, identities, and the fixed `final-proof-summary.json` path. A proof-owned atomic store writes those exact audited bytes under `proof-publications/committed/<candidate-identity>/`; competing mutations serialize through exclusive no-replace promotion via the transient non-authoritative `proof-publications/pending/.publication-mutation` directory without cleanup, lease, retry, or owner metadata. `current-proof-publication.json` is the single commit point, and a committed or pending directory without a valid current record is not proof truth. Read-only inspection restores and deeply freezes the exact current verdict, ledger, and `FinalProofSummary`, while publication returns `published`, `not_published`, or `unknown` and retains ambiguous state. Production publication authority is sealed inside the controlled application operation that captures canonical inputs and reconstructs expected identities; final authorization is mandatory for new and reused publications and binds store-supplied input and candidate identities plus session ownership, child absence, and freshness. Session ownership confirms the lease without requiring a child process id and is used for control-only recovery, post-settlement publication, and durability confirmation; child-bound ownership remains required for live-child operations. Intentionally childless startup retains a session-owned lease without child-possible state. Commit durability uncertainty is recorded as a non-proof residual under pending before current-file mutation and survives process restart so readable current bytes cannot become startup valid until recovery clears it. Lifecycle classifies clean only when both the publication root and current are absent; an existing publication root must be an ordinary directory containing exactly pending and committed ordinary directories. Recovery reconfirms session ownership, child absence, recapture, fingerprint, and identity/artifact match after store durability work. Internal `/np publish` and `/np recover publication` complete the final-proof lifecycle. Enforcement remains unimplemented; the stable source attach command delegates to this lifecycle.

### Publication operator contract

Process success, command success, durable mutation, and proof publication authority are independent:
a process can exit normally while a command is blocked or fails; a durability operation can begin without
creating authority; and authority exists only when the current publication is valid, settled, and projected
with a verdict. `durableMutationPerformed` describes the current command invocation. The operator projection's
prior-mutation field is conservative and also accounts for retained lifecycle state from an earlier invocation.

`/np publish` is allowed only for clean absence after all ordinary publication prerequisites are satisfied.
`/np recover publication` is the only publication command allowed for a valid current that still needs
durability confirmation, a recognized durability record, or one recoverable retained candidate. `none` means
neither publication command is safe until the stated inspection or isolation action has been completed.

| condition | proof authority | mutations blocked | recovery required | prior durable mutation possible | allowed publication command | operator action | retry safety | manual intervention |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| clean absence | no | no | no | no | `/np publish` | `publish_when_ready` | safe | none |
| valid settled current | yes | yes, terminal | no | yes | none | `accept_current_authority` | not needed | none |
| valid current needing confirmation | no | yes | yes | yes | `/np recover publication` | `confirm_current_durability` | after prerequisites | inspect |
| uncertainty matching current | no | yes | yes | yes | `/np recover publication` | `recover_matching_uncertainty` | recovery command only | inspect |
| uncertainty without current | no | yes | yes | yes | `/np recover publication` | `recover_missing_current` | recovery command only | inspect |
| settlement without current | no | yes | yes | yes | `/np recover publication` | `recover_missing_current` | recovery command only | inspect |
| recoverable residual | no | yes | yes | yes | `/np recover publication` | `recover_retained_candidate` | recovery command only | inspect |
| invalid residual | no | yes | yes | yes | none | `isolate_invalid_residual` | unsafe | isolate |
| conflicting durability | no | yes | yes | yes | none | `isolate_conflicting_durability` | unsafe | isolate |
| run-root identity change | no | yes | yes | only if the command reports it | none | `isolate_changed_root` | unsafe | isolate |
| unsupported platform capability | no | no | no | no | none | `use_supported_platform` | after prerequisites | inspect |
| incomplete reconstruction inputs | no | yes | yes | only if another lifecycle reason says so | `/np recover publication` | `supply_reconstruction_inputs` | after prerequisites | inspect |
| child settlement or ownership failure | no | yes | yes | only if the command reports it | `/np recover publication` | `settle_child_and_confirm_ownership` | after prerequisites | inspect |
| canonical freshness failure | no | yes | yes | yes | none | `isolate_after_freshness_failure` | unsafe | isolate |
| publication identity failure after durability | no | yes | yes | yes | none | `isolate_after_identity_failure` | unsafe | isolate |
| publication prerequisite failure without residual state | no | no | no | no | `/np publish` | `satisfy_publication_preconditions` | after prerequisites | inspect |
| unclassified recovery-required state | no | yes | yes | yes | none | `isolate_unclassified_recovery` | unsafe | isolate |

The stable lifecycle reasons behind this table are `durability_confirmation_required`,
`commit_durability_uncertainty`, `commit_durability_uncertainty_without_current`,
`commit_durability_settlement_without_current`, `recoverable_mutation`, `recoverable_pending`,
`recoverable_committed`, `commit_durability_record_invalid`, `commit_durability_identity_conflict`,
and `run_root_identity_changed`. Command reasons additionally distinguish
`platform_capability_unsupported`, `recovery_inputs_incomplete`, `child_settlement_unconfirmed`,
`ownership_missing`, `ownership_unconfirmed`, `ownership_changed_after_durability`,
`canonical_state_changed_after_durability`, and `publication_identity_mismatch_after_durability`.
Unknown or newly introduced recovery reasons fail closed as
`isolate_unclassified_recovery`; they do not silently inherit a safe retry instruction.
For a clean run on an unsupported publication platform, publication is unavailable without creating
proof authority, globally blocking mutations, requiring publication recovery, or implying a prior
durable publication mutation. No publication command is allowed; the operator action is
`use_supported_platform`.

Durability recovery uses strict store-owned uncertainty and settlement records. Each record is
canonical, bounded, stable-read, identity-bound process state with `proofEvidence=false` and
`proofTruth=false`; malformed, changing, oversized, symbolic, non-canonical, or conflicting
records remain untouched and unresolved. Uncertainty matching current and uncertainty before
current creation use dedicated recovery, never ordinary current reuse. Recovery resynchronizes
retained committed artifacts and directories, performs exact current read-back and root sync,
audits retained content, writes and syncs settlement, and performs final lifecycle inspection.
Settlement survives uncertain cleanup with the settled current authoritative. The attached
restart test injects a real current commit sync failure, exits, reattaches through
`startInternalAttach` without a child, and recovers through the same fresh handle. The current
commit file remains the sole proof commit point. The stable source attach command delegates to this
recovery path. Local archive installation is accepted; enforcement remains unimplemented.

Recovery that retains a durable uncertainty or settlement record without a current commit now
reconstructs the exact candidate and commit identities before the staged current writer. The
controlled application callback performs the final run-identity, session-ownership, direct-child
absence, and canonical-input-fingerprint checks at that boundary. Stale, blocked, mismatched, or
failed authorization leaves current absent and preserves the retained records. A settlement
without current is unresolved process state and cannot be consumed by ordinary publication. Exact
existing uncertainty and settlement records are stable-read, identity-checked, and resynced with
their pending directory and publication root before reuse; malformed, changing, conflicting, or
unreadable records remain untouched.

The repair-control runtime does not execute intents by itself. Typed Supervisor controls may
execute one exact intent through `/np execute`. The projector validates repair-result,
reconciliation, and completion-claim records during restoration as non-proof process state. Each
projection builds one canonical durable snapshot: it restores repair-control once, loads completion
records once, and derives readiness and current completion claim from the same restored history.
Current-claim selection is pure and performs no file access. Snapshot timing establishes an initial bounded file
fingerprint before any canonical store loader and a second bounded file fingerprint after all protocol
loads; the two must match. Final confirmation covers the task packet and meta plus every canonical
process-record directory through bounded file identity confirmation without another restoration or protocol load.
It confirms the repair-control observation before the second bounded file fingerprint, which is the projection's
last durable store observation. Each file records device, inode, size, hash, mtimeNs, and ctimeNs; each directory
records directory path, device, inode, mtimeNs, and ctimeNs so persistent, partial, and ABA changes fail closed.
`/np status` uses read-only durable
projection refresh. Run-mutating controls use run-mutation finalization and rebuild the canonical
durable projection once.

Manual generation-bound Supervisor advancement is implemented. `/np start` creates only the
sequence-zero generation from the current run and its validated immutable repair-control policy.
`/np next`, `/np approve`, and `/np stop` each call one stable runtime operation and initialize or
commit at most one durable generation. A missing canonical prerequisite returns `not_ready` with no
mutation. An approval pause requires explicit `/np approve`; `/np next` does not bypass it. `/np stop`
stops only the repair-control loop. `/np exit` exits the Supervisor session and owns child shutdown.
Malformed forms are rejected before a runtime operation.

Controlled intent execution is implemented through exact `/np execute`. It accepts no arguments,
confirms live ownership, derives fresh readiness inside the serialized Supervisor operation, and
attempts at most one selected `prepare_repair`, `send_repair`, or `reconcile_result` action. The
selected Gate, repair packet, or RepairResult identity must remain exact; an existing exact record is
reused, while a changed binding fails closed. The command never advances a generation, retries,
polls, approves, stops the loop, or calls `/np next`. Successful or reused work pauses for explicit
`/np next`; external wait pauses without polling; approval pauses for explicit `/np approve`; terminal
readiness does not stop the child or Supervisor; unknown delivery preserves quarantine and recovery
requirements without resend.

Automatic bounded repair advancement is implemented through exact `/np run`. It accepts no arguments,
confirms live ownership, and executes inside the existing serialized Supervisor operation. Every internal
step starts from fresh canonical readiness and performs one exact-bound action or commits at most one
generation. The invocation has a fixed internal ceiling of 16 steps and stops on external wait, approval,
terminal state, reconciliation attempt, unknown delivery, failure, recovery requirement, no progress, or
the fixed ceiling. Initialization remains explicit through `/np start`; approval remains explicit through
`/np approve`; repair-result intake and session exit remain explicit. Actions and generations retain
separate durable boundaries. No driver record or enclosing transaction exists. The existing durable
finalizer runs once after the invocation.

Readiness intents remain process guidance. `/np execute` performs only the one exact-bound process
action selected by its first fresh readiness decision. It does not create proof evidence, proof truth,
or finalization authority. Run-mutation finalization
rebuilds session fields from canonical stores after every recognized result, including no-mutation and
failure results. The immutable repair-control policy comes only from the validated manifest; operators
cannot supply a Gate id, policy field, or operation time. `completion_candidate` is a non-proof process
state, not completion, proof evidence, proof truth, or finalization authority.

`/np intake completion <claim-file>` accepts one bounded regular JSON file under the workspace path
policy. It requires fresh canonical `completion_candidate` and binds the validated CompletionClaim to
the current loop, committed sequence, round, Gate decision, and checkpoint. An exact canonical claim
is reused without changing its original provenance. A different claim for that candidate, a claim id
already bound elsewhere, stale candidate state, or partial or ambiguous storage fails closed. Output
contains only bounded identifiers and non-proof flags; it excludes the summary, source path, and hashes.
The command does not advance repair control, run verification, admit evidence, or create proof artifacts.

## Session ownership

One active supervisor owns a run through `.normproof/runs/<run-id>/session-lease.json`. Lease data is adapter-local process state with `proofEvidence: false` and `proofTruth: false`.

Internal supervisor lifecycle hardening is complete. Exclusive ownership covers every run mutation, and lease publication is complete-before-visible before the child process id is bound. `termination_unconfirmed` retains ownership and returns failure; ownership cleanup failure also becomes the final failed session and CLI result. Controlled packet delivery and delivery lifecycle settlement are complete. Explicit task and repair packet delivery requires `/np send task` or `/np send repair`; no packet is sent automatically. Every send confirms current lease ownership from durable state, including host match. Ownership cleanup waits for active run-mutating control work; unconfirmed control settlement retains ownership. Session state, leases, delivery records, child output, and cleanup results are process records, not proof evidence or proof truth.

A live local lease returns `run_in_use`; ownership from another host fails closed. An abandoned local lease is recovered only when both its recorded owner process and optional child process are definitely absent, never from elapsed time alone. If `childProcessMayExist` is true without a child process id, a child process may exist whose identity was not durably bound, so automatic recovery remains fail closed. Lease release checks the random ownership token before deleting the file.

### Safe manual recovery

If termination is unconfirmed or ownership cleanup fails, do not infer abandonment from the lease age. Use this diagnostic procedure:

1. Inspect the recorded host in `session-lease.json`.
2. On that host, inspect both the owner process id and child process id.
3. Confirm both processes are absent with operating-system process checks.
   If `childProcessMayExist` is true but no child process id is recorded, keep the lease unless independent host diagnostics positively confirm that no child remains.
4. Preserve a copy of `session-lease.json` for diagnosis.
5. Remove the lease manually only after confirmation.
6. Attach again with the same manifest.

Elapsed time alone is not sufficient for recovery, and ownership from another host remains fail closed. No automatic force-unlock command is provided.

## Durable status restoration

Reattaching to the same manifest validates the stored task record, checkpoints, verification results, gate result, repair packets, delivery records, and repair-result, reconciliation, and completion-claim records during restoration before child spawn. Delivery history is rebound to canonical task and repair packets during loading and restoration. Invalid, partial, stale, cross-run, cross-session, cross-manifest, or inconsistent bindings fail closed.

The restored status includes checkpoint count, latest checkpoint, latest verification command, latest gate status, latest repair packet, latest accepted repair result, reconciliation status, post-repair checkpoint, resulting gate, and latest valid bound delivery summary. Restoration reads verification pointer metadata without loading stdout or stderr bodies and does not rewrite stored records.

## Verification and gates

`/np checkpoint` records a bounded workspace observation. `/np verify` runs only an argv entry declared in the manifest allowlist and stores bounded stdout and stderr through pointer files plus exact command and exit-code evidence leaves. `/np gate` selects records deterministically and checks their checkpoint and workspace revision bindings.

Missing, invalid, stale, or inconsistent records do not become successful results. Gate status is a process decision for the supervised workflow; it is not terminal proof truth.

`/np repair` may store a repair packet only when the latest gate requires repair. The packet remains a supervisor-side process record. `/np send repair` separately checks the latest gate, checkpoint, workspace revision, and repair bindings; stale or superseded repairs cannot be sent.

## Repair result intake and one reconciliation

`/np intake repair <delivery-id> <result-file>` accepts only a bounded regular result file under
the workspace. The path is relative and physically contained; absolute, traversing, symlinked,
missing, directory, oversized, malformed, or unbound files fail closed. Intake requires one
canonical sent repair delivery, its bound repair packet and hash, matching run and target
checkpoint, and supported non-duplicate instruction kinds. The result remains an agent claim and
process record, never proof evidence or proof truth.

`/np reconcile repair <result-record-id>` performs one controlled pass and updates live session
status from the durable records it creates. Reconciliation identity is bound to the accepted
repair-result record id (`lastRepairResultReconciled` is true only when those identities match).
When an owned request cannot enter or complete canonical reconciliation (missing or cross-run
result, unbindable sources), a durable **attempt** audit process record is stored under
`reconciliation/attempts/`. Attempts never invent checkpoint, verification, or gate identities
and never mark a result reconciled. Blocked and failed **canonical** outcomes still store
reconciliation records without inventing gate identities when controlled observation partially
ran. The pass creates a post-repair checkpoint when possible, runs only the deterministic
allowlisted verification selected by the verification plan (from the source gate, repair
metadata, instructions, and manifest requirements—never equating evidence ids with command ids
permanently), builds a new gate when verification succeeds, and stores a reconciliation record.
An internal deterministic **repair round identity** is derived from run id, the **repair-bound
source Gate** id (never the latest Gate) and repair packet id; later delivery and result bindings
must preserve that identity, and mismatches
reject before new checkpoint, verification, gate, or canonical reconciliation mutation. The
verification plan includes that exact source Gate id in its deterministic hash. Late or
superseded repair sources are rejected at intake. Every stored repair result, attempt, and
canonical reconciliation is restored only after full binding validation. Status projects
`lastVerificationCommandId` and `lastVerificationRecordId` separately (compatibility field
`lastVerificationId` means command id only), attempt fields separately from canonical fields,
plus `currentRepairRoundId`, `repairRoundAwaitingReconciliation`, and
`repairRoundStoppedBeforeReconciliation`. Live and restored durable process projections use one
shared projector and must match for durable fields, including the canonical relative checkpoint
record path. After every run-mutating control outcome—including failures that still wrote process
records—the supervisor rebuilds durable state from stores; projection validation failure preserves
the original operation outcome, appends a distinct durable-state-invalid condition, restricts the
current child to status and exit, retains ownership until controlled shutdown, and keeps that
condition separate from child-input quarantine.
Trusted Gate validation is also required before repair construction; repair-result reuse and
reconciliation require full-bound validation. The agent claim does not select commands or
observations. A `continue_allowed` gate becomes `accepted_for_next_decision`; a
`repair_required` gate becomes `needs_repair`. The command stops there: it does not create, send,
or execute another repair packet.

An internal bounded repair control foundation now validates immutable policy snapshots, trusted
Gate decision identities, deterministic loop and round storage identities, explicit workflow
events, and pure transitions. Its transition records are append-only process data with an explicit
committed head. Restoration replays every committed transition and fails closed on a truncated
suffix, an extra round, counter rollback, or a state, event, intent, Gate, repair, delivery, result,
or reconciliation identity that does not match canonical records. Gate equivalence and substantive
progress are semantic measurements separate from canonical Gate identity; workspace-only change
does not reset the progress bound, and progress requires improvement without deterioration. Action
outcome, workflow outcome, and durable validation outcome remain separate and replayed. Canonical
counters cannot roll backward. Elapsed
time is derived for every committed transition from repair-control timestamps; absolute measurement
events are not retained. Verification duration derives only from bound reconciliation verification
records. Storage accounting covers only repair-control loop, head, round, and transition records.
Loop-scoped admission serializes each mutable write against the committed-head generation; reuse keeps
actual physical bytes, while creation and replacement use exact candidate bytes. The same owned-storage
snapshot is used before mutation and during restoration, so rejected writes leave durable records unchanged.
Initialization creates the loop definition, first round, and sequence-zero head as one admitted commit.
Canonical repair, delivery, result, reconciliation, Gate, workspace, and verification data derive every
round field change inside its generation-bound transition commit, and only transitions bound to that
round justify those fields. Repair-round identity is mandatory as soon as repair preparation binds a
packet and cannot be removed or replaced during delivery, result intake, reconciliation, or later
rounds. Later active rounds use the same
lifecycle; future rounds cannot be created independently, and stopped or completion-candidate loops are
immutable. Durable mutation and marker release are separate structured settlements. A partial write
reports retained recovery only after a contained validated write-after-read confirms the loop identity,
marker token, operational flag, and recovery flag. A missing, invalid, unreadable, or false-flag marker is
unconfirmed; a changed loop or token is ownership-lost and is never overwritten or removed. After
exclusive creation fails, only a proven active marker is busy and a validated recovery condition requires
recovery; an absent or unclassifiable marker returns `repair_control_admission_failed`. Admission
settlement is internal process control, not proof evidence. Busy requires a proven different-token active holder. A same-token creation failure is this invocation's uncertain acquisition: confirmed retention
uses `acquisition_recovery_retained`, while invalid or unclassifiable residual markers use
`acquisition_recovery_unconfirmed` and require recovery. Ownership changes during that retention use
`repair_control_admission_ownership_lost` with `ownership_lost`; process identity acquisition failure
before marker creation returns `repair_control_admission_failed` without invoking the writer or mutation.
Creation, inspection, and retention errors remain separately visible in the admission result.
Recovery-required acquisition explicitly
reports that the existing marker remains; active holders are busy, while unavailable, abandoned,
malformed, or reused process identities require recovery. Complete
initialization and complete generation-bound transition commit are the only repair-control mutations.
Runtime-owned high-level start, advance, approve, and stop operations restore canonical durable
state and bind events only from canonical Gate, repair, delivery, result, and reconciliation records.
Each high-level operation initializes or commits at most one generation, does not retry a stale
committed head, and returns action intent kinds without executing them. The four exact Supervisor
commands invoke these operations through run ownership, serialized control execution, and the shared
durable finalizer. Manual generation-bound Supervisor advancement is implemented.
Delivery-bound development repair-round identities are intentionally unsupported and rejected with
`repair_round_delivery_identity_unsupported`; archive or remove the old development run before reuse.
Supervisor integration discovers at most one contained repair-control loop, confirms its path is physically contained, hashes owned durable content, inspects admission and the committed head before and after replay restoration, and confirms the loop directory, identity, generation, sequence, admission state, and owned content are unchanged. A changed snapshot returns `repair_control_snapshot_changed`; ambiguous, invalid, busy, recovery-required, or uncontained state keeps its precise fail-closed reason. The same durable projector supplies initial restoration, read-only refresh, run-mutation finalization, session conversion, and comparison. Every recognized repair-control result uses run-mutation finalization once. Observation remains read-only and never acquires, retains, releases, or mutates admission. Readiness and advancement share one internal canonical decision. Readiness performs no mutation and never crosses into proof or finalization authority. Controlled execution consumes only a bounded readiness identity and retains no transition authority.
Stable status keys use the `repairControl` prefix; an absent loop renders null fields as `none` and restoration status as `absent`. The bounded readiness summary contains its readiness kind, next control kind, relevant intent kind, reason, and committed sequence. Invalid canonical data produces failed readiness and blocks further mutation while status and exit remain available.
Required approval is a non-terminal pause: delivery settlement cannot bypass it,
and approval advances once: the one approval transition advances to delivery-ready. A maximum-round stop remains in the
active round. Unknown delivery remains ambiguous while partially persisted delivery is
durable-state-invalid. Readiness intents remain process guidance. Canonical
action records and the next generation-bound transition remain the durable accounting path; no
separate durable intent record or command exists. Controlled intent execution and automatic bounded
advancement are implemented without adding durable authority.

## Explicit packet delivery

`/np send task` and `/np send repair` are the only delivery commands. Canonical JSON packets remain packet truth. The runtime validates eligibility, confirms durable lease ownership, and derives deterministic child-facing text; the adapter writes those exact projection bytes to child stdin under a bounded write deadline. Packet content does not pass through ordinary line classification and no extra agent instruction is appended.

Each eligible attempt is stored under `delivery/<delivery-id>/attempt.json` before the child write. A settled write adds `result.json` with `sent` or `failed`. When the write deadline expires before a definitive outcome, the attempt remains without a result and durable outcome is `unknown`. Unknown means partial child input cannot be ruled out; it is not sent, failed, acknowledgement, execution, or proof. The current child input enters quarantine allowing only `/np status` and `/np exit`. The same packet cannot be blindly resent in the same child session after an unknown outcome. A later attached session does not inherit the old live quarantine and may explicitly retry only after valid restoration and session-scoped rules. Child stdin has a lifecycle-level error observer that remains active after disposal begins and is removed only at final settlement; late errors cannot rewrite settled delivery outcomes. The internal active-operation settlement interval is finite and validated before child spawn. Projection bytes, hashes, and sizes are compatibility-locked and their committed fixtures bind through real canonical delivery storage. Delivery status does not prove agent receipt, understanding, execution, or repair success. Projection bodies and child output are not stored in delivery records, and all delivery proof flags remain false.

## Shutdown and terminal limits

`/np exit`, input close, supervisor disposal, `SIGINT`, `SIGTERM`, and `SIGHUP` use one idempotent shutdown sequence: close child stdin, wait for a bounded grace period, send `SIGTERM`, then send `SIGKILL` after another bounded wait if needed. Each process signal listener is installed once per invocation and repeated signals reuse the same settlement. Signal handlers and timers are removed when the session settles. The lease is released only after active run-mutating control work and child settlement are confirmed. Unconfirmed operation settlement or termination returns failure and retains ownership; lease cleanup failure also changes the final session and CLI result to failed. Committed integration tests lock that no post-release packet send can write a delivery record.

Pipe mode remains the default: `/np` control lines are consumed by the Supervisor, while ordinary
input lines are forwarded to child stdin and stdout/stderr are relayed separately. Explicit Linux
terminal mode creates a controlling PTY, forwards raw bytes, synchronizes initial and later dimensions,
and restores the outer terminal after normal exit, signals, forced termination, and owned failures.
Terminal output shares the child terminal stream so Supervisor lifecycle diagnostics do not interleave
with full-screen drawing during the active raw session.

Terminal shutdown observes and targets the controlled foreground process group and retains the controlling
Linux session identity for abandoned-lease checks. It requires complete supported inspection to confirm
leader and controlled-session absence, descriptor cleanup, listener removal, and outer-terminal restoration
before lease release. Inspection, signaling, cleanup, or restoration uncertainty retains ownership.
Descendants that deliberately detach from the controlled session or process group are not contained.
No terminal-local control endpoint, packet injection, keyboard automation, screen parsing, overlay,
or remote control is implemented; owner-local control can perform the explicit operator handoff
workflow without writing PTY bytes, and terminal screen content remains non-authoritative.

## Current boundaries

Canonical JSON packets remain packet truth. Controlled task and repair delivery is complete with explicit task and repair packet delivery; packets are not sent automatically and are not automatically executed. Repair packet constraints permit explicit delivery but prohibit automatic execution.

Automatic repair execution is not implemented.

Completion-claim intake is implemented through exact `/np intake completion <claim-file>`.

The internal `/np admit` Supervisor admission command is implemented for bounded non-proof process records. The exact internal `/np preview` command performs only the read-only in-memory non-proof evaluation described above. The proof-owned candidate and store remain internal and are reached only through the existing `/np publish` and `/np recover publication` controls.

Proof-owned durable publication and exact restoration are integrated through those existing Supervisor controls; the stable command only adapts invocation and output.

Ordinary Supervisor controls do not write `verdict.json` or `ledger.json`; sealed publication delegates final artifact creation to the proof-owned runtime. `verdict.json` and `ledger.json` remain proof-owned truth artifacts. Task records, session state, leases, checkpoints, observations, verification results, gate results, repair packets, hashes, meta files, agent output, and dogfood records are process records or diagnostics, not proof evidence or proof truth.

The completed internal session is recorded at `docs/dogfood/runs/2026-07-10-internal-supervisor-agent-session.md`. The explicit delivery session is recorded at `docs/dogfood/runs/2026-07-11-controlled-packet-delivery.md`. The lifecycle settlement exercise is recorded at `docs/dogfood/runs/2026-07-11-delivery-lifecycle-settlement.md`. The repair-result intake and single-reconciliation session is recorded at `docs/dogfood/runs/2026-07-12-repair-result-reconciliation.md`. Runtime advancement acceptance, manual Supervisor advancement, deterministic readiness, controlled intent execution, automatic bounded advancement, completion-claim intake, Supervisor evidence admission, read-only in-memory proof preview, the audited publication candidate, proof-owned atomic storage, internal `/np publish` / `/np recover publication`, stable attach, explicit task and repair operator handoff, local installed-package acceptance, and automated installed workflow dogfood are complete. The automated installed native workflow acceptance is implemented; the hands-on installed native workflow acceptance has not been performed. The bounded native Codex smoke in `docs/dogfood/installed-workflow.md` is an operator-run follow-up, not an executed smoke result. Run `npm run test:dogfood` for the one-archive repair-to-publication, fresh restart, recognized recovery, unsafe residual, cleanup, and installed handoff exercise. Use `docs/dogfood/installed-workflow.md` for the hands-on usability pass. Enforcement, registry publication, public release readiness, additional platform support, and completed human acceptance remain outside the current capability.
