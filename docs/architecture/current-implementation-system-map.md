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
content. Missing, unreadable, denied, invalid, oversized, stale or unsupported evidence remains attributable.

Manifest collection emits ledger 0.9 with a versioned `evidenceEnvelope`. The filesystem adapter owns
bounded acquisition, source byte hashes and per-evidence capture limits; the expression reader records
limits actually queried during evaluation. Runtime attaches this metadata and the kernel's verdict.
The envelope never closes an obligation. Legacy pre-built pointers retain ledger 0.8 because they have
no collector provenance to assert. Both formats have explicit validation; a 0.8 ledger cannot carry
the new field. Raw file bytes are hashed during acquisition, and the judgement reader reuses the
captured artifact without a second filesystem read. Directory failures cannot produce a clean empty set.
The snapshot identifies observed content within declared collection scope, including capture status;
it is not a hash of undeclared workspace files or a claim of parser completeness.

## Retired: the terminal supervisor

**The terminal supervisor is retired, and this section replaces roughly a hundred and fifty lines that
described it as implemented.** `9761fd3` removed the transport from the repository: `np attach`, `np control`,
the session lifecycle, the Linux PTY and pipe transports, the owner-local `control.sock` endpoint, operator
handoff, the repair-control state machine, supervisor admission storage, the proof-preview and
proof-publication commands, and the agent delivery and reconciliation clusters. `src/` went from 305 modules
and 70,186 lines to 107 modules and 19,956 lines; `test/` from 267 files to 105. No package entry, script, or
shipped surface reaches any of it.

What was retired is the process. What was kept is the role: judgement, obligation feedback, and the ability to
tell repair that closed a gap from repair that moved without closing one. `docs/product-direction/decisions.md`
D2 said the Supervisor was a role and not a process; that is now literally true.

The evidence that settled it is a three-arm comparison on the one task family measured to decay: norm prose
beat the ungated control decisively and the in-session gate was indistinguishable from prose.
`docs/product-direction/assurance.md` §1.11–§1.13 carries the numbers, the two independent ceilings the gate
turned out to have, and the discrepancies found when the retirement was audited.
`docs/runbooks/internal-supervisor.md` is retained as the operator record of what those commands were, with a
retirement status at its head. Read it in the past tense.

## Implemented: the delivery surfaces

One judgement path, reached four ways.

**The installed command.** `normproof init`, `normproof baseline accept`, `normproof judge`,
`normproof gate write`, and `normproof gate stop` — one command, five subcommands, each a thin surface over
the single judgement. The
archive contains compiled product JavaScript and the required profile resources, exposes no package imports,
declares TypeScript 5.9.3 as a pinned runtime dependency, and passes isolated installation on Node.js 24 and Linux. Automated installed
workflow dogfood uses one inspected archive and installation. Registry publication, public release readiness,
additional platform support, and completed human usability acceptance remain outside the current capability.
The configuration consumer experiment uses `contracts/proof/canonical-records.ts` for closed
records, `engine/proof/expression/config-consumers.ts` for symbol extraction over captured bytes,
and `config-evidence.ts` for schema-checked, pointer-bound content admission. Filesystem acquisition
reuses bounded capture through `adapters/sidecar-file/config-sources.ts`. A tracked fixture profile
joins declarations and production readers using the existing `everyReferenceResolves` predicate.
It is an explicit experiment harness, not an installed collector kind or additional judgement path.
The contract, registered criteria and measured limits are in
[`config-consumer-experiment.md`](config-consumer-experiment.md).

Module extraction uses a versioned AST parser over bounded captured bytes; envelope metadata records
the parser, dependency pin, lockfile hash and bundle identity. The parser admits only a bounded direct
`node:module` `createRequire` chain with a `const` `import.meta.url` loader and literal argument; its
relative target still has to be in the captured set. Unknown, shadowed, computed, mutable and foreign
loader forms retain typed gaps, and the parser never executes source or loads packages. Frozen corpus
conformance is documented in `docs/validation/module-extraction.md`. Syntax errors are typed invalid;
unresolved scope retains gaps.


