# Development Plan

The product line is capability-based. The current implementation and tests are authoritative; this
document records only the compact development line and current bounded capability boundary.

## Compact product line

| Capability | Status |
| --- | --- |
| Controlled packet delivery | completed |
| Repair result intake and single reconciliation | completed |
| Bounded repair-control foundation | completed |
| Manual generation-bound supervisor advancement | completed |
| Deterministic intent fulfilment and execution readiness | completed |
| Controlled intent execution | completed |
| Automatic bounded repair advancement | completed |
| Completion-claim intake | completed |
| Supervisor evidence admission | completed |

The table is the active product line. The descriptions remain intentionally compact; the
implementation details belong to the current map, runbook, code, and tests.

## Established product line

| Capability | Completion signal |
| --- | --- |
| JSON protocol and checkpoint contracts | strict validators and fixtures pass |
| Terminal supervisor shell | an external child can attach and receive controlled input |
| Checkpoint and workspace evidence capture | bounded observations, revisions, and stale checks pass |
| Verification capture and gate result | allowlisted commands produce bounded pointers and a gate record |
| Repair packet flow | a repair packet is stored as a process record; execution remains prohibited |
| First internal supervisor session | task initialization, attach, checkpoint, verification, gate, repair storage, and exit are recorded |
| Internal lifecycle hardening | ownership, settlement, cleanup, and recovery boundaries are tested |
| Controlled packet delivery | explicit task and repair sends use canonical packets and bounded projections |
| Delivery settlement closeout | durable ownership, canonical binding, quarantine, and final settlement are locked |

The foundational supervisor capabilities are complete. Controlled packet delivery and its
settlement closeout are also complete. Their dogfood records remain historical observations, not
current specifications or proof evidence.

## Current supervisor boundary

The exact `/np observe final` command consumes `run-norm-context/context.json` and stores at most one `final-candidate-observations/<candidate-identity>.json`. `normProfile` accepts one safe single-segment profile selector; an explicit `enforcementMode` is rejected before ownership and child spawn. The canonical context separates the full command allowlist from required final commands, so optional allowlisted commands are never run automatically. Projection order is the initial bounded fingerprint, one validated context, task and bound process records, pure projection, and final bounded confirmation. `FinalCandidateObservation` reports final verification eligibility only and remains a non-proof process record, not proof evidence or proof truth.

The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly through shared admission and stores durable non-proof process records.

The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and final proof artifact commit; enforcement and the stable external entry remain unimplemented.

Canonical source replay, workspace freshness confirmation, historical attempt preservation, exact current-source selection, and frozen norm evidence target mapping are implemented within the Supervisor admission non-proof boundary.

The current internal entry is the manifest-driven supervisor documented in
`docs/runbooks/internal-supervisor.md`. It supports `/np status`, `/np send task`,
`/np send repair`, `/np checkpoint`, `/np verify`, `/np gate`, `/np repair`, `/np intake repair`,
`/np intake completion <claim-file>`, `/np reconcile repair`, `/np admit`, `/np preview`, `/np start`, `/np next`, `/np approve`, `/np stop`, `/np execute`, `/np run`, and `/np exit`.
Task, checkpoint, observation, verification, gate, repair, lease, delivery, hash, and meta files
are process records. `verdict.json` and `ledger.json` remain proof truth, and this flow does not
write them.

The future stable command direction is `np attach <agent-cli>`. The repair-control runtime does not
execute intents by itself; typed Supervisor controls may execute one exact intent through
`/np execute`. Restoration validates repair-result, reconciliation, and completion-claim records
as non-proof process state. Each projection builds one canonical durable snapshot: it restores
repair-control once, loads completion records once, and derives readiness and current completion
claim from the same restored history. Current-claim selection is pure and performs no file access.
Snapshot timing establishes an initial bounded file fingerprint before any canonical store loader and a second
bounded file fingerprint after all protocol loads; the two must match. Final confirmation covers the task packet
and meta plus every canonical process-record directory through bounded file identity confirmation without another
restoration or protocol load. It confirms the repair-control observation before the second bounded file fingerprint,
which is the projection's last durable store observation. Each file records device, inode, size, hash, mtimeNs, and
ctimeNs; each directory records directory path, device, inode, mtimeNs, and ctimeNs so persistent, partial, and ABA
changes fail closed.
Status uses read-only durable projection refresh. Run-mutating controls use run-mutation
finalization and rebuild the canonical durable projection once.

