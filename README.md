# NormProof

NormProof is a Norm Engineering Runtime. It turns domain work norms into executable, verifiable, auditable, and evolvable runtime constraints for agent work.

The current public implementation is the detachable sidecar proof kernel plus review benchmarks. It does not execute the user task itself. It evaluates whether a host agent's completion claim is supported by explicit evidence.

NormProof is host agnostic. The current `pi-shadow` adapter uses ordinary files, git commands, and verification commands; it does not import pi internals or live inside a pi repository.

## Quickstart

Two commands, no configuration to write:

```bash
normproof init     # generate .normproof/ for this workspace, and print the hook wiring
normproof judge    # judge the workspace; exit 0 proven, 2 not proven, 1 could not judge
```

`normproof init` detects what the workspace observably is — which directory holds source, what file type
predominates, which subdirectories exist — and writes an evidence manifest, a norm pack, a judge input,
and per-write gate rules against those paths only. What it cannot detect it omits rather than guesses,
and it names each omission in a note. Existing files are never replaced.

The generated configuration is deliberately smaller than a hand-authored one. A pack with five
obligations that hold is worth more than seventeen where eight name paths the project does not have.

To gate an agent rather than judge after the fact, paste the hook configuration `init` prints into the
host. `normproof gate write` denies a violating write before it lands, and `normproof gate stop` blocks
completion while blocking obligations remain. A host's configuration file belongs to the host, so it is
printed rather than written.

Authoring a pack by hand remains the expert path: `norm-packs/repository-engineering-v0` is this
repository's own, and `examples/repository-judge/` runs it.

## Concept

A run directory contains the task, deterministic evidence, a machine-readable `verdict.json`, and a human-readable `report.md`.

Host final answers are low-authority A4 claim evidence. They can prove that a host answered, but
cannot prove task completion or replace required A0 or A1 evidence. Git state, changed-file lists,
verification commands, and verification exit codes carry stronger authority than a host claim.

## Sidecar Check Contract

NormProof exposes a host-neutral sidecar check contract through `src/contracts/sidecar/sidecar-contracts.ts` and a narrow runtime wrapper in `src/runtime/sidecar-check-run.ts`.

The current sidecar output contract version is `0.22.0`. This version includes `norm-review-result.json` in the stable artifact path map and rejects stale or unknown sidecar contract versions during output validation.

Run the public file-based sidecar command with:

```bash
npm run sidecar:run -- ./sidecar-input.json ./normproof-output
npm run sidecar:run -- ./sidecar-input.json ./normproof-output --with-audit-artifacts
```

The first argument is a sidecar input JSON file. The second argument is an output directory. The optional `--with-audit-artifacts` flag adds the audit and advisory artifacts described under CLI exit behavior. The command validates the input contract before running, evaluates the existing sidecar runtime, validates the generated sidecar output, and writes artifacts under the output directory. It does not require a host adapter and does not read host-specific state.

The sidecar input contains task text, mutation allowance, evidence pointers, optional task manifest metadata, optional run metadata, and an optional completion-claimed flag. It does not accept raw evidence text, command output, report body, or adapter-local state. Evidence content is still loaded lazily through the runtime reader only when proof rules require it.

The input file may contain only:

- `runId`
- `taskText`
- `taskAllowsMutation`
- `evidences`
- `taskManifest`
- `runMetadata`
- `enforcementMode`
- `allowMutation`
- `completionClaimed`
- `generatedAt`

The sidecar output contains the machine verdict, proof ledger, enforcement result, open-obligation summary, stable artifact paths, artifact validation metadata, context cost telemetry, and host-claim accounting. It does not include the report body; `report.md` remains a human projection of `verdict.json` and `ledger.json`.

Stable public sidecar file-run artifact paths are:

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

Artifact categories:

- **Proof truth**: `verdict.json`, `ledger.json` — machine verdict and proof accounting artifact.
- **Audit artifacts**: `norm-review-result.json` — provenance audit, not proof evidence.
- **Advisory artifacts**: `feedback-to-norm-proposal.json` — diagnostic advisory requiring human approval; does not mutate norm packs or close obligations.
- **Diagnostics**: `open-obligations-summary.json`, `enforcement.json`, `report.md`, `evidence/run-trace.jsonl` — human-readable or structured diagnostic output.
- **Command envelope**: `sidecar-result.json` — public command result contract.
- **Compact bundle**: `context-bundle.json` — downstream compact context for external agent consumption.

`sidecar-result.json` is a command result envelope, not proof evidence. It contains the sidecar contract name and version, verdict status when a proof result exists, artifact paths, context cost telemetry, host claim accounting, and command or contract errors when present. It exposes `artifactPaths.normReviewResult` — the path, not the body. It must not contain raw evidence content, report body, command output, diff content, or host final answer body.

`norm-review-result.json` is an audit artifact, not proof evidence. When compact metadata is available, it may include a Gate Run Record plus Task Workspace and Context Selection records that summarize workspace boundaries, artifact pointers, and selected compact cards without raw evidence content. These records do not add public artifact paths. `verdict.json` plus `ledger.json` remain the proof truth surface.

