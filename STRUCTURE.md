# NormProof Structure

This document defines current repository structure, dependency direction, public artifact names,
and stable structure rules. It does not authorize behavior, proof, artifact, or benchmark changes.

## Directory Purpose

- `src/contracts`: shared contracts, artifact paths, validators, parsers, and DTO shapes.
- `src/contracts/proof/baseline.ts`: closed accepted-baseline shape, module identities and typed migration results.
- `src/contracts/proof/canonical-records.ts`: closed declaration/reader record schema and typed collection failures.
- `src/engine/proof/expression/config-consumers.ts` and `config-evidence.ts`: bounded captured-source symbol extraction and canonical admission for the configuration consumer experiment. The evaluator owns the join and the Kernel owns verdicts.
- `src/engine/proof/expression/graph.ts`: iterative graph traversal for cycle and reachability predicates under the evidence budget.
- `src/adapters/sidecar-file/config-sources.ts`: bounded fixture-root capture using the existing filesystem capture owner, with no extraction or proof decisions.
- `src/adapters/cli/baseline-store.ts`: explicit acceptance persistence, conflict detection and uncertain ownership.
- `src/contracts/artifacts/ledger-contracts.ts`: schema contracts and strict validators for ledger.json and its proof accounting sections.
- `src/contracts/sidecar/evidence-envelope.ts`: closed capture provenance, evidence states and observed limit metadata for the ledger envelope.
- `src/contracts/sidecar/module-graph.ts`: canonical graph records shared by the collector and expression reader.
- `src/adapters/sidecar-file/capture.ts`: bounded file acquisition and byte hashing, reused by manifest collectors without moving collection into the engine.
- `src/contracts/artifacts/verification-runs-contracts.ts`: schema contracts and strict validators for verification-runs.json evidence artifacts.
- `src/contracts/artifacts/repair-plan-contracts.ts`: schema contracts and strict validators for repair-plan.json.
- `src/contracts/artifacts/enforcement-contracts.ts`: schema contracts and strict validators for enforcement.json and open-blocking obligation entries.
- `src/contracts/artifacts/open-obligations-summary-contracts.ts`: schema contracts and strict validators for open-obligations-summary.json.
- `src/contracts/artifacts/task-manifest-artifact-contracts.ts`: schema contracts and strict validators for task.json artifacts.
- `src/contracts/base/lifecycle-init-contracts.ts`: payload contracts and input/output validators for the init lifecycle phase.
- `src/contracts/base/lifecycle-execution-contracts.ts`: payload contracts and validators for verify, check, async execution, and event stream messages.
- `src/utils/collecting-validation.ts`: collecting validation primitives that accumulate document-wide error arrays without throwing.
- `src/utils/schema-validation.ts`: unified throwing validation primitives, JSON artifact parsing, and shared predicates for the contracts layer.
- `src/contracts/base/workspace-config.ts`: where a workspace's NormProof configuration lives, as relative paths. One owner because four modules must agree on it — `init` writes these paths, the judge reads them, and both gates look for their rule file. It touches no filesystem; resolution stays with the containment owner.
- `src/core`: host-agnostic proof state, evidence binding, proof gaps, ledgers, verdicts, and summaries.
- `src/engine`: obligation evaluation, norm execution, gates, Task IR, artifact requirements, review, audit, and advisory builders.
- `src/runtime`: orchestration and validated process-record stores.
- `src/runtime/completion-gate`: the pure decision that turns a proof verdict into a host-facing allow or block, and renders the open obligations as a repair path. It reads a verdict and never produces one.
- `src/contracts/hooks`: the shared host-agent hook wire shapes the completion gate reads and writes.
- `src/engine/norm-prose-compiler.ts`: the single-source compilation of a norm profile into the prose a host reads. It is total over the obligation expression grammar and fails closed on an expression kind, a severity, or a threshold it cannot state, because a clause silently omitted here would put the prose and the pack back out of agreement — the exact gap the three-arm comparison shipped once already.
- `src/engine/artifacts/sarif-report-builder.ts`: the projection of a verdict's open gaps into the static-analysis interchange format a pipeline renders natively. It projects an existing summary and performs no second evaluation.
- `src/core/progress-fingerprint.ts`: the identity derived from a verdict's open obligations, missing and failed evidence, and failed verification outcomes. It distinguishes repair that closed a gap from repair that moved without closing one. Proof semantics, which is why it lives here and not among the domain-neutral helpers.
- `src/adapters/completion-gate`: the host-agent `Stop` hook entry (`hook.ts` and `progress.ts`). It maps a hook payload to a cold judgement and a bounded repair decision, storing only disposable session-scoped continuation receipts under `.normproof/cache/` and holding no proof authority.
- `src/adapters/write-gate`: the host-agent `PreToolUse` hook entry (`hook.ts`, `assessment.ts`, `graph.ts`, `index/`). Supports single-shot hook invocation, `--emit-result`, and host-managed `--stdio` JSON-RPC frames over a disposable content-addressed module index under `.normproof/cache/`, with zero proof authority.
- `src/adapters/protocol/stdio-server.ts`: the protocol delivery surface. Newline-framed JSON-RPC on standard input and output with initialization over an explicit supported revision set, serving discovery, a workspace judgement, a single-write or batch-write check, and prose compilation. It is a compiled entry so a host can launch it from the installed archive, it serves only when run directly, and it owns no judgement: `judge_workspace` hands the workspace configuration owner's paths to the same invocation the command line uses, and `check_file_write` collects facts through the collector the hook path uses. An adapter that reached its own verdict here would be a second judgement path.
- `src/adapters/sidecar-file/module-graph.ts`: graph construction and canonical module listings over captured source. `source-parser.ts` owns mandatory versioned TypeScript AST parsing, literal dependency extraction and unique function-name collection; unresolved dependencies retain holes. Declared workspace manifests (`workspace/exports.ts`) are read through the bounded capture owner.
- `src/adapters/sidecar-file/require.ts`: lexical binding and argument facts for runtime loader calls in the captured AST.
- `src/adapters`: filesystem, CLI, process, workspace, capture, and host glue; adapters never decide proof truth.
- `src/adapters/cli`: the installed command. `normproof.ts` is the shebang entry, `dispatch.ts` maps a subcommand name to the owner of that tier and holds no decision of its own, and `init.ts`, `detect-workspace.ts`, `generate-config.ts`, `baseline-accept.ts`, and `baseline-store.ts` handle workspace initialization and explicit baseline acceptance. Detection reports only what it saw and generation writes obligations only for what was reported; nothing here judges.
- `src/adapters/virtual-host/virtual-runner.ts`: the development harness that drives the shadow-check contract from a declared scenario file, reached only through its own script. It survived the transport retirement because it exercises a live contract and no verdict retired it; a report once described it as removed while both the module and its script remained, so it is named here to stop the next reader from half-removing it.
- `src/manifest`: task manifest and profile loading.
- `src/policy`: enforcement and repair policy decisions.
- `src/utils`: narrow domain-neutral helpers.

