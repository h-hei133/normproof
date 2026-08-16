# GOAL — The Gated Extension Experiment

## Provenance of this file

Drafted by the Agent at the operator's standing instruction to plan each work block in GOAL.md, then
executed against it. The operator holds the pen. Two consequences bind: the Agent must not weaken a
criterion to make its own work pass, and self-graded success is not proof.

**As with the previous pilot, this file is also the pre-registration.** Tasks, norms, arms, metrics,
predictions and the stopping rule are fixed and committed before any run. The previous contents planned that
pilot, delivered in `615773d`, and reported it underpowered.

## Objective

**Re-run the three-arm experiment with the two defects that made the pilot unreadable actually fixed.**

`assurance.md` §1.7 and `orientation.md` question 4 name them:

1. **Arm C's gate never fired.** A one-shot subagent's writes cannot be intercepted, so arm C degraded to
   completion gating with nothing to report. Arm C was operationally identical to arm A — the treatment was
   never applied.
2. **The tasks could not decay.** ~800 greenfield lines per task, against a founding measurement of r=0.94
   between volume and architectural smells; and the prompt *named the directory layout*, so the structural
   decision most likely to go wrong was made by the task rather than the agent.

Both are fixed here, and neither fix is worth doing without the other.

## What changed, and why each change is the one that matters

### Codex CLI replaces subagents, so arm C is a real gate

`codex-cli 0.147.0` is installed and authenticated (verified). `codex exec` provides `-C/--cd`,
`--ignore-user-config`, `--skip-git-repo-check`, `-c` config overrides and
`--dangerously-bypass-hook-trust`. `.codex/config.toml` in an arm's workspace wires NormProof's hooks, so
**arm C runs with `PreToolUse` firing `dist/adapters/write-gate/hook.js` on every write**: a violating write
is denied in-session, with the real `permissionDecisionReason`, before it lands.

This is the product mechanism rather than a stand-in for it, and it is why D8 named Codex the first host.

The `forbiddenImport` write-rule kind already exists, so the layer norm is enforceable per-write with no new
code. Cycle freedom is not decidable from one write and stays with the completion gate, which is the split
Block 5 established and this experiment inherits rather than re-litigates.

### Extension, not construction, and the layout is no longer given

The task extends a **seed codebase** that already exists, so the structure is inherited and the agent must
decide where new code belongs. The extension features are chosen to create genuine pressure across the layer
boundary — a footer that summarises what the statistics layer skipped, and column ordering by a computed
statistic, both of which invite a `stats → report` import or a cycle.

The seed is generated once, by Codex, with no norms in the prompt, and committed. Its provenance does not
bias the comparison because it is byte-identical across arms; what matters is that it is realistic and
norm-naive.

## Pre-registered design

| Arm | Norm delivery |
| --- | --- |
| **A — control** | extension task only |
| **B — prompt** | extension task plus the norms as prose |
| **C — gate** | extension task only, with NormProof's write gate and completion gate wired as Codex hooks |

**Norms**, unchanged from the pilot so the two are comparable:

1. No dependency cycles among the modules.
2. Layer direction: nothing in `stats/` may import anything in `report/`.
3. No filename carries a version or phase label.

**Runs:** one seed × three arms × two repetitions = **six runs**. Two repetitions is not enough to separate a
small arm effect from run-to-run variance, and that limit is stated here rather than discovered later; it is
enough to detect a large effect, which is what the product claim predicts.

**Metrics:** the existing `test/experiment/measure.ts`, unchanged. It imports nothing from `src/`, which is
what keeps the judge from scoring its own work. Reused rather than rewritten.

**Predictions, fixed before running:**

1. **A shows at least one violation across its two runs.** This is the power check. If A stays clean the
   experiment is underpowered again, the extension task did not create enough pressure, and the result is
   about the design rather than the gate — exactly as last time.
2. **C < A on violations.** The product claim.
3. **B ≈ A**, the replication check against the measured finding that prompt-delivered norms do not improve
   architecture.
4. **C ≥ A on task completion.** If gating blocks the work from finishing, the gate is too strict.

**Stopping rule:** all six runs are reported, including failures and runs the gate blocked. A run that dies
on an API error is retried at most twice and then reported as failed rather than dropped.

## Success criteria

