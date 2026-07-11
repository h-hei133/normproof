# NormProof

NormProof is a Norm Engineering Runtime. It turns domain work norms into executable, verifiable, auditable, and evolvable runtime constraints for agent work.

The current public implementation is the detachable sidecar proof kernel plus review benchmarks. It does not execute the user task itself. It evaluates whether a host agent's completion claim is supported by explicit evidence.

NormProof is host agnostic. The current `pi-shadow` adapter uses ordinary files, git commands, and verification commands; it does not import pi internals or live inside a pi repository.

## Concept

A run directory contains the task, deterministic evidence, a machine-readable `verdict.json`, and a human-readable `report.md`.

Host final answers are claims and process records, not proof evidence. They are not enough to close blocking obligations that require deterministic proof. Git state, changed-file lists, verification commands, and verification exit codes carry stronger authority than a host claim.

## Sidecar Check Contract

NormProof exposes a host-neutral sidecar check contract through `src/contracts/sidecar/sidecar-contracts.ts` and a narrow runtime wrapper in `src/runtime/sidecar-check-run.ts`.

The current sidecar output contract version is `0.22.0`. This version includes `norm-review-result.json` in the stable artifact path map and rejects stale or unknown sidecar contract versions during output validation.

Run the public file-based sidecar command with:

```bash
npm run sidecar:run -- ./sidecar-input.json ./normproof-output
```

The first argument is a sidecar input JSON file. The second argument is an output directory. The command validates the input contract before running, evaluates the existing sidecar runtime, validates the generated sidecar output, and writes artifacts under the output directory. It does not require a host adapter and does not read host-specific state.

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

- `0`: the command ran and produced a valid sidecar proof result, including `proven`, `not_proven`, or `failed`
- `1`: invalid input, invalid contract shape, missing or unreadable input file, output write failure, or unexpected runtime error
- `2`: blocking enforcement explicitly blocked

Process success is not proof success. The process exit code says whether the command ran successfully; `verdict.json` and the `verdictStatus` field in `sidecar-result.json` are the proof result.

Context cost telemetry is approximate and deterministic. It is derived from task text bytes, evidence pointer metadata bytes, declared evidence content bytes from pointer metadata, proof artifact write sizes, obligation counts, and proof gap counts. It records `reportArtifactBytes`, `ledgerArtifactBytes`, and `contextBundleArtifactBytes` as artifact-cost fields. Telemetry does not read raw evidence content and does not change the terminal verdict.

Compatibility rules:

- Hosts do not need to know `pi-shadow` adapter internals.
- Host completion claims are recorded as claims, not accepted as proof.
- `RunInputs` remains frozen to `runId`, `taskText`, `taskAllowsMutation`, and `evidences`.
- Existing `pi-shadow` check-run behavior remains supported.

## v1 Self-development Quickstart

NormProof v1 is an agent-assisted self-development proof workflow bridge.

Public command: `project-development:self-dev`

The command reads one compact JSON input file and writes deterministic JSON to stdout. It supports four explicit modes:

1. `prepare_agent_work`
2. `intake_agent_result`
3. `admit_evidence`
4. `reevaluate_proof`

Run the first example and capture JSON stdout:

```bash
npm run --silent project-development:self-dev -- examples/self-development-v1/01-prepare-agent-work.input.json > examples/self-development-v1/out-01-prepared.json
```

Continue with the example inputs in `examples/self-development-v1/README.md`. The package-script invocation shape is `npm run project-development:self-dev -- <input.json>`; the quickstart recipes add `--silent` so redirected files contain JSON only. The release marker is `docs/releases/v1.md`, and the dogfood walkthrough is `docs/dogfood/v1-self-development-demo.md`.

`verdict.json` and `ledger.json` remain proof truth surfaces. Admission does not make evidence proof; it only allows selected evidence pointers to be projected into controlled proof preview input. Self-development command output is metadata, and controlled preview output is metadata. The command-line `reevaluate_proof` stays blocked when neither injected proof runtime helpers nor explicit safe `localPreviewInput` are supplied. When `localPreviewInput` is supplied, the command can run a local controlled preview by reading only listed safe evidence files under `evidenceBaseDir`.

## Internal Self-development Quickstart

Create a run directory under `.normproof/self-dev`. Run `prepare_agent_work`. Give the prompt projection to the external agent. Save the structured agent result. Run intake, admit, and local preview. Use the preview delta before final proof review.

The internal release marker is `docs/releases/v1-internal.md`, and the recurring compatibility workflow is `docs/compatibility/project-development/internal-self-development-v1.md`. It remains available but is not the primary current product entry and does not define new proof semantics.

