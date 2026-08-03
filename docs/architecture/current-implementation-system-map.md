# Current Implementation System Map

This document records implemented ownership and current boundaries. It is not a roadmap and does not assign a product version. Code, contracts, and tests are executable truth.

## Authority and proof boundary

NormProof is a host-neutral Norm Engineering Runtime with a detachable proof kernel. It evaluates
whether a host completion claim is supported by explicit evidence; it does not perform the host
task. Host final answers are low-authority claim evidence: they can prove that a host answered, but
cannot prove task completion or replace required deterministic or trusted task-source evidence.

`verdict.json` is the terminal machine verdict and `ledger.json` is the proof accounting artifact.
`report.md`, `run-trace.jsonl`, context bundles, review results, repair packets, checkpoints,
observations, session state, hashes, meta files, and agent claims are process, audit, or advisory
records. They are not proof truth.

## Layer ownership

| Layer | Current responsibility |
| --- | --- |
| `src/contracts` | Shared DTOs, artifact paths, validators, parsers, and stable exports. |
| `src/core` | Host-agnostic evidence binding, proof gaps, ledgers, verdict derivation, and summaries. |
| `src/engine` | Norm execution, obligation evaluation, gate evaluation, Task IR, and advisory builders. |
| `src/runtime` | Validated orchestration, process-record stores, and proof-owned publication storage and inspection. |
| `src/adapters` | Filesystem, CLI, process, workspace, capture, and host boundaries; adapters collect data and never decide proof truth. |
| `src/manifest` | Manifest and profile loading. |
| `src/policy` | Enforcement and repair/resume policy decisions. |
| `norm-packs` and `norm-sources` | Domain obligations, source cards, and proposal material. |
| `test` | Executable contracts, regression tests, fixtures, and benchmark guards. |

## Sidecar proof kernel

The proof kernel is implemented by the core and engine proof modules and the sidecar/check-run runtime. `RunInputs` remains frozen to `runId`, `taskText`, `taskAllowsMutation`, and `evidences`.
Evidence pointers are metadata-only until a specific closure rule or verifier explicitly loads
content. Missing, denied, invalid, oversized, or stale evidence remains a proof gap.

