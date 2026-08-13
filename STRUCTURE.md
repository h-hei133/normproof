# NormProof Structure

This document defines current repository structure, dependency direction, public artifact names,
and stable structure rules. It does not authorize behavior, proof, artifact, or benchmark changes.

## Directory Purpose

- `src/contracts`: shared contracts, artifact paths, validators, parsers, and DTO shapes.
- `src/contracts/base/workspace-config.ts`: where a workspace's NormProof configuration lives, as relative paths. One owner because four modules must agree on it — `init` writes these paths, the judge reads them, and both gates look for their rule file. It touches no filesystem; resolution stays with the containment owner.
- `src/core`: host-agnostic proof state, evidence binding, proof gaps, ledgers, verdicts, and summaries.
- `src/engine`: obligation evaluation, norm execution, gates, Task IR, artifact requirements, review, audit, and advisory builders.
- `src/runtime`: orchestration and validated process-record stores.
- `src/runtime/completion-gate`: the pure decision that turns a proof verdict into a host-facing allow or block, and renders the open obligations as a repair path. It reads a verdict and never produces one.
- `src/contracts/hooks`: the shared host-agent hook wire shapes the completion gate reads and writes.
- `src/adapters/sidecar-file/module-graph.ts`: extraction of the module dependency graph a workspace declares, by scanning static import and export specifiers. It reads declared edges, not resolved ones; path aliases and dynamic imports are outside what it can see.
- `src/runtime/agent-task`: task packet construction and non-proof task record storage.
- `src/runtime/agent-completion`: canonical completion-candidate binding, pure current-claim selection, validated record loading, and non-proof CompletionClaim storage. `candidate.ts` owns candidate identity, snapshot binding, and selection without file access.
- `src/runtime/operator-handoff`: deterministic preparation and confirmation contracts, exact packet and session binding, bounded contained record loading, no-replace storage, freshness checks, and current non-proof projection.
- `src/runtime/agent-reconciliation/dispatch.ts`: the closed repair dispatch binding for Supervisor delivery or confirmed operator handoff.
- `src/runtime/repair-control`: bounded policy, identities, pure transitions, committed heads, canonical binding, measurements, admission, complete commits, restoration, read-only observation, canonical durable snapshot construction, shared canonical readiness decision, and high-level advancement of non-proof process records. Its root entry exposes high-level start, advance, approve, stop, readiness, and durable snapshot operations, their safe result types, and policy validation.
- `src/runtime/repair-control/readiness`: the internal shared canonical decision, canonical durable snapshot construction, and the stable bounded read-only readiness projection.
- `src/contracts/proof-publication-store`: strict proof publication commit record, result, path, limit, and boundary validators.
- `src/runtime/proof-publication-store`: sealed production publication entry, anchored inspection, no-replace materialization, and platform capability.
- `src/adapters/cli-supervisor/proof-publication`: internal `/np publish` and `/np recover publication` command execution and safe output.
- `src/adapters/cli-supervisor/operator-guidance`: read-only unified workflow guidance derived from the existing Supervisor projections; it owns no durable state, command execution, or proof authority.
- `src/adapters/cli-supervisor/stable-attach`: stable command parsing, manifest resolution, output framing, exit ownership, and delegation to the existing internal attach lifecycle.
- `src/adapters/cli-supervisor/control-execution.ts`: one shared parsed Supervisor command execution boundary for pipe lines and local structured requests, including ownership, mutation serialization, action handling, and safe result projection.
- `src/adapters/cli-supervisor/local-control`: owner-local Unix-socket endpoint descriptor validation, secure runtime socket ownership, bounded one-request protocol, server authentication, and the stable control client. It owns no proof, admission, ledger, verdict, or publication authority.
- `src/adapters/cli-supervisor/operator-handoff`: active-session packet selection, delivery-conflict checks, typed handoff operation execution, bounded public handoff details, status projection, and repair-control integration at the Supervisor boundary.
- `src/adapters/cli-supervisor/np.ts`: the thin executable entry for source execution of the Supervisor. The package no longer declares it as a `bin`: the Supervisor is retained as a role and retired as a transport.
- `src/adapters/cli-supervisor/session-lifecycle/agent-session/pipe.ts`: current line-oriented pipe
  transport identity, Supervisor-owned child input, signals, streams, and process-presence access.