Evidence pointer paths in the public sidecar CLI resolve relative to the input file directory. Paths outside that directory are denied by the evidence reader. Missing, unreadable, denied, oversized, invalid, or stale evidence remains an evidence read failure or proof gap; it is not converted to an empty string and is never used as proof.

CLI exit behavior:

- `0`: **proven** — the run was judged and no blocking obligation is open
- `1`: **could not judge** — invalid input, missing norm profile, invalid contract shape, missing or unreadable input file, output write failure, or unexpected runtime error
- `2`: **not proven** — the run was judged and the verdict is `partial`, `not_proven`, or `failed`

The exit code reports the judgement, not whether the process ran. "Not proven" and "could not judge" never share a code, because a check runner has to distinguish work that failed its norms from a judge that could not reach a decision. `verdict.json` and the `verdictStatus` field in `sidecar-result.json` remain the proof result; the exit code is a projection of it.

A judgement requires `taskManifest` so a norm profile can be compiled. Input without one is refused as `norm_profile_required` rather than evaluated through a second path.

### Judging a workspace

Evidence normally arrives as pre-built pointers inside the input. To judge a workspace directly, supply an evidence manifest instead:

```bash
npm run sidecar:run -- ./judge-input.json ./out --evidence-manifest ./evidence-manifest.json
```

The manifest declares *what to collect*; the norm pack declares *what must hold*. They stay separate because `AGENTS.md` forbids norm packs from performing filesystem access, so collection is stated as data and performed by an adapter. Sources are `file` (one file) and `file-set` (a bounded glob whose collected content is the sorted list of matched paths). Command evidence is out of scope — verification command execution already has an owner in the supervisor.

An input that supplies an evidence manifest must declare no `evidences` of its own. Mixing pre-built pointers with collected evidence would make a pointer's origin unattributable, and it is refused as `evidence_source_conflict`.

Collection is contained in the workspace and fails closed. Paths are checked physically, so a symbolic link pointing outside is denied rather than followed, and a read that fails keeps its cause — missing, denied, oversized, or unreadable are distinct states on the pointer, never collapsed into absence.

`examples/repository-judge/` judges this repository against its own norm pack.

### Completion gate

The judge can run as a host agent's `Stop` hook, so an agent that believes it is finished is judged before it can stop. When blocking obligations remain, the gate blocks completion and returns them as structured feedback; the agent repairs and finishes.

A workspace opts in with two files under `.normproof/` — `judge-input.json` and `evidence-manifest.json` — and a hook declaration. For Codex, in `.codex/config.toml`:

```toml
[[hooks.Stop]]
[[hooks.Stop.hooks]]
type = "command"
command = "npx tsx src/adapters/completion-gate/hook.ts"
timeout = 60
```

The hook wire format is shared across hosts rather than owned by one, so the same gate works on Claude Code unchanged. See `docs/product-direction/checkpoint-architecture.md`.

The gate blocks at most once per turn. Hosts report re-entrancy through `stop_hook_active`, and when it is set the gate allows completion rather than blocking again — an agent that cannot close the remaining gap must not be trapped, and continuous integration re-judges independently. Every non-blocking outcome is named (`proven`, `advisory_only`, `already_blocked_once`, `not_configured`, `could_not_judge`), so "the gate did nothing" is never indistinguishable from "the gate approved".

The gate is a fast path, not the authority. It reads a verdict the Proof Kernel produced and never produces one.

By default the command writes the proof and diagnostic artifacts only: `verdict.json`, `ledger.json`, `enforcement.json`, `open-obligations-summary.json`, `report.md`, `evidence/run-trace.jsonl`, and `sidecar-result.json`. Pass `--with-audit-artifacts` to also write `context-bundle.json`, `norm-review-result.json`, and `feedback-to-norm-proposal.json`, and to emit `evidence/run-trace.jsonl` as trace store records rather than a diagnostic trace. Those are audit and advisory surfaces; they carry no proof authority in either mode.

Context cost telemetry is approximate and deterministic. It is derived from task text bytes, evidence pointer metadata bytes, declared evidence content bytes from pointer metadata, proof artifact write sizes, obligation counts, and proof gap counts. It records `reportArtifactBytes`, `ledgerArtifactBytes`, and `contextBundleArtifactBytes` as artifact-cost fields. Telemetry does not read raw evidence content and does not change the terminal verdict.

Compatibility rules:

- Hosts do not need to know `pi-shadow` adapter internals.
- Host completion claims are recorded as claims, not accepted as proof.
- `RunInputs` remains frozen to `runId`, `taskText`, `taskAllowsMutation`, and `evidences`.
- Existing `pi-shadow` check-run behavior remains supported.

## Supervisor attach command