## Terminal supervisor
Supervisor admission persists one bounded canonical source beside each record and requires exact replay of eligibility, candidates, shared output, audit, binding, and record identity. Workspace freshness is confirmed around publication. Current selection uses source identity plus the confirmed workspace revision without invalidating replayable history, and candidate targets come from frozen norm evidence requirements and obligation authority. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged.
The exact `/np observe final` command consumes `run-norm-context/context.json` and stores at most one `final-candidate-observations/<candidate-identity>.json`. `normProfile` accepts one safe single-segment profile selector; an explicit `enforcementMode` is rejected before ownership and child spawn. The canonical context separates the full command allowlist from required final commands, so optional allowlisted commands are never run automatically. Projection order is the initial bounded fingerprint, one validated context, task and bound process records, pure projection, and final bounded confirmation. `FinalCandidateObservation` reports final verification eligibility only and remains a non-proof process record, not proof evidence or proof truth; `verdict.json` and `ledger.json` stay proof-owned. The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly through shared admission and stores durable non-proof process records. One host-neutral evidence admission capability is implemented and remains the sole owner of admission policy, disposition, decision, and audit semantics. It validates explicit eligibility and bounded candidate metadata, then returns immutable deterministic admitted and rejected buckets with a deterministic audit. The audit independently recomputes result, pointer, rejection, ordering, uniqueness, eligibility, boundary, authority, source-kind, hash, size, path, and canonical-hash invariants. It performs no file access, command execution, `RunInputs` mutation, proof evaluation, verdict or ledger writing, or artifact publication. The compatibility adapter evaluates workflow prerequisites, makes one shared runtime call, and performs DTO conversion. For its exact stable contract and supported contract version only, the adapter accepts the historical SHA-256 prefix format of 3 to 63 lowercase hexadecimal characters; neutral callers require canonical 64-character lowercase SHA-256 metadata. Workflow records remain outside the shared contract. The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and final proof artifact commit; enforcement remains unimplemented; the stable source attach command delegates to this lifecycle.
The implemented terminal supervisor is a terminal-first proof sidecar and agent supervisor. Its
stable source-level contract is `np attach --manifest <task-manifest> -- <agent-cli> [args...]`,
with the exact `.normproof/task.json` convenience rule. Linux native terminal selection is
`np attach --terminal --manifest <task-manifest> -- <agent-cli> [args...]`. The previous internal entry remains
`tsx src/adapters/cli-supervisor/cli.ts --manifest <task-manifest> -- <agent-cli> [args...]`.
The same command contract is compiled to the private package bin `np`. The local archive contains compiled product JavaScript and required profile resources, exposes no package imports, and passes isolated installation on Node.js 24 and Linux. Automated installed workflow dogfood uses one
inspected archive and installation for repair-to-publication, restart, recognized recovery, unsafe
residual handling, and cleanup. The same archive also passes installed PTY acceptance for TTY identity,
raw bytes, dimensions, resize, exit propagation, and lease cleanup. Registry publication, public release readiness, additional platform
support, and completed human usability acceptance remain outside the current capability.
The active plan is `docs/architecture/normproof-v2-plan/`; the operator procedure is `docs/runbooks/internal-supervisor.md`.
Implemented controls include `/np status`, `/np send task`, `/np send repair`, `/np handoff task`, `/np handoff repair`, `/np confirm handoff <handoff-id>`, `/np checkpoint`, `/np verify <command-id-or-alias>`, `/np gate`, `/np repair`, both explicit repair-result intake forms, `/np reconcile repair <result-record-id>`, `/np admit`, `/np preview`, `/np start`, `/np next`, `/np approve`, `/np stop`, `/np execute`, `/np run`, and `/np exit`. Completion intake is exactly `/np intake completion <claim-file>`.

Independent local control is implemented as `np control --manifest <task-manifest> -- /np <operation> [args...]`. It is Linux-only and owner-local: the client resolves the stable-attach manifest and run root, reads one validated `local-control-endpoint.json`, and connects only to its owner-only `control.sock`. The descriptor binds the run, session, host, user, Supervisor PID, Linux process-start identity, endpoint identity, and independent secret; PID reuse, foreign identity, unsafe paths, malformed records, stale state, and uncertain inspection fail closed. One bounded request and response are allowed per connection, with at most 1,024 accepted request identities per endpoint; operation status and durable mutation are projected separately, and read-only uncertainty remains `not_started`. Pipe and local requests share the same parsed command, ownership, mutation, action, delivery, publication, and shutdown boundaries. Local control is operational process state, not proof truth.
Pipe transport remains the default and preserves the line-oriented `/np` command interface. Linux PTY transport is implemented only after explicit `--terminal` selection, TTY preflight, and complete supported Linux procfs visibility. Pipe and terminal sessions use one narrow common Agent session boundary and one confirmed Agent session settlement fact shared by ordinary shutdown and publication child-absence checks; proof evaluation and publication authority remain independent of transport. Terminal mode forwards raw input from the outer terminal data listener without `/np` interception, treats internal Supervisor line submission as a no-op, synchronizes resize, restores the outer terminal, and settles the controlled foreground process group through complete inspection before lease release. Unreadable or malformed process metadata retains ownership, and descendants that deliberately detach from that session or group remain outside containment.

Terminal local control never writes PTY bytes, calls the terminal input primitive, or parses screen content. Terminal task or repair delivery returns `handoff_required` with no mutation or delivery record. Explicit `/np handoff task`, `/np handoff repair`, and `/np confirm handoff <handoff-id>` use the same owner-local endpoint and store bounded packet- and session-bound process records without touching the PTY. Endpoint startup follows lease, restoration, publication projection, and session identity establishment but precedes child spawn or raw mode; secure shared-temporary fallback, stale runtime removal, and lifecycle-long server/socket error ownership are validated fail-closed seams. Shutdown stops admission, settles accepted work, removes socket and descriptor resources, and releases the lease only after confirmed cleanup; cleanup uncertainty retains ownership. Remote control is not implemented; daemon operation, keyboard automation, overlays, and screen parsing remain unsupported.