Lifecycle hardening is complete-before-visible: ownership is published before mutation, and
settlement must be confirmed before cleanup.
Explicit task and repair packet delivery is complete. `termination_unconfirmed` retains ownership,
and ownership cleanup failure produces a failed session.
All supervisor records are process records, not proof evidence or proof truth.

The interface is line-oriented and pipe-based and owns only the direct child. Full terminal
control and detached workspace-mutating descendants are unsupported. Unknown child writes are
quarantined to status and exit for the current child; they are not sent, failed, acknowledged,
executed, or proof. Ownership is retained until operation and child settlement are confirmed.

## Current capability

The bounded repair-control foundation is completed. Its internal runtime owns immutable bounded
policy snapshots, deterministic loop and trusted Gate decision identities, explicit validated
states and events, pure transitions that emit non-proof action intents, append-only transition
records with a committed head, exact durable-round reachability and identity binding, replay
restoration, semantic Gate equivalence, substantive progress detection, and monotonic counters.
Required approval is a non-terminal pause that moves delivery into a distinct reachable state only
once; delivery settlement cannot bypass it. Maximum-round stops retain the active durable round.
Elapsed time is derived for every committed transition, verification duration is bound to canonical
reconciliation verification records, and the storage budget covers repair-control-owned records only.
Loop-scoped admission serializes storage calculation and mutation against the committed-head generation:
reuse retains physical bytes, while creation and replacement use exact candidate bytes. Complete commits
and restoration share one owned-storage snapshot, and rejection occurs before durable mutation.
Initialization is one admitted commit that creates the loop definition, initial round, and sequence-zero
head under one exact storage calculation. Round fields are derived from canonical records and committed
with their justifying generation-bound transition. A later active round supports the same lifecycle as
the first, while future rounds cannot be created independently and terminal loops are immutable.
Complete initialization and complete generation-bound transition commit are the only mutation
capabilities. Mutation outcome and marker release are separate structured facts. Recovery-required
acquisition reports that the existing marker remains. An unknown mutation reports retained recovery
only after a contained validated write-after-read confirms the loop identity, acquisition token,
operational flag, and recovery flag. Missing, invalid, unreadable, or false-flag markers are unconfirmed;
a changed loop or token is ownership-lost. Exclusive creation errors are classified by post-failure
marker inspection: only a proven active holder is busy, a validated recovery condition requires recovery,
and an absent or unclassifiable marker returns `repair_control_admission_failed`. Admission settlement is
internal process control, not proof evidence. Busy requires a proven different-token active holder. A
same-token creation failure is this invocation's uncertain acquisition: confirmed retention uses
`acquisition_recovery_retained`, while invalid or unclassifiable residual markers use
`acquisition_recovery_unconfirmed` and require recovery. Ownership changes during that retention use
`repair_control_admission_ownership_lost` with `ownership_lost`; process identity acquisition failure
before marker creation returns `repair_control_admission_failed` without invoking the writer or mutation.
Creation, inspection, and retention errors remain separately visible in the admission result.
Process-instance inspection distinguishes active,
unavailable, abandoned, and reused process identities. Repair-round identity is
mandatory from repair preparation onward, and each durable field is justified only by transitions of
its own round. Delivery-bound development identities are unsupported and rejected as
`repair_round_delivery_identity_unsupported`; operators must archive or remove the old development run
before reuse. Concurrency tests synchronize on confirmed admission acquisition rather than timing.
Every ordinary successful commit releases admission and restores immediately.
Substantive progress requires an
improvement without deterioration. Action, workflow, and durable validation outcomes remain
separate replayed semantics, including distinct unknown and partially-persisted delivery outcomes.