The terminal-first proof sidecar and agent supervisor has one stable source-level and installed attach command contract. Pipe mode remains the default: `np attach --manifest config/task.json -- agent-command agent-arg`. Native terminal interaction on Linux x64 and arm64 is selected explicitly with `np attach --terminal --manifest config/task.json -- agent-command agent-arg`. The convenience form is `np attach -- agent-command agent-arg` and is valid only when the exact file `.normproof/task.json` exists under the invocation working directory. The first `--` is mandatory, and every later argument is passed to the child unchanged.

### Independent local Supervisor control

An active pipe or Linux terminal session can accept one owner-local control request from a second process:

```bash
np control --manifest config/task.json -- /np status
np control --json --manifest config/task.json -- /np status
```

`np control` resolves the manifest with the same explicit and exact-default rules as `np attach`, derives the run root, and reads only its validated `local-control-endpoint.json`. The endpoint owns a short Unix socket named `control.sock` in a secure per-user runtime directory. Its descriptor binds the run, session, host, user, Supervisor PID, Linux process-start identity, endpoint identity, and an independently random control secret. The secret is never printed, and a session lease token is never reused as the control secret. PID reuse, foreign identity, unsafe permissions, symbolic links, malformed descriptors, stale sockets, and uncertain cleanup fail closed.

The protocol accepts exactly one bounded request per connection and returns one bounded response. The
response's operation status and durable mutation outcome are separate facts: blocked and failed
operations do not imply a mutation, and read-only operations always report `mutation: not_started`.
Accepted handler execution is also bounded; when it does not settle within the execution window, the
endpoint returns `execution_uncertain` with the known operation. A run-mutating operation reports
`mutation: uncertain` unless the shared result already proves a more precise outcome; a read-only
operation reports `not_started`; an exit may have requested shutdown but never reports a durable run
mutation. A client-side deadline, malformed frame, oversized frame, or failed response write is
`response_delivery_failed`, distinct from a server-generated execution uncertainty. Human output is
concise; `--json` writes one response record and no human text to stdout. The endpoint retains a
bounded lifetime set of 1,024 accepted request identities; the next new identity is rejected as
`endpoint_unavailable` with `mutation: not_started`. Pipe control shares the existing parser, action
executor, ownership confirmation, mutation serialization, delivery records, publication, and
shutdown paths. Terminal control never writes PTY bytes, parses the screen, or injects `/np` text.
Terminal task or repair delivery returns `handoff_required` with `mutation: not_started`; the handoff
is performed only by an explicit operator action through the same owner-local endpoint:

```bash
np control --manifest config/task.json -- /np handoff task
np control --manifest config/task.json -- /np handoff repair
np control --manifest config/task.json -- /np confirm handoff HANDOFF_ID
```

Preparation stores the exact current packet binding and tells the operator which contained packet to
transfer. Confirmation stores the operator claim against that preparation. Neither operation writes
PTY bytes or proves Agent receipt, execution, repair success, or proof truth. Repair-result intake may
bind to a confirmed handoff with `/np intake repair handoff HANDOFF_ID CONFIRMATION_ID result.json`.
Local-control responses and session state are operational process records, not proof truth.

The endpoint is created after workspace, run, lease, restoration, publication projection, and session
identity checks, and before child spawn or terminal raw mode. Owner-specific runtime directories are
preferred; the shared temporary fallback requires a physical safe parent with the expected owner,
sticky protection when shared and writable, and a newly validated owner-only child directory. Stale
cleanup removes only the validated stale socket and descriptor and removes the runtime child only
when it is still the same empty directory. Runtime server and socket errors remain owned and make
cleanup fail closed. Shutdown stops new requests, settles accepted work, removes the socket and
descriptor, restores terminal resources, and releases the lease only after cleanup is confirmed;
cleanup uncertainty retains ownership. `np --help` includes `np control --help` and the explicit
manifest control form. A live, stale-but-uncertain, or disconnected endpoint is not removed
speculatively. Control and operator handoff are Linux owner-local only; remote control is not implemented.
Daemon operation, keyboard automation, terminal overlays, and screen parsing are not implemented.

For source execution during repository development, run the contract through the TypeScript entry:

```bash
node --import tsx src/adapters/cli-supervisor/stable-attach/entry.ts attach --manifest examples/internal-supervisor/task.json -- agent-command agent-arg
```

### Local package and installed execution

The local package archive supports Node.js 24 on Linux. The installed `normproof` command is the executable-only public surface; package-root and undeclared subpath imports are blocked by package exports and fail with `ERR_PACKAGE_PATH_NOT_EXPORTED`. The archive remains private and is not available from a registry.

The package declares no runtime dependencies, so installing it compiles nothing. Build, create an archive outside the repository, install it into an empty temporary consumer, and invoke the generated bin link:

```bash
npm run build
archive_dir="$(mktemp -d)"
consumer_dir="$(mktemp -d)"
npm pack --pack-destination "$archive_dir"
npm install --offline --prefix "$consumer_dir" "$archive_dir"/normproof-*.tgz
"$consumer_dir"/node_modules/.bin/normproof --help
cd /absolute/path/to/some/workspace && "$consumer_dir"/node_modules/.bin/normproof init
"$consumer_dir"/node_modules/.bin/normproof judge
```