The repair-control runtime does not execute intents by itself. Typed Supervisor controls may execute one exact intent through `/np execute`; `/np run` coordinates only the existing bounded operations and generation commits.
Restoration validates repair-result, reconciliation, and completion-claim records as non-proof process state. Each projection builds one canonical durable snapshot: it restores repair-control once, loads completion records once, and derives readiness and current completion claim from the same restored history. Snapshot timing establishes an initial bounded file fingerprint before any canonical store loader and a second bounded file fingerprint after all protocol loads; the two must match. Final confirmation covers the task packet and meta plus every canonical process-record directory through bounded file identity confirmation without another restoration or protocol load. It confirms the repair-control observation before the second bounded file fingerprint, which is the projection's last durable store observation. Each file records device, inode, size, hash, mtimeNs, and ctimeNs; each directory records directory path, device, inode, mtimeNs, and ctimeNs so persistent, partial, and ABA changes fail closed. Current-claim selection is pure and performs no file access. `/np status` uses read-only durable projection refresh.
Run-mutating controls use run-mutation finalization, which preserves approved live safety state and rebuilds the canonical durable projection once.

## Supervisor process records

The process-record layout is rooted at `.normproof/runs/<run-id>/`:

```text
session-lease.json
task/task-packet.json  task/meta.json
run-norm-context/context.json
checkpoints/<checkpoint-id>.json
observations/observation-<checkpoint-id>.json
verification/<command-id>/<record-id>/{result.json,meta.json,stdout.txt,stderr.txt}
gate/<gate-id>.json
gate/<gate-id>.meta.json
repair/<repair-packet-id>.json
repair/<repair-packet-id>.meta.json
delivery/<delivery-id>/{attempt.json,result.json}
operator-handoff/preparations/<handoff-id>.json
operator-handoff/confirmations/<handoff-id>.json
repair-result/<result-record-id>.{json,meta.json}
completion-claim/<record-id>.{json,meta.json}
final-candidate-observations/<candidate-identity>.json
supervisor-evidence-admissions/<attempt-id>/{eligibility.json,attempt.json,result.json,audit.json,binding.json}
reconciliation/<result-record-id>.json
reconciliation/attempts/<attempt-id>.json
repair-control/<loop-id>/{loop.json,head.json}
repair-control/<loop-id>/rounds/<round-storage-id>.json
repair-control/<loop-id>/transitions/<sequence>.json
```

Records are validated before use, bound to run/session/checkpoint/workspace state, ordered deterministically, and fail closed when missing, invalid, stale, partial, or inconsistent. Verification output is bounded and stored through pointer files. Canonical JSON packets are packet truth; deterministic projections are child-facing text. A sent delivery proves only a completed child-input write, never receipt, understanding, execution, repair success, or proof.

Operator handoff preparations and confirmations are non-proof records. Preparation identifies the current task or repair packet and gives the operator a contained path and next action; confirmation records only the operator claim that the transfer occurred. Both bind the active run and session to the exact packet id, packet hash, packet-bytes hash, path, manifest, and norm context; repair records also bind the current repair round and generation. Stale, foreign-session, superseded, conflicting, or path-escaping state is rejected. A confirmed repair handoff is the `operator_handoff` alternative to the `supervisor_delivery` dispatch binding and binds repair-result intake through `/np intake repair handoff <handoff-id> <confirmation-id> <result-file>` without becoming Agent receipt, repair success, evidence admission, or proof truth.

Implemented hardening includes physical path containment, pre-write validation, gate-time workspace
freshness, controlled storage failures, a hard byte ceiling, and verification pointer integrity.

Hardening markers: physical path containment; pre-write validation; gate-time workspace freshness;
controlled storage failures; hard byte ceiling; verification pointer integrity.