- `src/adapters/cli-supervisor/session-lifecycle/agent-session/session.ts`: the narrow common Agent session transport identity, input ownership, input/output, resize, process inspection, shutdown, and cleanup boundary.
- `src/adapters/cli-supervisor/session-lifecycle/agent-session/terminal.ts`: Linux PTY creation, exact process execution, raw data, resize, controlled process-group inspection, signals, and descriptor cleanup.
- `src/adapters/cli-supervisor/session-lifecycle/agent-session/outer-terminal.ts`: TTY preflight, raw outer-input ownership, resize forwarding, listener removal, and terminal restoration.
- `src/adapters/cli-supervisor/session-lifecycle/agent-session/settlement.ts`: confirmed Agent session settlement,
  process-presence uncertainty, cleanup confirmation, final exit outcome, and ownership-retention facts
  shared by shutdown, lease cleanup, and publication prerequisites.
- `src/runtime/proof-publication-store`: proof-owned exact-byte publication storage, the single commit point, read-only inspection, and exact restoration.
- `src/adapters`: filesystem, CLI, process, workspace, capture, and host glue; adapters never decide proof truth.
- `src/adapters/cli`: the installed command. `normproof.ts` is the shebang entry, `dispatch.ts` maps a subcommand name to the owner of that tier and holds no decision of its own, and `init.ts`, `detect-workspace.ts`, and `generate-config.ts` observe a workspace and render a configuration for it. Detection reports only what it saw and generation writes obligations only for what was reported; nothing here judges.
- `src/adapters/completion-gate`: the host-agent `Stop` hook entry. It maps a hook payload to a judgement and a judgement to a host decision, holding no durable state and no proof authority.
- `src/adapters/cli-supervisor/command/command-model.ts`: exact command recognition, typed Supervisor operation arguments, access classification, and supported-command display data.
- `src/adapters/cli-supervisor/control-actions.ts`: one typed Supervisor operation executes at most one matching action and returns one discriminated result.
- `src/adapters/cli-supervisor/command-handler.ts`: matching result handling and public output selection; it does not parse raw command arguments.
- `src/adapters/cli-supervisor/session-lifecycle/durable-refresh.ts`: read-only durable projection refresh for status and mutation finalization.
- `src/adapters/cli-supervisor/session-lifecycle/canonical-durable/context.ts`: one canonical context and task load with active-session binding checks.
- `src/adapters/cli-supervisor/session-lifecycle/mutation-finalizer.ts`: run-mutation finalization, approved live safety projection, and fail-closed durable validation.
- `src/adapters/cli-supervisor/structured-input/file-reader.ts`: bounded contained file access and stable source hashing for structured input. Completion-claim and repair-result readers retain protocol-specific validation and failure identities.
- `src/adapters/cli-supervisor/repair-control`: typed manual control, controlled execution, finite coordination, and bounded operation-result output. These modules receive typed operations and do not parse CLI strings. `action.ts` owns manual generation controls; `execution.ts` performs at most one exact-bound action from selected fresh readiness; `driver.ts` coordinates fresh readiness, one action or one generation per step, and a fixed ceiling of 16 steps; `output.ts` renders only safe public fields. No driver record or enclosing transaction exists.
- `src/adapters/cli-supervisor/completion-claim`: bounded workspace file access and CompletionClaim protocol validation for explicit intake.
- `src/manifest`: task manifest and profile loading.
- `src/policy`: enforcement and repair policy decisions.
- `src/legacy`: compatibility-only code.
- `src/utils`: narrow domain-neutral helpers.

Tests mirror these responsibilities. `test/structure.test.ts` owns current directory shape;
`test/docs` owns documentation hierarchy and historical placement; `test/guard` owns naming,
dependency, proof-boundary, and facade guards.

`test/package` owns archive inspection, package export restrictions, isolated installation, and
installed-command acceptance. `test/dogfood` owns the one-archive installed workflow exercise; its
summary is release-process evidence, not proof truth.

The exact `/np observe final` command consumes `run-norm-context/context.json` and stores at most one `final-candidate-observations/<candidate-identity>.json`. `normProfile` accepts one safe single-segment profile selector; an explicit `enforcementMode` is rejected before ownership and child spawn. The canonical context separates the full command allowlist from required final commands, so optional allowlisted commands are never run automatically. Projection order is the initial bounded fingerprint, one validated context, task and bound process records, pure projection, and final bounded confirmation. `FinalCandidateObservation` reports final verification eligibility only and remains a non-proof process record, not proof evidence or proof truth.

The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly through shared admission and stores durable non-proof process records.

The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and bounded recovery. The stable source-level and installed `np attach` entries delegate to this lifecycle without adding proof authority. Enforcement remains unimplemented.