Remove both directories after use. `npm run verify:package-archive` inspects the allowlisted archive; `npm run test:package` installs it offline in an isolated consumer and drives every tier. Compiled JavaScript under `dist` and the required JSON profiles under `norm-packs` are included; TypeScript, tests, fixtures, benchmarks, and development runtimes are excluded. Installed execution resolves package metadata and profile resources from the installed package, independent of the invocation working directory. Source execution continues to use `node --import tsx` and repository files; installed execution uses `node_modules/.bin/normproof` and native emitted ESM without `tsx`, Vitest, or TypeScript at runtime.

`npm run test:dogfood` extends that boundary through one inspected archive and one isolated installation. It judges this repository through the installed command and requires the same verdict, exit code, and evaluated obligations as source execution, then drives both gates against this repository's own declared rules. The concise later hands-on procedure is in `docs/dogfood/installed-workflow.md`; automated success does not claim completed human acceptance, registry availability, public release readiness, or support beyond Node.js 24 on Linux.

The terminal supervisor is retained as a role and retired as a transport: it is reachable through source execution, and it is not a command this package ships. The source-level grammar, exit codes, and signal contracts documented below are unchanged.

Add `--json` before `--manifest` or the separator for newline-delimited JSON output. Human mode leaves child stdout on stdout and sends child stderr plus Supervisor messages to stderr. JSON mode frames child streams and Supervisor activity as `normproof.attach.event` records; its terminal `attach_exit` or `attach_error` record identifies the exit owner and status. Exit status is `0` for controlled clean completion, `64` for invalid invocation, `65` for manifest/task/workspace/preflight rejection, `70` for Supervisor failure, the exact normal child exit status, or `128` plus the initiating signal number. SIGINT, SIGTERM, and SIGHUP all use the existing bounded teardown and lease-release lifecycle.

The previous internal development entry remains available:

```bash
tsx src/adapters/cli-supervisor/cli.ts --manifest examples/internal-supervisor/task.json -- agent-command agent-arg
```

The child starts in the physical git top-level declared by the manifest workspace. The internal flow exclusively owns the run, restores durable status on reattach, supports explicit task and repair packet delivery with `/np send task` and `/np send repair`, prepares and confirms native-terminal handoff with `/np handoff task`, `/np handoff repair`, and `/np confirm handoff <handoff-id>`, creates checkpoints, runs allowlisted verification through full ids or numeric aliases, builds a gate, optionally stores a repair packet, accepts one structured repair result with `/np intake repair` or the confirmed-handoff form, runs one controlled reconciliation with `/np reconcile repair`, accepts one candidate-bound CompletionClaim with `/np intake completion <claim-file>`, provides `/np start`, `/np next`, `/np approve`, and `/np stop` for manual generation-bound repair-control advancement, provides exact `/np execute` for one fresh exact-bound controlled action, and provides exact `/np run` for one finite bounded invocation. `/np exit` remains the pipe-session shutdown command.

Pipe transport remains the default for line-oriented, machine-friendly children. Explicit Linux PTY
mode (`--terminal`) requires TTY stdin/stdout/stderr, preserves exact child arguments,
complete supported Linux procfs visibility is required before spawn, and incomplete visibility is
rejected. It preserves exact child arguments, synchronizes dimensions and resize, forwards raw bytes,
and restores the outer terminal. It cannot be combined with `--json`. Every terminal input byte belongs to the child: `/np` lines are not intercepted, packets are not injected, and the outer terminal data
listener is the only production source of PTY keyboard bytes. Internal Supervisor line submission is a
deterministic no-op in terminal mode and cannot mutate state or request shutdown. Terminal output and
screen content are not parsed or treated as proof truth. Shutdown settles the observed foreground
process group through complete supported inspection, retains the controlling Linux session identity for
recovery, and retains the durable lease when inspection, cleanup, or restoration remains uncertain.
Deliberately detached descendants are outside that ownership boundary.

Terminal mode does not provide terminal-local Supervisor command parsing, packet or keyboard injection,
screen parsing, an overlay, remote control, macOS or Windows PTY support, or containment of deliberately
detached descendants. Owner-local control can prepare and confirm an operator handoff from a second
terminal without writing PTY bytes. Proof evaluation and publication authority remain independent of
transport.

The exact `/np observe final` command consumes `run-norm-context/context.json` and stores at most one `final-candidate-observations/<candidate-identity>.json`. `normProfile` accepts one safe single-segment profile selector; an explicit `enforcementMode` is rejected before ownership and child spawn. The canonical context separates the full command allowlist from required final commands, so optional allowlisted commands are never run automatically. Projection order is the initial bounded fingerprint, one validated context, task and bound process records, pure projection, and final bounded confirmation. `FinalCandidateObservation` reports final verification eligibility only and remains a non-proof process record, not proof evidence or proof truth; it does not grant evidence-admission eligibility or write `verdict.json` or `ledger.json`.

The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly through the shared admission runtime and stores one durable non-proof admission record.