## Internal v2 Supervisor

The terminal-first proof sidecar and agent supervisor is implemented for internal use. The stable future entry direction remains `np attach <agent-cli>`; the current direct internal entry is:

```bash
tsx src/adapters/cli-supervisor/cli.ts --manifest examples/internal-supervisor/task.json -- agent-command agent-arg
```

The child starts in the physical git top-level declared by the manifest workspace. The internal flow exclusively owns the run, restores durable status on reattach, supports explicit task and repair packet delivery with `/np send task` and `/np send repair`, creates checkpoints, runs allowlisted verification through full ids or numeric aliases, builds a gate, optionally stores a repair packet, and uses bounded controlled shutdown. The current interface is line-oriented and pipe-based; full terminal control is not promised.

Internal supervisor lifecycle hardening is complete. Exclusive ownership now covers every run mutation; lease publication is complete-before-visible and binds the child process id. Child settlement must be confirmed before ownership cleanup. `termination_unconfirmed` retains the lease and returns failure, and ownership cleanup failure is also a failed session and CLI result. Safe recovery requires positive absence checks for both owner and child. Controlled packet delivery is closed: every send confirms current lease ownership from durable state (including host match); delivery history is rebound to canonical packets during loading and restoration; ownership cleanup waits for active run-mutating control work; unconfirmed control settlement retains ownership; and the internal settlement interval is finite and validated before child spawn. The lifecycle stdin observer remains active through disposal and shutdown until final child settlement, so late errors remain handled without rewriting delivery outcomes. A bounded write deadline may produce an unknown outcome that quarantines the current child input to status and exit only. Committed integration tests lock no-write-after-release behavior, and projection fixtures pass real canonical delivery binding. Packets are not sent automatically and are not automatically executed; repair packet constraints permit explicit delivery but prohibit automatic execution. Unknown means partial child input cannot be ruled out and is not sent, failed, acknowledgement, execution, or proof. A later attached session does not inherit the old live quarantine. Canonical JSON remains packet truth, deterministic projections are child-facing text, and delivery records state child-input write outcomes only. Session state, leases, delivery records, child output, and cleanup results are process records, not proof evidence or proof truth.

Use `examples/internal-supervisor/task.json` with `docs/runbooks/internal-supervisor.md`. The flow is not an external release. Repair result intake, single reconciliation, automatic repair, completion-claim handling, evidence admission, and final proof remain unimplemented.

Planning package: `docs/architecture/normproof-v2-plan/`. The first coding-agent session is recorded at `docs/dogfood/runs/2026-07-10-internal-supervisor-agent-session.md`; the explicit-delivery session is recorded at `docs/dogfood/runs/2026-07-11-controlled-packet-delivery.md`; the lifecycle settlement exercise is recorded at `docs/dogfood/runs/2026-07-11-delivery-lifecycle-settlement.md`. `verdict.json` and `ledger.json` remain proof-owned truth artifacts and are not written by this supervisor flow. Task records, session state, leases, checkpoints, observations, verification results, gate results, repair packets, delivery records, hashes, meta files, agent output, and dogfood records are process records, not proof evidence or proof truth. The next capability direction is repair result intake and single reconciliation.

## Current Technical Solution Snapshot

The current layered solution is:

- **proof-runtime**: the detachable sidecar proof kernel evaluates evidence pointers and derives proof results. verdict.json and ledger.json remain the proof truth surfaces.
- **adapter**: existing `pi-shadow` and sidecar-file adapters own run directories, capture, evidence reading, verification capture, contract validation, and public artifact writes. Adapters do not decide terminal proof truth.
- **adapter-level**: v0.83 begins minimal real observed workspace path metadata with a read-only inventory adapter, v0.84 adds selected evidence reading after v0.83 inventory acceptance, v0.86 adds a minimal active host feedback loop over v0.83-v0.85 metadata, v0.92 adds a guarded project-development loop entry over v0.83-v0.91 metadata, and v0.93 adds guarded project-development public command entry output. These adapters return compact metadata, byte counts, hash metadata, command output, and host-facing continue, repair, blocked, or failed feedback only; they do not perform bulk file reading, execute commands, validate real diff content, validate command output, invoke Continuous Integration, read Continuous Integration logs, validate Continuous Integration output, bind proof evidence, write ledger, close obligations, or finalize completion.
- **contract-level**, **metadata-only**, and **test-harness**: v0.77 through v0.99 project-development feedback work is the current technical solution chain. v0.83 through v0.87 form a limited real observed-state chain: requested path metadata observation, selected evidence reading, binding candidate classification, host-facing feedback loop, and binding dry run. v0.88 adds the non-binding proof-owned binding approval gate, v0.89 adds shadow binding record and builder metadata, v0.90 adds shadow ledger binding integration preview metadata, v0.91 adds sidecar shadow binding artifact output metadata, v0.92 adds guarded adapter-level loop entry metadata, v0.93 adds guarded project-development public command entry, v0.94 adds runtime admission envelope metadata, v0.95 adds Agent Work Packet plus Prompt Projection metadata, v0.96 adds Agent Result Intake plus Post-work Observation Reconciliation metadata, v0.97 adds Proof-owned Evidence Admission Set metadata, v0.98 adds Controlled Proof Re-evaluation Integration preview metadata, and v0.99 adds Narrow Public Self-development Workflow Command metadata. v0.77 through v0.82 project-development feedback work is the current metadata chain. v0.85 adds a proof-owned evidence binding candidate rule over v0.79-v0.84 compact metadata, v0.87 adds a proof-owned binding dry run over v0.85 candidate metadata and v0.86 feedback metadata, v0.88 consumes v0.87 dry-run result and audit metadata, v0.86 feedback metadata, and v0.85 candidate metadata for approval decisions, v0.89 consumes v0.88 approval-gate metadata to produce shadow-only binding records, v0.90 consumes v0.89 shadow binding metadata to produce ledger-adjacent preview metadata, v0.91 packages v0.89 and v0.90 metadata into `project-development-binding-shadow.json` object and deterministic JSON text, v0.92 orchestrates v0.83-v0.91 metadata into guarded continue, repair, blocked, or failed metadata, v0.93 exposes deterministic command output while keeping proof boundaries locked, v0.94 maps v0.93 guarded command output to runtime admission envelope metadata, v0.95 consumes v0.94 metadata to emit JSON-first agent work packet metadata plus deterministic prompt projection, v0.96 reconciles structured agent result claims with post-work observed metadata without admitting evidence, v0.97 consumes v0.96 reconciliation metadata to emit admitted evidence pointer metadata for later controlled proof re-evaluation input, v0.98 consumes v0.97 admitted pointer metadata to create a controlled RunInputs augmentation preview, recompute baseline and integrated verdict previews through existing proof evaluation, and build ledger previews through the existing ledger builder, and v0.99 packages v0.94 through v0.98 surfaces behind explicit step modes while reading compact JSON and emitting deterministic JSON command output. v1.0-rc2 adds a safe local proof preview reader for explicit `localPreviewInput` only. This covers read-only inventory metadata, dry-run harness metadata, proof-owned handoff metadata, deterministic diff policy metadata, verification command observation policy metadata, Continuous Integration status pointer policy metadata, selected-read metadata, selected-read hash metadata, candidate metadata, feedback metadata, dry-run metadata, approval-gate metadata, shadow binding metadata, shadow ledger binding metadata, sidecar shadow binding artifact metadata, guarded project-development loop entry metadata, guarded project-development public command output, runtime admission envelope metadata, agent work packet metadata, prompt projection metadata, agent result intake metadata, post-work reconciliation metadata, admission set metadata, admitted pointer metadata, controlled proof re-evaluation preview metadata, self-development workflow command metadata, public command output metadata, and hash metadata. This chain does not scan directories, perform unrestricted file body reading, execute commands, execute agents, bind proof evidence, patch ledger, write proof artifacts, close obligations by adapter or command logic, validate real diff content, validate command output, invoke Continuous Integration, read Continuous Integration logs, validate Continuous Integration output, or finalize completion.
- **source-pack** and **proposal-only**: source packs, alignment proposals, dogfood scenarios, review results, and proposal outputs are planning or audit metadata. They are not proof evidence.
- **policy**: enforcement, repair, and controlled scaffold resume policy keep proof truth in verdict and ledger surfaces.
- **documentation-lock**: `docs/architecture/current-implementation-system-map.md`, the compatibility map at `docs/architecture/project-development-feedback-capability-map.md`, `STRUCTURE.md`, and focused doc tests lock the current status. Compatibility maps and v1 workflow records do not define the terminal supervisor.