Ownership is complete-before-visible and retained until operation and child settlement are
confirmed. `termination_unconfirmed` retains ownership; cleanup failure becomes a failed session.
Unknown writes quarantine the current child to status and exit only. They are not sent, failed,
acknowledged, executed, or proof, and cannot be blindly retried in that child session. These
process records are not proof evidence or proof truth.

Completion-claim intake accepts one validated CompletionClaim only for fresh canonical
`completion_candidate`. Its deterministic pair binds the run, loop, sequence, round, Gate decision,
and checkpoint. Exact content reuses original provenance; stale, conflicting, partial, or ambiguous
state fails closed. Supervisor output excludes the claim summary and hashes.

Repair result intake accepts one repair result only from a canonical sent repair delivery or an
explicitly confirmed operator handoff. Its claim is bound to the repair packet, target checkpoint,
session, source file hash, and canonical packet hash; handoff claims additionally bind the handoff,
confirmation, repair generation, and packet bytes. Intake rejects late or superseded sources when a
later sent repair, accepted result,
reconciliation, or repair packet has already moved the open round. Early owned reconcile failures
before canonical observation persist attempt audit records under `reconciliation/attempts/`; those
records never mark a result reconciled and never invent controlled-observation identities. One
single reconciliation binds the repair-metadata source Gate (not the latest Gate), derives a
deterministic verification plan whose hash includes that Gate id, creates a repair checkpoint
when possible, runs only the selected allowlisted verification commands, builds a fresh gate when
verification succeeds, and stores a non-proof record with nullable gate and checkpoint identities
on blocked or failed outcomes. Repair results are fully bound before use (run, sent delivery,
packet, target checkpoint, source Gate, round identity). Live and restored durable projections
share one projector: separate verification command and record ids, attempt vs canonical fields,
and `proofArtifactsWritten=false`. Every stored attempt and reconciliation is loaded only after
full binding validation. Post-mutation finalization rebuilds durable state after every mutating
outcome; validation failure is fail-closed, reports both the operation outcome and durable
validation outcome, and restricts the current child to status and exit. Trusted Gate validation is
shared across repair construction, repair-result binding, reconciliation, projection, and the
internal bounded repair control foundation. That foundation stores an immutable bounded policy,
derives deterministic loop and trusted Gate decision identities, separates action, workflow, and
durable validation outcomes, emits action intents from a pure transition function, and restores
append-only transition history by replay against an explicit committed head. Restoration rejects
truncated suffixes, unreferenced rounds, counter rollback, and state, event, or intent identities
that do not match canonical round records. Canonical Gate identity remains distinct from semantic
Gate equivalence and substantive progress; workspace churn alone is not progress. Accumulated counters are monotonic and reconciliation accounting uses explicit deltas.
Each retained state is reachable from initialization; before-delivery approval advances once into
delivery-ready state, so another approval cannot emit a duplicate send intent. The manual workflow
still stops without creating or sending another repair packet. Runtime-owned high-level start,
advance, approve, and stop operations use the same restoration, canonical bindings, transition,
and generation-bound commit path; one operation initializes or commits at most one generation.
Manual generation-bound Supervisor advancement is implemented through `/np start`, `/np next`,
`/np approve`, and `/np stop`. The commands reuse run ownership, serialized control execution, the
stable runtime operations, run-mutation finalization, and canonical projection. Readiness intents
remain process guidance. Controlled intent execution is implemented through exact `/np execute`, which
performs at most one fresh exact-bound action and never commits a generation. Automatic bounded repair
advancement is implemented through exact `/np run`, with fresh readiness per step and a fixed ceiling.
Required approval cannot be bypassed by delivery settlement: approval pauses are
non-terminal, advance once to delivery-ready, and only that state accepts delivery settlement. A
maximum-round stop remains bound to its active durable round. Elapsed time is derived for every
committed transition from repair-control timestamps; absolute measurement events are not retained.
Verification duration derives only from bound reconciliation verification records. The storage budget
covers only repair-control loop, head, round, and transition records. A loop-scoped admission boundary
serializes every mutable write against the committed-head generation; reuse retains physical bytes, while
creation and replacement use exact candidate bytes. The shared owned-storage snapshot is used before
mutation and during restoration, so accepted concurrent writes cannot exceed policy. Initialization
creates the loop, first round, and sequence-zero head in one admitted commit. Every later round field is
derived from canonical records and committed with its generation-bound transition, and only transitions
bound to that round justify its durable fields. Repair-round identity is mandatory from repair
preparation onward and cannot disappear during delivery, result intake, reconciliation, or later rounds. The same lifecycle
remains usable in later active rounds, a future round is created only by its entering transition, and
terminal loops are immutable. Mutation outcome and admission release are explicitly settled as separate
facts: complete initialization and complete transition commit are the only mutations; recovery-required
acquisition reports the retained existing marker; an unknown mutation claims retention only after a
contained validated write-after-read confirms loop identity, acquisition token, operational state, and
the recovery flag. Missing, invalid, unreadable, or false-flag retention is unconfirmed, while a changed
loop or token is ownership-lost and does not overwrite another marker. After exclusive creation fails,
only a proven active marker is busy and a validated recovery condition requires recovery; an absent or
unclassifiable marker returns `repair_control_admission_failed`. Admission settlement is internal process
control, not proof evidence. Busy requires a proven different-token active holder. A same-token creation
failure is this invocation's uncertain acquisition: confirmed retention uses
`acquisition_recovery_retained`, while invalid or unclassifiable residual markers use
`acquisition_recovery_unconfirmed` and require recovery. Ownership changes during that retention use
`repair_control_admission_ownership_lost` with `ownership_lost`; process identity acquisition failure
before marker creation returns `repair_control_admission_failed` without invoking the writer or mutation.
Creation, inspection, and retention errors remain separately visible in the admission result.
An active valid marker is busy, while unavailable, abandoned, malformed,
or reused process identity requires recovery. Delivery-bound development repair-round identities are
rejected as `repair_round_delivery_identity_unsupported` and require the old development run to be
archived or removed before reuse. Concurrency tests synchronize on acquired ownership instead of
scheduling timing. Every ordinary successful commit restores immediately. Semantic progress requires an improvement with no deterioration in Gate status or
unresolved and failed semantic dimensions. Unknown delivery remains ambiguous, whereas partially
persisted delivery is durable-state-invalid.