Supervisor integration uses single-loop discovery, stable full-content admission/head/directory observation, existing replay restoration, and the shared durable process projector used by restoration, read-only refresh, and run-mutation finalization; ambiguous, invalid, busy, recovery-required, snapshot-changed, or uncontained state fails before child spawn or after a run mutation. Manual generation-bound Supervisor advancement is implemented through `/np start`, `/np next`, `/np approve`, and `/np stop`. Each exact command calls one stable runtime operation and initializes or commits at most one durable generation. Stable runtime operations capture operation time internally. Canonical prerequisites and approval pauses block without mutation. `/np stop` affects only the repair-control loop, while `/np exit` owns session shutdown. Readiness intents remain process guidance. Deterministic intent fulfilment and execution readiness are implemented as a read-only projection from the canonical decision shared with advancement. It distinguishes advance, controlled action work, external wait, approval, terminal state, and failure. Controlled intent execution is implemented through exact `/np execute`: one fresh readiness decision selects at most one exact-bound repair preparation, delivery, or reconciliation; the command reuses canonical operations and records, never advances a generation, and never retries, polls, approves, stops, or calls `/np next`. Binding changes fail closed, exact existing work is reused, and unknown delivery preserves quarantine without resend. Automatic bounded repair advancement is implemented through exact `/np run`. Every internal step starts from fresh canonical readiness and performs one exact-bound action or commits at most one generation. The invocation has a fixed internal ceiling of 16 steps and stops on external wait, approval, terminal state, reconciliation attempt, unknown delivery, failure, recovery requirement, no progress, or the fixed ceiling. Initialization, approval, repair-result intake, completion-claim intake, and session exit remain explicit. Actions and generations retain separate durable boundaries. No driver record or enclosing transaction exists. Exact `/np intake completion <claim-file>` requires fresh canonical `completion_candidate`, binds one CompletionClaim to the loop sequence, round, Gate decision, and checkpoint, reuses only matching canonical content, and fails closed on stale, conflicting, partial, or ambiguous storage. It changes no repair-control generation and grants no proof authority. The compact Supervisor capability line includes bounded durable non-proof admission plus read-only in-memory proof evaluation and ledger preview. The proof-owned candidate and atomic store are sealed. Internal `/np publish` and `/np recover publication` provide Supervisor publication control and bounded recovery. Enforcement and the stable public entry remain outside it. Run-mutation finalization refreshes the bounded process projection once after each recognized outcome, while `/np status` uses read-only refresh.

## Not implemented

The read-only terminal proof preview and proof-owned projection of canonical file-backed admitted
evidence are implemented. Multi-command aggregate-only admission remains blocked before proof
evaluation because it has no canonical file-backed source for each target.

Enforcement and the stable public entry
remain unimplemented.

An audited proof publication candidate is implemented. It rebuilds one canonical final integrated `RunInputs`, performs one primary and one independent evaluation through the shared Proof Kernel, rebuilds the ledger with the final checkpoint creation time, validates both ledgers with the existing artifact contract, and binds environment-independent canonical bytes, hashes, sizes, identities, and the fixed `final-proof-summary.json` path. A proof-owned atomic store writes those exact audited bytes under `proof-publications/committed/<candidate-identity>/`; competing mutations serialize through exclusive no-replace promotion via the transient non-authoritative `proof-publications/pending/.publication-mutation` directory without cleanup, lease, retry, or owner metadata. `current-proof-publication.json` is the single commit point, and a committed or pending directory without a valid current record is not proof truth. Read-only inspection restores and deeply freezes the exact current verdict, ledger, and `FinalProofSummary`, while publication returns `published`, `not_published`, or `unknown` and retains ambiguous state. Production publication authority is sealed inside the controlled application operation that captures canonical inputs and reconstructs expected identities; final authorization is mandatory for new and reused publications and binds store-supplied input and candidate identities plus session ownership, child absence, and freshness. Session ownership confirms the lease without requiring a child process id and is used for control-only recovery, post-settlement publication, and durability confirmation; child-bound ownership remains required for live-child operations. Intentionally childless startup retains a session-owned lease without child-possible state. Commit durability uncertainty is recorded as a non-proof residual under pending before current-file mutation and survives process restart so readable current bytes cannot become startup valid until recovery clears it. Lifecycle classifies clean only when both the publication root and current are absent; an existing publication root must be an ordinary directory containing exactly pending and committed ordinary directories. Recovery reconfirms session ownership, child absence, recapture, fingerprint, and identity/artifact match after store durability work. Internal `/np publish` and `/np recover publication` complete the final-proof lifecycle. Enforcement and the stable external entry remain unimplemented.

These boundaries must remain explicit until their ownership and proof semantics are implemented.