report.md, run-trace.jsonl, context-bundle.json, norm-review-result.json, feedback-to-norm-proposal.json, sidecar-result.json, project-development feedback metadata, selected-read metadata, candidate metadata, feedback metadata, dry-run metadata, approval-gate metadata, shadow binding metadata, shadow ledger binding metadata, sidecar shadow binding artifact metadata, guarded project-development loop entry metadata, guarded project-development public command output, runtime admission envelope metadata, agent work packet metadata, prompt projection metadata, agent result intake metadata, post-work reconciliation metadata, admission set metadata, admitted pointer metadata, controlled proof re-evaluation preview metadata, self-development workflow command metadata, public command output metadata, and hash metadata are not proof evidence. RunInputs remains frozen to runId, taskText, taskAllowsMutation, and evidences. Public artifact paths remain unchanged. The software benchmark total remains 6/2/3/1, and the cross-domain benchmark total remains 23/4/18/1.

v0.96 Agent Result Intake plus Post-work Observation Reconciliation consumes v0.95 packet and prompt projection metadata plus structured agent result metadata and post-work observed metadata. Agent result is a claim until reconciled with observed metadata; prompt hash, changed paths, evidence return ids, and verification claims must align with packet fields. Missing post-work observation keeps the reconciliation out of later admission readiness. v0.96 metadata, prompt text, observed metadata, and agent output are not proof evidence. v0.96 does not execute an agent, admit evidence, write ledger, close obligations, validate command output, validate real diff content, invoke Continuous Integration, or start a production active runtime loop.

v0.97 Proof-owned Evidence Admission Set consumes v0.96 post-work reconciliation metadata and emits admitted evidence pointer metadata only from reconciled post-work selected-read accepted items. `proofAdmissionReady` is an input gate, not admission by itself. Agent claims, agent output, observed metadata, and reconciliation metadata are not proof evidence. v0.97 does not mutate RunInputs, bind proof evidence, write ledger, close obligations, run proof re-evaluation, execute an agent, execute commands, validate command output, validate real diffs, invoke Continuous Integration, or start a production active runtime loop.

v0.98 Controlled Proof Re-evaluation Integration consumes v0.97 admitted evidence pointer metadata and creates a controlled RunInputs augmentation preview without mutating baseline RunInputs. The baseline and integrated verdict previews come from existing proof evaluation, and the baseline and integrated ledger previews come from the existing ledger builder. v0.98 does not patch ledger, write verdict.json, write ledger.json, write proof artifacts, close obligations by adapter logic, execute an agent, execute commands, validate command output, validate real diffs, invoke Continuous Integration, or start a production active runtime loop.

v0.99 Narrow Public Self-development Workflow Command packages v0.94 through v0.98 surfaces behind explicit `prepare_agent_work`, `intake_agent_result`, `admit_evidence`, and `reevaluate_proof` step modes. It reads one compact JSON input and emits deterministic JSON command output. v0.99 adds no new proof logic and does not execute an agent, execute commands, write proof artifacts, patch ledger, close obligations by command logic, mutate baseline RunInputs, validate command output, validate real diffs, invoke Continuous Integration, or start a production active runtime loop. v0.100 hardens this v1 workflow with dogfood coverage and documentation locks. v1.0-rc2 adds the safe local proof preview path for explicit `localPreviewInput` while keeping the same four command modes, package scripts, proof runtime semantics, and proof truth surfaces.

## Project-development Self-development v1 Workflow

`project-development:self-dev` exposes the current project-development self-development workflow as a narrow public command. It reads one compact JSON input file and writes deterministic JSON to stdout. The command packages existing v0.94 through v0.98 surfaces; it does not add proof logic and does not make command output proof evidence.

The v1 workflow uses four explicit modes; external agent work happens outside NormProof between the first two modes:

1. `prepare_agent_work` converts guarded command output into runtime admission metadata, an agent work packet, and a deterministic prompt projection.
2. `intake_agent_result` reconciles structured agent result metadata with post-work observed metadata.
3. `admit_evidence` emits proof-owned evidence admission metadata for later controlled proof preview input.
4. `reevaluate_proof` runs the v0.98 controlled proof preview when a caller supplies explicit proof runtime helpers or explicit safe `localPreviewInput`.

The command-line `reevaluate_proof` remains blocked when proof runtime helpers and `localPreviewInput` are both missing. The local preview path reads only files listed in `readerPolicy.allowedRelativePaths` under a safe relative `evidenceBaseDir`, then reuses the existing proof evaluation and ledger builder through the v0.98 preview entry. v0.98 preview metadata does not replace proof artifacts. `verdict.json` and `ledger.json` remain the proof truth surfaces. v0.99 command output is not proof evidence.

### v1 Limitations

- no automatic agent execution.
- no shell command execution.
- no command output validation.
- no real diff validation.
- no Continuous Integration invocation.
- no proof artifact writing from the self-development command.
- no ledger patching.
- no obligation closure by command logic.
- no long-running background process.
- no production active runtime loop.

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