## Compatibility surfaces

The project-development capability map at
`docs/architecture/project-development-feedback-capability-map.md` is retained at its established
path because executable tests and compatibility records address it directly. It owns detailed
metadata capability history; it is not a second current architecture. The module map and v1
self-development runbook are under `docs/compatibility/project-development/`.

The compatibility workflow remains available but is not the primary terminal-supervisor entry and
does not define new proof semantics. Its metadata, command output, and previews cannot write the
proof truth artifacts.

## Current boundaries

Supervisor integration uses one contained loop discovery, stable full-content admission/head/directory observation, the existing replay restoration path, and the shared durable process projector used by restoration, read-only refresh, and run-mutation finalization. Ambiguous, invalid, busy, recovery-required, snapshot-changed, or physically uncontained repair-control state fails before child spawn or after a run mutation. Repair-control fields in session and status remain projections of process records, not proof evidence or proof truth.

Runtime start, advance, approval, stop, and readiness operations are accepted at the stable repair-control boundary and capture operation time internally. Readiness and advancement share one internal canonical decision over stable restoration, committed transition history, policy, elapsed time, and action-specific canonical records. Readiness is read-only and distinguishes advance, controlled action work, external wait, approval, terminal state, and failure. The Supervisor durable projector refreshes its bounded readiness summary after every run mutation and exposes it through `/np status`. Manual generation commands initialize or commit at most one durable generation. Exact `/np execute` confirms ownership, derives fresh readiness inside serialized control execution, and performs at most one selected repair preparation, delivery, or reconciliation without advancing the generation. It reuses existing builders, delivery settlement, reconciliation, canonical stores, session updates, quarantine, and run-mutation finalization. Exact existing work is reused; changed binding, failed readiness, and invalid canonical state fail closed. Automatic bounded repair advancement is implemented through exact `/np run`. Every internal step starts from fresh canonical readiness and performs one exact-bound action or commits at most one generation. The invocation has a fixed internal ceiling of 16 steps and stops on external wait, approval, terminal state, reconciliation attempt, unknown delivery, failure, recovery requirement, no progress, or the fixed ceiling. Initialization, approval, repair-result intake, completion-claim intake, and session exit remain explicit. Actions and generations retain separate durable boundaries. No driver record or enclosing transaction exists. Run-mutation finalization runs once after the invocation. `/np stop` stops only the repair-control loop; `/np exit` remains the session shutdown command. Exact `/np intake completion <claim-file>` requires fresh canonical `completion_candidate`, derives record identity from the loop sequence, round, Gate decision, and checkpoint, reuses only matching canonical content, and fails closed on conflicts, stale state, partial pairs, or ambiguity. CompletionClaim records and their bounded session projection remain non-proof process state.
The read-only terminal in-memory proof evaluation, ledger preview, and proof-owned projection of canonical file-backed admitted
evidence are implemented. Multi-command aggregate-only admission remains blocked before proof evaluation because it has no canonical file-backed source for each target.