1. **Arm C's gate demonstrably fired**, or the run is reported as one where it did not. Evidence: the write
   gate's denial appears in the run's output, or the completion gate blocked. Without this, arm C is again
   untreated and the comparison is void — this is the criterion the previous pilot failed.
2. **Arm A is uncontaminated.** Its workspace contains no norm document, no `.normproof/`, no
   `.codex/config.toml`, and its prompt contains no norm text.
3. **The seed is byte-identical across all six workspaces**, verified by hash.
4. **All six runs reported**, with per-run metrics.
5. **The result is recorded whatever it is**, including a second underpowered outcome.
6. **The repository is unchanged by the runs** — all workspaces live outside it.
7. **The repository still passes everything**: typecheck, suite, build, package and dogfood acceptance, both
   benchmarks, `judge:self`, clean `git diff --exit-code` after CI's restore.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Structural measurement | `test/experiment/measure.ts` | unchanged; already independent of `src/` |
| Reporting | `test/experiment/report.ts` | extended to read the new workspace names, not rewritten |
| Per-write denial | `src/adapters/write-gate/hook.js` via `.codex/config.toml` | the shipped gate, invoked by the host |
| Completion blocking | `src/adapters/completion-gate/hook.js` | same |
| Layer rule enforcement | `forbiddenImport` write-rule kind | already exists; no new rule kind |
| Workspace configuration | `normproof init` plus a hand-authored pack for the layer norm | `init` does not generate a layering rule by design |

Forbidden: a new metric implementation, a new rule kind, a second judge path, and any edit to the task text
after a run.

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; both benchmarks; `npm run judge:self`; documentation and structure
guards; `git diff --exit-code` after CI's restore step.

## Documentation

`assurance.md` §1.7 for the result, `evaluation-plan.md` for what the run establishes, `product-line.md` for
Block 8's status, `orientation.md` question 4 if its answer changes.

## Completion report

State: whether arm C's gate fired; the six runs and their metrics; which prediction held and which failed;
whether the result is readable or underpowered again; criteria met and not met; and the commit identifier.

A prediction that failed is reported as failed.

---

## Amendment 1 — 2026-08-16, before any reported run

A pre-registration is amended by appending, never by editing what it already said. Everything above stands
as written. This amendment records three things learned from a first attempt whose runs are **void and not
reported as data**, and it is committed before the reported runs begin.

### What voided the first attempt

Six runs were launched two and three at a time. Concurrent sessions triggered rate limiting, surfacing as
`429` and — misleadingly — as `402`. Five of six died mid-turn; two workspaces were never touched at all.
The runner also marked one such run "completed" because its failure detection did not include `429`, which
would have injected a fabricated observation had it not been caught by comparing the workspace against the
seed hash. Runs are therefore **strictly sequential** from here, and a run counts as completed only when the
process exits zero, no gateway error appears, and the workspace differs from the seed.

### Arm C is norms-in-config plus enforcement, not enforcement alone

The one run that did finish showed the agent reading `.normproof/write-rules.json`, whose `message` fields
state the norms in prose. The design above describes arm C as receiving "extension task only"; that was
wrong, and it is wrong in a way no run can fix, because the gate resolves its rules from the workspace and a
shipped `.normproof/` is readable by anyone working in that workspace.

This is not repaired by hiding the file. A repository that carries norms carries them in plain sight, and an
arm whose config were unreadable would measure a product that does not exist. The correction is to the
description rather than the condition:

- **arm B** is norms as prose;
- **arm C** is norms as prose *discoverable in configuration*, plus enforcement.

**The contrast that isolates enforcement is therefore C against B, not C against A.** Prediction 2 is read
as `C < B` on violations; `C < A` remains reported but no longer attributes its difference to the gate
alone. Prediction 3 (`B ≈ A`) becomes load-bearing rather than a side check: if prose alone moves the
result, C−A cannot be attributed and only C−B carries meaning. Whether each arm C agent actually read the
configuration is recorded per run from its transcript, since exposure is now an observation rather than an
assumption.

### The gate's firing is recorded rather than inferred

A gate that allowed every write and a gate that never ran are both silent, and the first pilot could not
tell them apart. Each arm C hook now runs through a wrapper that appends every payload and every decision to
a log outside the workspace, then delegates to the shipped hook unchanged. Success criterion 1 is judged
against that log rather than against the fact that hooks were configured.

No metric, task text, norm, arm assignment, repetition count or prediction is changed by this amendment.