An audited proof publication candidate is implemented. It rebuilds one canonical final integrated `RunInputs`, performs one primary and one independent evaluation through the shared Proof Kernel, rebuilds the ledger with the final checkpoint creation time, validates both ledgers with the existing artifact contract, and binds environment-independent canonical bytes, hashes, sizes, identities, and the fixed `final-proof-summary.json` path. A proof-owned atomic store writes those exact audited bytes under `proof-publications/committed/<candidate-identity>/`; competing mutations serialize through exclusive no-replace promotion via the transient non-authoritative `proof-publications/pending/.publication-mutation` directory without cleanup, lease, retry, or owner metadata. `current-proof-publication.json` is the single commit point, and a committed or pending directory without a valid current record is not proof truth. Read-only inspection restores and deeply freezes the exact current verdict, ledger, and `FinalProofSummary`, while publication returns `published`, `not_published`, or `unknown` and retains ambiguous state. Production publication authority is sealed inside the controlled application operation that captures canonical inputs and reconstructs expected identities; final authorization is mandatory for new and reused publications and binds store-supplied input and candidate identities plus session ownership, child absence, and freshness. Session ownership confirms the lease without requiring a child process id and is used for control-only recovery, post-settlement publication, and durability confirmation; child-bound ownership remains required for live-child operations. Intentionally childless startup retains a session-owned lease without child-possible state. Commit durability uncertainty is recorded as a non-proof residual under pending before current-file mutation and survives process restart so readable current bytes cannot become startup valid until recovery clears it. Lifecycle classifies clean only when both the publication root and current are absent; an existing publication root must be an ordinary directory containing exactly pending and committed ordinary directories. Recovery reconfirms session ownership, child absence, recapture, fingerprint, and identity/artifact match after store durability work. Internal `/np publish` and `/np recover publication` complete the final-proof lifecycle. Stable attach, private local packaging, isolated installation acceptance, and automated installed workflow dogfood are implemented on Node.js 24 and Linux. Enforcement, registry publication, public release readiness, additional platform support, and completed human acceptance remain outside the current capability.

Supervisor admission storage persists a bounded canonical source beside each output pair and accepts records only after exact replay. Current selection uses source identity plus the confirmed workspace revision, replayable older records remain history, and frozen norm evidence requirements own candidate targets and authority.

Explicit operator handoff is a Supervisor process-record capability. `/np handoff task` and
`/np handoff repair` prepare a deterministic packet-bound record, while `/np confirm handoff
<handoff-id>` stores one session-bound operator claim. Preparations and confirmations are bounded,
contained, no-replace records under `operator-handoff/preparations/` and
`operator-handoff/confirmations/`; stale, foreign, conflicting, or symbolically linked state fails
closed. A confirmed repair handoff is one of the two closed repair dispatch bindings accepted by
repair-result intake. Handoff records carry false proof flags and do not establish Agent receipt,
execution, repair success, evidence admission, or proof truth.

## Dependency Direction

These rules are asserted by `norm-packs/repository-engineering-v0` over the collected module graph and
by `test/guard/dependency-direction.test.ts`, rather than only stated here.

- `contracts` may depend only on contracts and domain-neutral utilities.
- `core` may depend on contracts and utilities; it must not depend on runtime, adapters, or benchmark code.
- `manifest` may depend on contracts and utilities.
- `engine` may depend on contracts, core, manifest, and utilities; it must not depend on runtime or adapters.
- `policy` may depend on contracts, core, and utilities; it must not depend on adapters.
- `runtime` composes contracts, core, engine, manifest, policy, and utilities.
- `adapters` own external state and may call runtime, contracts, and safe utilities.
- Utilities must not import product-semantic layers.

## Public Artifact Names

- `verdict.json`
- `ledger.json`
- `enforcement.json`
- `open-obligations-summary.json`
- `report.md`
- `evidence/run-trace.jsonl`
- `context-bundle.json`
- `norm-review-result.json`
- `feedback-to-norm-proposal.json`
- `sidecar-result.json`
- `evidence/verification-runs.json`
- `repair-plan.json`
- `test/benchmark/summary.json`
- `test/benchmark/report.md`
- `test/benchmark/cross-domain/summary.json`
- `test/benchmark/cross-domain/report.md`

## Stable Structure Rules