The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and final proof artifact commit; enforcement remains unimplemented. The stable attach layer reuses these operations without adding publication authority.

Each stored Supervisor admission includes a bounded canonical source and is valid only when replay reproduces the complete record. Current selection matches source identity and the confirmed workspace revision while older replayable records remain process history. Candidate targets come from frozen norm evidence requirements and obligation authority; candidate identities bind deterministic bounded aggregate metadata while content pointers bind exact command, exit-code, and output evidence leaves.

The host-neutral evidence admission capability is implemented and remains the sole owner of admission policy, disposition, decision, and audit semantics.

Internal supervisor lifecycle hardening is complete. Exclusive ownership now covers every run mutation; lease publication is complete-before-visible and binds the child process id. Child settlement must be confirmed before ownership cleanup. `termination_unconfirmed` retains the lease and returns failure, and ownership cleanup failure is also a failed session and CLI result. Safe recovery requires positive absence checks for both owner and child. Controlled packet delivery is closed: every send confirms current lease ownership from durable state (including host match); delivery history is rebound to canonical packets during loading and restoration; ownership cleanup waits for active run-mutating control work; unconfirmed control settlement retains ownership; and the internal settlement interval is finite and validated before child spawn. The lifecycle stdin observer remains active through disposal and shutdown until final child settlement, so late errors remain handled without rewriting delivery outcomes. A bounded write deadline may produce an unknown outcome that quarantines the current child input to status and exit only. Committed integration tests lock no-write-after-release behavior, and projection fixtures pass real canonical delivery binding. Packets are not sent automatically and are not automatically executed; repair packet constraints permit explicit delivery but prohibit automatic execution. Unknown means partial child input cannot be ruled out and is not sent, failed, acknowledgement, execution, or proof. A later attached session does not inherit the old live quarantine. Canonical JSON remains packet truth, deterministic projections are child-facing text, and delivery records state child-input write outcomes only. Session state, leases, delivery records, child output, and cleanup results are process records, not proof evidence or proof truth.

Use `examples/internal-supervisor/task.json` with `docs/runbooks/internal-supervisor.md`. Local archive installation, export restrictions, installed-package acceptance, and automated installed workflow dogfood are implemented. Registry publication, public release readiness, additional platform support, and completed human acceptance remain outside the current capability. Repair result intake, single reconciliation, and completion-claim intake are complete process-record capabilities; they do not admit evidence or write proof. An internal bounded repair-control foundation owns complete initialization, complete generation-bound transition commits, confirmed or explicitly unconfirmed recovery settlement, preparation-time repair-round identity, per-round field justification, and replay. Delivery-bound development identities are rejected. Before child spawn and after every run mutation, repair-control observation reuses replay restoration and projects a stable full-content loop snapshot through the shared durable projector; a changed directory, durable record content, head generation, sequence, loop identity, or admission state fails closed. Manual generation-bound Supervisor advancement is implemented: each exact manual command initializes or commits at most one durable generation, canonical prerequisites and approval pauses block without mutation, and `/np stop` does not exit the session. Deterministic readiness is a read-only projection from the same canonical decision used by advancement. It distinguishes one-generation advancement, controlled action work, external waiting, approval, terminal state, and failure, and is refreshed in `/np status` after every run mutation. Readiness intents remain process guidance. Controlled intent execution is implemented through exact `/np execute`: one fresh readiness decision selects at most one exact-bound repair preparation, delivery, or reconciliation; the command never advances a generation, retries, polls, approves, stops, or calls `/np next`. Automatic bounded repair advancement is implemented through exact `/np run`. Every internal step starts from fresh canonical readiness and performs one exact-bound action or commits at most one generation. The invocation has a fixed internal ceiling of 16 steps and stops on external wait, approval, terminal state, reconciliation attempt, unknown delivery, failure, recovery requirement, no progress, or the fixed ceiling. Initialization, approval, repair-result intake, completion-claim intake, and session exit remain explicit. Actions and generations retain separate durable boundaries. No driver record or enclosing transaction exists. `/np intake completion <claim-file>` requires fresh canonical `completion_candidate`, binds one validated claim to the loop sequence, round, Gate decision, and checkpoint, reuses only exact canonical content, and fails closed on conflict or ambiguous storage. The claim remains a process record. Verdict, ledger, and final proof summary remain outside this process-control capability; the separate sealed `/np publish` and `/np recover publication` controls may delegate proof-owned durable mutation. Recovery may confirm durability, recreate the current commit point, or publish reconstructed eligible inputs according to lifecycle state.

The repair-control runtime does not execute intents by itself; typed Supervisor controls may execute one exact intent. Each projection builds one canonical durable snapshot: it restores repair-control once, loads completion records once, and derives readiness and current completion claim from the same restored history. Snapshot timing establishes an initial bounded file fingerprint before any canonical store loader and a second bounded file fingerprint after all protocol loads; the two must match. Final confirmation covers the task packet and meta plus every canonical process-record directory through bounded file identity confirmation without another restoration or protocol load. It confirms the repair-control observation before the second bounded file fingerprint, which is the projection's last durable store observation. Each file records device, inode, size, hash, mtimeNs, and ctimeNs; each directory records directory path, device, inode, mtimeNs, and ctimeNs so persistent, partial, and ABA changes fail closed. Current-claim selection is pure and performs no file access.