Tests mirror these responsibilities. `test/structure.test.ts` owns current directory shape;
`vitest.config.ts` limits discovery to `test/**/*.test.ts`, excluding local research copies.
`test/docs` owns documentation hierarchy and historical placement; `test/guard` owns naming,
dependency, proof-boundary, facade, and input-provenance guards — the last of these asserts that no test reads
an input the repository does not track, because a suite that is green only on a machine holding a generated
artifact is a false pass.

`test/package` owns archive inspection, package export restrictions, isolated installation, and
installed-command acceptance. `test/dogfood` owns the one-archive installed workflow exercise; its
summary is release-process evidence, not proof truth.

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
- Keep source directories focused by stable domain ownership and avoid new top-level layers without a documented ownership reason. Do not force artificial 1-file subdirectories merely to satisfy arbitrary flat file-count caps.
- `src/adapters/cli` maps subcommands to their owners, not norm semantics: when a delivery surface starts accumulating decisions, the decision belongs in the judgement path.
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
`docs/architecture/normproof-v2-plan/` owns the compact product line it was written for; its
checkpoint semantics are retained as the judge's re-verification pattern and its terminal transport is
retired. It is a historical planning document, not a description of current capability.

The stable installed product contract is `normproof init`, `normproof baseline accept`, `normproof judge`, `normproof gate write` (`[--emit-result|--stdio]`), and `normproof gate stop` (`[--emit-result]`) — one command, five subcommands, each a thin surface over the single judgement and rule path. **There is no second command.** The Supervisor's attach and control entries, its
session transports, its local socket, and its operator handoff operations are retired: the role is
kept as the judge's re-verification loop and the process is gone. `docs/runbooks/internal-supervisor.md`
is retained as an operator record of what those commands were and states their retirement; it does not
document a reachable surface. `docs/dogfood/installed-workflow.md` owns what the installed workflow
acceptance proves. Historical structure detail is under
`docs/archive/implementation-history/structure/`.