- New source and test files use short lowercase kebab-case names.
- Keep responsibilities grouped by stable ownership, not temporary mechanics.
- Keep public artifact names and exports stable.
- Keep source directories focused and avoid new top-level layers without a documented ownership reason.
- Repair-control high-level advancement belongs in `src/runtime/repair-control/advancement`; do not increase the root allowance.
- Repair-control readiness and canonical durable snapshot construction belong in `src/runtime/repair-control/readiness`; adapters consume them only through the stable repair-control entry.
- Explicit current flat-directory exceptions remain subject to executable layout limits.
- `src/core`: 9 TypeScript files.
- `src/runtime/agent-delivery`: 9 TypeScript files.
- `src/runtime/agent-reconciliation`: 9 TypeScript files.
- `src/runtime/repair-control`: 15 TypeScript files.
- `src/runtime/repair-control/advancement`: 3 TypeScript files.
- `src/runtime/repair-control/readiness`: at most 6 TypeScript files.
- `src/adapters/cli-supervisor`: at most 10 TypeScript files.
- `src/adapters/cli-supervisor/repair-control`: at most 6 TypeScript files.
- `src/adapters/cli`: at most 8 TypeScript files. A tier added here is a subcommand and its owner, not a place for norm semantics: when a delivery surface starts accumulating decisions, the decision belongs in the judgement path.
- Structure work must not change runtime behavior, proof semantics, artifact semantics, benchmark totals, or generated meaning.

## Current Structure Inventory

| Area | Current ownership | Boundary |
| --- | --- | --- |
| `src/contracts` | grouped stable DTO and validator domains | no runtime or adapter imports |
| `src/core` | proof state and accounting | no host-specific policy or filesystem logic |
| `src/engine` | obligations, gates, and norm execution | no runtime or adapter imports |
| `src/runtime` | orchestration and process records | no CLI or host-specific file policy |
| `src/adapters` | external state and command boundaries | no terminal proof decisions |
| `test/benchmark` | runners, cases, assertions, and baselines | totals and generated meanings stay locked |
| `test/norm-vacuity` | declared counter-examples per obligation, and the harness that applies them to a copied workspace | measures whether a rule can fail; never mutates the repository and holds no proof authority |

## Documentation Ownership

`NER_ARCHITECTURE.md` owns the long-term model. The implementation map records current ownership
and boundaries. `docs/product-direction/` owns where the product is going.
`docs/architecture/normproof-v2-plan/` owns the compact product line for the terminal-first proof
sidecar and agent supervisor; its checkpoint semantics are retained and its terminal transport is not.

The stable installed product contract is `normproof init`, `normproof judge`, `normproof gate write`,
and `normproof gate stop` — one command, four subcommands, each a thin surface over the single
judgement path. The Supervisor's source contract remains
`np attach --manifest <task-manifest> -- <agent-cli> [args...]` and
`np control --manifest <task-manifest> -- /np <operation> [args...]`, including explicit task and
repair handoff operations, reachable through source execution rather than as a packaged command; the
earlier manifest-driven internal `tsx` entry remains available for focused development and
compatibility. The internal supervisor runbook owns operator usage.
`docs/dogfood/installed-workflow.md` owns what the installed workflow acceptance proves. Historical
structure detail is under `docs/archive/implementation-history/structure/`.

Pipe transport remains the default. Explicit Linux terminal transport stays inside the command-line
Supervisor adapter; core and engine remain transport-neutral, runtime does not own terminal backends,
and proof truth remains proof-runtime owned. Local control is Linux owner-local Unix-socket transport
discovered only through the validated manifest and run root. `local-control-endpoint.json` and its
short `control.sock` are operational records; their identities, secrets, process-start checks, and
cleanup uncertainty never become proof truth. Both pipe and local requests use the same command
execution boundary. Terminal local control never writes PTY bytes; child-input delivery reports
`handoff_required` without mutation when the terminal transport lacks a child-input capability.
Remote control is not implemented.

Each Supervisor projection builds one canonical durable snapshot. It restores repair-control once,
loads completion records once, and derives readiness and current completion claim from the same
restored history. Snapshot timing establishes an initial bounded file fingerprint before any
canonical store loader and a second bounded file fingerprint after all protocol loads; the two must
match. Final confirmation covers the task packet and meta plus every canonical process-record
directory through bounded file identity confirmation without another restoration or protocol load.
It confirms the repair-control observation before the second bounded file fingerprint, which is the
projection's last durable store observation. Each file records device, inode, size, hash, mtimeNs,
and ctimeNs; each directory records directory path, device, inode, mtimeNs, and ctimeNs so persistent,
partial, and ABA changes fail closed. Current-claim selection is pure and performs no file access.