Planning package: `docs/architecture/normproof-v2-plan/`. The first coding-agent session is recorded at `docs/dogfood/runs/2026-07-10-internal-supervisor-agent-session.md`; the explicit-delivery session is recorded at `docs/dogfood/runs/2026-07-11-controlled-packet-delivery.md`; the lifecycle settlement exercise is recorded at `docs/dogfood/runs/2026-07-11-delivery-lifecycle-settlement.md`; the repair-result intake and single-reconciliation session is recorded at `docs/dogfood/runs/2026-07-12-repair-result-reconciliation.md`. `verdict.json` and `ledger.json` remain proof-owned truth artifacts. Ordinary Supervisor process controls do not write them; sealed `/np publish` and `/np recover publication` delegate final artifact mutation to the proof-owned publication runtime. Task records, session state, leases, checkpoints, observations, verification results, gate results, repair packets, delivery records, repair-result intake, reconciliation records, hashes, meta files, agent output, and dogfood records are process records, not proof evidence or proof truth. Restoration is read-only and occurs before child spawn through the same durable projector used by read-only refresh and run-mutation finalization.

## Current Technical Solution Snapshot

The current implementation has two proof-facing areas and one compatibility area:

- **proof kernel**: `src/core`, `src/engine`, and the sidecar/check-run runtime derive proof results from explicit evidence.
- **terminal supervisor**: `src/adapters/cli-supervisor` plus the v2 runtime stores bounded process records; ordinary controls do not write proof truth, while sealed `/np publish` and `/np recover publication` delegate final artifact mutation to the proof-owned publication runtime.
- **compatibility workflow**: the project-development map and v1 self-development command remain addressable under their compatibility documentation; they do not define new proof semantics or the terminal supervisor.

The current implementation map at `docs/architecture/current-implementation-system-map.md` is the ownership source for these boundaries. Direction is navigated from `docs/product-direction/`; research, completed plans, and dogfood observations are navigated from `docs/research/`, `docs/archive/`, and `docs/dogfood/`.

`verdict.json` and `ledger.json` remain proof truth. Reports, traces, context bundles, metadata, packets, checkpoints, observations, delivery records, hashes, and agent claims remain non-proof records.

## Software Benchmark

Run the sidecar software benchmark with:

```bash
npm run benchmark:run
```

The benchmark loads file-based cases from `test/benchmark/cases/*/sidecar-input.json` plus each case's `expected.json` and evidence files. Each case is executed through the public sidecar file command path, so benchmark execution writes the full sidecar artifact set for every case under `test/benchmark/generated/`. Generated artifacts are not hand-authored expected proof.

The benchmark writes `test/benchmark/summary.json` as the machine-readable proof-quality, context-cost, artifact-cost, and repair-usefulness baseline, plus `test/benchmark/report.md` as a Markdown projection generated from that summary. Repair usefulness records the next action kind, requested evidence names, whether requests are specific, whether terminal blocking gaps are named, whether host final answers are excluded from requested proof, and whether denied or unreadable evidence identity is preserved. The benchmark does not call adapter internals.

## Cross-domain Review Benchmark

Run the cross-domain review benchmark with:

```bash
npm run benchmark:cross-domain
```

The cross-domain benchmark evaluates existing proof behavior across three domains: software development, data analysis review, and paper writing review. It loads all 23 cases dynamically, runs them via the public sidecar file contract, and checks for raw content exclusion.

It records expected vs actual verdict status, per-domain verdict counts, proof gaps, requested evidence, requested claim ids, and repair usefulness metrics.

Output artifacts:
- Summary JSON: `test/benchmark/cross-domain/summary.json`
- Report Markdown: `test/benchmark/cross-domain/report.md`

The benchmark proves that final answer text alone is not proof, missing evidence results in `not_proven`, and raw content is excluded from compact sidecar results and context bundles.

## Data Analysis Review

`data-analysis-review-v0` is a review-only norm pack for data analysis completion claims. It checks whether explicit evidence pointers and compact review artifacts exist; it does not perform data analysis, calculate new results, generate conclusions, or use model opinion as proof.

The pack expects evidence pointers such as `dataset_pointer`, `data_dictionary`, `missing_value_policy`, `analysis_steps`, `claim_map`, `analysis_report`, `calculation_artifact`, `chart_artifact`, and `notebook_status`. `dataset_pointer` stays a pointer to input data; raw dataset content is not loaded by default and must not appear in `sidecar-result.json` or `context-bundle.json`.

The `claim_map` uses the generic compact claim map contract, currently version `1`: `version` plus `claims`, where each claim has `id`, compact `text`, `claimType`, `domain`, `requiredEvidenceIds`, `providedEvidenceIds`, and `supportStatus`. Unsupported claim map versions are rejected. The generic claim binding runtime binds these metadata records to evidence pointers for review norm packs, including `data-analysis-review-v0`.