An audited proof publication candidate is implemented. It rebuilds one canonical final integrated `RunInputs`, performs one primary and one independent evaluation through the shared Proof Kernel, rebuilds the ledger with the final checkpoint creation time, validates both ledgers with the existing artifact contract, and binds environment-independent canonical bytes, hashes, sizes, identities, and the fixed `final-proof-summary.json` path. A proof-owned atomic store writes those exact audited bytes under `proof-publications/committed/<candidate-identity>/`; competing mutations serialize through exclusive no-replace promotion via the transient non-authoritative `proof-publications/pending/.publication-mutation` directory without cleanup, lease, retry, or owner metadata. `current-proof-publication.json` is the single commit point, and a committed or pending directory without a valid current record is not proof truth. Read-only inspection restores and deeply freezes the exact current verdict, ledger, and `FinalProofSummary`, while publication returns `published`, `not_published`, or `unknown` and retains ambiguous state. Production publication authority is sealed inside the controlled application operation that captures canonical inputs and reconstructs expected identities; final authorization is mandatory for new and reused publications and binds store-supplied input and candidate identities plus session ownership, child absence, and freshness. Session ownership confirms the lease without requiring a child process id and is used for control-only recovery, post-settlement publication, and durability confirmation; child-bound ownership remains required for live-child operations. Intentionally childless startup retains a session-owned lease without child-possible state. Commit durability uncertainty is recorded as a non-proof residual under pending before current-file mutation and survives process restart so readable current bytes cannot become startup valid until recovery clears it. Lifecycle classifies clean only when both the publication root and current are absent; an existing publication root must be an ordinary directory containing exactly pending and committed ordinary directories. Recovery reconfirms session ownership, child absence, recapture, fingerprint, and identity/artifact match after store durability work. Internal `/np publish` and `/np recover publication` complete the final-proof lifecycle. Enforcement remains unimplemented; the stable source attach command delegates to this lifecycle.
The older project-development metadata surfaces also do not perform real unrestricted file
scanning, arbitrary file reading, command execution, command-output validation, diff validation,
Continuous Integration invocation/log reading/output validation, proof evidence binding, ledger
writing, obligation closure, or completion finalization.

## Documentation ownership
`STRUCTURE.md` owns repository structure and dependency direction. `NER_ARCHITECTURE.md` owns the
concise long-term architecture. The v2 plan owns the compact product line and supervisor design.
Compatibility maps own historical metadata detail. Research and completed implementation records
are navigated from `docs/research/` and `docs/archive/`.