`init` generates `software-structure-v0`, a default pack of three portable obligations —
cycle freedom (advisory), graph soundness over unresolved import
specifiers (blocking), and the module-function ceiling (advisory) — each grounded in directories detection
actually observed. It never offers `repository-engineering-v0`, which is this repository's own
self-description rather than a stranger's starting point. Decision D19 records the membership; D20 records the
ceiling form.

**The ceiling compares against the workspace's own accepted state.** The generated module-function ceiling is
`{ kind: "groupSizeUnder", ceiling: { kind: "baseline", evidenceId: "structure_baseline" } }`, and the
manifest declares `structure_baseline` as a `baseline` source reading `.normproof/baseline.json`. So `init`
writes a manifest with an evidence entry naming a file that does not exist until the operator runs
`normproof baseline accept` — the second step of the three-step quickstart. That file is ordinary A0 evidence:
path-resolved, contained, size-bounded, committed, and reviewable as a diff. Judging without it is a
judgement rather than an error, because the obligation reports a typed `missing` read failure that the
`failed` expression kind can branch on. `normproof baseline accept` records and decides nothing: it produces
no verdict, closes no obligation, cannot be reached from `judge`, and refuses to write when any declared
measurement source failed to read. The shared closed baseline parser lives in
`src/contracts/proof/baseline.ts`. Numeric value terms read `values`; group ceilings apply
`Math.max(moduleFunctionSeed, moduleFunctionCeilings[path])` for recorded paths (preserving higher
accepted legacy ceilings without freezing under-seed modules below the seed) and `moduleFunctionSeed`
for new paths. Legacy flat documents remain readable as typed migration `stale` and do not
satisfy a baseline obligation. The collector also returns structured edges and module counts outside
`RunInputs`, so acceptance does not count unresolved display lines as edges.

`baseline-store.ts` owns exclusive write coordination, prior-byte/identity conflict checks, complete
same-directory temporary writes, file and directory synchronization, and atomic rename. Interrupted or
uncertain installation retains ownership and blocks automatic retry. `baseline accept --json` returns the
versioned acceptance result, including snapshot hashes and `baselineMigration.staleBaselineEntries`;
that result is process evidence and cannot close obligations.

**The norm pack as single source.** `src/engine/norm-prose-compiler.ts` compiles a norm profile into the prose
a host reads, and `init` prints it rather than editing a host's configuration file. The compiler is total over
the obligation expression grammar: an expression kind, a severity, or a threshold it cannot state is a failure
naming the obligation, never a silently dropped clause. It reproduces the three-arm experiment's frozen arm B
stimulus byte for byte, which is how the pack is known to be the source rather than an approximation of it.

**Continuous integration.** The judgement's exit code and `open-obligations-summary.json` are the pipeline
contract. Two builders project the same gaps into formats a platform renders natively:
`src/engine/artifacts/sarif-report-builder.ts` for the static-analysis interchange format, and
`src/engine/artifacts/junit-report-builder.ts` for test-report XML. Both are selected by an explicit format
flag on the sidecar command, both project the existing summary rather than evaluating a second time, and every
standard artifact stays byte-identical when no format is requested — asserted over the full text of the
verdict, ledger, enforcement record, and summary, with only the wall-clock stamp normalised. Failure bodies in
the XML output are escaped text rather than a character-data section, because a reason carries pack-authored
pattern text and that text may contain the sequence that would end such a section.