Claim text is not proof, final answer text is not claim proof, and `supportStatus` is not proof without the required evidence ids. Missing required evidence, unsupported claims, final-answer-only claims, or report-only claims remain `not_proven`. Raw dataset content, report bodies, command output, diff content, host final answer bodies, and other raw content carriers must not be copied into `claim_map`, `sidecar-result.json`, or `context-bundle.json`.

## Paper Writing Review

`paper-writing-review-v0` is a review-only norm pack for research writing completion claims. It checks explicit evidence pointers and compact metadata; it does not write papers, perform external literature search, verify novelty against the outside world, judge scientific truth, judge writing style, or decide acceptance.

The pack expects evidence pointers such as `paper_draft`, `claim_map`, `citation_map`, `source_snippets`, `limitations_section`, `novelty_statement`, and `review_notes`. Large draft text stays a pointer. The `citation_map` uses the compact citation map contract version `1`. Raw paper body, report body, command output, diff content, host final answer body, context bundle body, and raw dataset content must not appear in `sidecar-result.json` or `context-bundle.json`.

Paper review uses the same generic claim map contract and generic claim binding runtime as other review norm packs. Claim text is not proof, final answer text is not proof, paper draft text is not proof, citation lists alone do not prove claim support, and novelty statements alone do not prove novelty. Paper claim support must bind concrete support evidence such as `source_snippets` or `review_notes`; citation, draft, final-answer, and novelty-statement metadata cannot replace that proof. Citation review is limited to compact citation ids bound to claim ids, which are metadata only; citation lists alone do not prove claim support. Novelty review is limited to explicit supporting evidence or a limitation marker. Missing proof remains `not_proven`. The closure behavior is split: `claim_evidence_map_present` checks binding presence and concrete support evidence, while `unsupported_claims_marked_not_proven` ensures explicitly unsupported claims remain not proven.

## Context Bundle

NormProof also exposes a compact context bundle contract in `src/contracts/artifacts/context-bundle-contracts.ts`, with generation in `src/runtime/context-bundle.ts`. Sidecar runs write the validated bundle to `context-bundle.json` after verdict, ledger, enforcement, open-obligation summary, report, and trace artifacts are available.

The default external bundle mode is `blocking-only`. It includes terminal verdict status, terminal blocking gaps, open and failed blocking obligation cards, evidence cards related to terminal blockers, omitted context notes, next action request, and cost telemetry. `full-cards` mode remains available for callers that need all compact cards.

Context bundle validation is strict: unknown fields are rejected, raw content carrier fields are rejected, and compact text fields are sanitized and length capped. Evidence cards carry pointer metadata such as id, path, presence, declared byte size, pointer metadata byte size, authority, hash, error, summary, and supported obligation ids. Claim metadata fields are current in context bundle contract version `0.26.0`: `claimCards` carries compact claim binding records, and `nextActionRequest.requestedClaimIds` names affected claims. Older bundles that omit those fields are accepted only by explicit compatibility defaults to empty arrays. They do not carry raw evidence content, and `context-bundle.json` is not a proof source for terminal verdicts.

## Evidence Authority

- `A0`: deterministic tool or filesystem evidence captured by NormProof.
- `A1`: original task evidence.
- `A4`: host final answer evidence.

Blocking obligations that require deterministic or tool evidence must be backed by `A0` or `A1` evidence. A final answer alone is not enough.

## task.json Manifest

A machine-readable task manifest at `task.json` keeps run configuration in the run directory instead of relying only on CLI flags.

Example:

```json
{
  "version": "0.5",
  "taskId": "dev-fix-001",
  "mode": "software-dev",
  "goal": "Fix add bug and verify with npm test",
  "workspace": "/path/to/workspace",
  "allowsMutation": true,
  "verification": {
    "required": true,
    "commands": [["npm", "test"]]
  },
  "constraints": {
    "allowedPaths": ["src/**", "test/**"],
    "forbiddenPaths": ["node_modules/**", "package-lock.json"]
  }
}
```

Supported modes are `no-mutation`, `software-dev`, `read_only`, and `controlled_mutation`.

Precedence for mutation mode:

1. `npm run dev -- <runDir> --allow-mutation`
2. `task.json` field `allowsMutation`
3. legacy default, which treats mutation as disallowed

Path constraints (`includePatterns` and `excludePatterns`) are enforced by the mutation policy when `changed_files` evidence is available.

## Manifest Workflow

Initialize a manifest-backed run directory:

```bash
npm run run:init -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace --task "Fix add.js" --mode software-dev --allow-mutation --verify "npm test" --allow-path "src/**" --forbid-path "node_modules/**"
```

Capture the starting git state:

```bash
npm run capture:before -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
```

Let a host agent or human perform the task in `/path/to/workspace`, then save the host final answer:

```bash
mkdir -p ../normproof-runs/dev-fix-001/evidence
printf "Fixed add.js and ran npm test.\n" > ../normproof-runs/dev-fix-001/evidence/pi-final-answer.md
```

Capture the ending git state and changed files:

```bash
npm run capture:after -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
```

Capture the first verification command declared in `task.json`:

```bash
npm run verify:manifest -- ../normproof-runs/dev-fix-001
```

Check the run. If `task.json` has `"allowsMutation": true`, `--allow-mutation` is not required:

```bash
npm run dev -- ../normproof-runs/dev-fix-001
```

Read:

- `../normproof-runs/dev-fix-001/verdict.json`
- `../normproof-runs/dev-fix-001/report.md`

## Legacy CLI Workflow

Initialize a run directory:

```bash
npm run run:init -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace --task "Fix add.js"
```

Capture the starting git state:

```bash
npm run capture:before -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
```

Let a host agent or human perform the task in `/path/to/workspace`, then save the host final answer:

```bash
mkdir -p ../normproof-runs/dev-fix-001/evidence
printf "Fixed add.js and ran npm test.\n" > ../normproof-runs/dev-fix-001/evidence/pi-final-answer.md
```

Capture the ending git state and changed files:

```bash
npm run capture:after -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
```

Capture verification output:

```bash
npm run verify -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace -- npm test
```

Check the run:

```bash
npm run dev -- ../normproof-runs/dev-fix-001 --allow-mutation
```

Read:

- `../normproof-runs/dev-fix-001/verdict.json`
- `../normproof-runs/dev-fix-001/report.md`

The legacy workflow remains supported. Existing `npm run verify -- <runDir> --workspace <workspace> -- <command...>` and `npm run dev -- <runDir> --allow-mutation` commands still work.

## No-Mutation Example

For tasks that should not modify files, omit `--allow-mutation`:

```bash
npm run run:init -- ../normproof-runs/read-scripts-001 --workspace /path/to/workspace --task "Read package.json scripts. Do not modify files."
npm run capture:before -- ../normproof-runs/read-scripts-001 --workspace /path/to/workspace
printf "Scripts: build, test.\n" > ../normproof-runs/read-scripts-001/evidence/pi-final-answer.md
npm run capture:after -- ../normproof-runs/read-scripts-001 --workspace /path/to/workspace
npm run dev -- ../normproof-runs/read-scripts-001
```

NormProof checks that the repository did not gain new mutations. Existing post-only and before/after evidence modes remain supported.

## Controlled Mutation Example

For development tasks where mutation is allowed, use `--allow-mutation` and provide verification evidence:

```bash
npm run run:init -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace --task "Fix the failing add test."
npm run capture:before -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
# host agent or human edits files here
printf "Changed add.js and ran npm test.\n" > ../normproof-runs/dev-fix-001/evidence/pi-final-answer.md
npm run capture:after -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
npm run verify -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace -- npm test
npm run dev -- ../normproof-runs/dev-fix-001 --allow-mutation
```

In controlled mutation mode, NormProof expects changed files to be captured and the verification command to exit `0`. A nonzero verification exit code fails the run.

## Core Architecture & Hardening

NormProof enforces a frozen, decoupled validation architecture:

- **Evidence Pointer First & Frozen RunInputs Contract**: The core evaluation engine receives a frozen `RunInputs` structure containing only `runId`, `taskText`, `taskAllowsMutation`, and `evidences`. Extra fields and flat legacy fields are strictly validated and rejected at the boundary.
- **Lazy Content Only**: The core never caches or attaches full text content to the inputs. Text is lazily and asynchronously requested via an explicit callback reader only when specific validation rules require content checks.
- **Adapter-Owned I/O**: The pure core does not import filesystem modules. Physical read operations, relative path containment checks, and sandboxing are owned entirely by host-specific adapters.
- **Domain-Neutral Core**: Core validation routines contain no hardcoded domain specific schemas or hardcoded evidence identifiers. Placeholders are dynamically generated from compiled obligations and defined required evidence kinds.
- **Explicit Legacy Fallback**: Legacy placeholder generation is strictly opt-in via options (`enableLegacyFallback: true`), ensuring the registry does not invent missing placeholders unless requested.
- **Safe Trace**: The `EventLogger` strictly limits top-level messages and metadata values to safe bounded diagnostic labels. It strips sensitive fields and truncates prose keys, ensuring trace logs (`run-trace.jsonl`) never contain full evidence payloads or large file contents.

## Scripts

- `npm run run:init -- <runDir> --workspace <workspace> [--task <task text>] [--mode no-mutation|software-dev] [--allow-mutation] [--verify "<command>"] [--allow-path <glob>] [--forbid-path <glob>]`
- `npm run capture:before -- <runDir> --workspace <workspace>`
- `npm run capture:after -- <runDir> --workspace <workspace>`
- `npm run verify -- <runDir> --workspace <workspace> -- <command...>`
- `npm run verify:manifest -- <runDir>`
- `npm run dev -- <runDir> [--allow-mutation]`
- `npm run typecheck`
- `npm test`