**The gates, where a host supports them.** The `0.2.0` write gate (`normproof gate write [--emit-result|--stdio]`) evaluates single-file and cross-file rules (`noNewCycle`, `noReachableDependency`, `moduleFunctionBaseline`, `breakingExportImpact` via `allow_with_advisory`, `counterpartAdvisory`, plus `apply_patch` `prepared_writes` batches with in-memory `package.json` overlay) over a disposable content-addressed module index in `.normproof/cache/`. Host-managed `--stdio` sessions reuse a warm in-memory index validated against current directory stamps on every frame. The completion gate (`normproof gate stop [--emit-result]`) turns a cold workspace judgement into an allow or block decision with Top-3 structural repair actions and up to three strictly improving repair rounds tracked via disposable session receipts under `.normproof/cache/` (`decisions.md` D13 Amendment). Neither gate holds proof authority; a write wrapped in a shell command remains outside the write-tool payload seam and is caught by cold `Stop` / CI `judge`.

**Progress identity.** `src/core/progress-fingerprint.ts` derives an identity from a verdict's open
obligations and its missing and failed evidence, kept out of the retired repair-control cluster because it
answers a question that outlived the transport: whether a repair round closed anything.

**Report and artifact projections.** The report's all-severity failure section includes advisory failures;
enforcement and the structured open-blocking summary retain their blocking-only contract. The result
envelope declares the three audit paths only when audit artifacts are requested. Failed invocations
declare only the result file when its write succeeds. None of these projections evaluates obligations.

**The protocol surface.** `src/adapters/protocol/stdio-server.ts` serves four tools over newline-delimited
JSON-RPC on standard input and output, negotiating `2026-07-28` or `2025-11-25` through `initialize`: discovery, a workspace judgement, a
single-write check, and norm prose compilation. It is the fifth compiled entry, so a host launches it as
`node dist/adapters/protocol/stdio-server.js` from the installed archive; the module serves when run directly
and stays inert when imported, the same guard the hook entries use. It holds no session, retains no state across
requests, and adds no runtime dependency. Initialization echoes a supported revision and advertises tool
capabilities; unsupported versions return a deterministic error listing the full supported set. Notifications
produce no response, `ping` returns an empty result, and existing direct tool calls remain supported.

`judge_workspace` is the reason the surface exists, and it owns no judgement of its own: it resolves the paths
the workspace configuration owner declares and hands them to the same single stateless invocation the command
line runs, so a verdict served here and a verdict from `normproof judge` come from one code path over one set of
inputs. A workspace with no configuration answers `judged: false` with an error flag rather than a clean
verdict — nothing to judge and nothing wrong must not read alike. `check_file_write` collects its facts through
`collectWriteGateFacts`, the collector the hook path uses, so import rules read the specifiers the proposed
content declares and directory counts are measured rather than accepted from the caller.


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

Cold proof judgement (`normproof judge` / CI) is stateless: reachable from a single invocation over declared workspace evidence, with no session to attach to, no process to keep alive, and no operational cache trusted as proof truth. Operational delivery surfaces (`gate write --stdio`, `gate stop`, `stdio-server`, and disposable `.normproof/cache/` files) accelerate interactive hooks and bounded repair loops without acquiring proof authority. No
adapter holds proof authority, and no adapter is where norm semantics live.

`judge:self` on this repository is `proven` with nineteen obligations and zero proof gaps after
AST collector validation. The function ceiling remains advisory; frozen corpus cases with cycles,
unresolved dependencies or failed capture retain their existing non-proven verdicts.

Enforcement is not implemented as an authority: the gates are a fast path over the same judgement and continuous
integration re-judges independently. Remote access, background services, resident daemons, and hosted operation
are not implemented. The protocol endpoint delegates to the same judgement; the mandatory AST parser is installed through
the pinned runtime dependency contract.

The older project-development metadata surfaces do not perform real unrestricted file scanning, arbitrary file
reading, command execution, command-output validation, diff validation, Continuous Integration
invocation/log reading/output validation, proof evidence binding, ledger writing, obligation closure, or
completion finalization.


## Documentation ownership
`STRUCTURE.md` owns repository structure and dependency direction. `NER_ARCHITECTURE.md` owns the
concise long-term architecture. The v2 plan owns the compact product line and supervisor design.
Compatibility maps own historical metadata detail. Research and completed implementation records
are navigated from `docs/research/` and `docs/archive/`.
