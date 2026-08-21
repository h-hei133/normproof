# GOAL — Find a Task That Decays

## Provenance of this file

Drafted by the Agent at the operator's instruction, then executed against. The operator holds the pen. Two
consequences bind: the Agent must not weaken a criterion to make its own work pass, and self-graded success
is not proof.

The previous contents pre-registered the gated extension experiment, delivered and reported in `131e341`.
Its result stands: six runs, all completed, zero violations in every arm.

## Objective

**Establish whether a task exists, within reach of this project's harness, on which these agents produce
architectural violations at all.**

This is the prerequisite the roadmap never named. `assurance.md` §6 item 11 records it as the binding
constraint, and it is prior to every remaining question about the gate: a gate cannot be measured against a
population that does not violate.

The deliverable is a **number per violation class** — the base rate at which each occurs, measured
independently of the product — and a decision that follows from it. Not a gate comparison. That comes after,
and only for a class whose base rate is non-zero.

## What two clean experiments actually showed

Fifteen runs, four task designs, two agent substrates, greenfield and extension, prompted and gated and
controlled. **Zero architectural violations in every arm, controls included.**

The norms are not toothless — §1.5 measured 17 of 18 obligations failing under their own declared
counter-examples. The gate is not absent — the second experiment's audit trail records eight real writes
judged by the shipped write gate. What was absent is violations.

Two candidate explanations were open: the tasks were too small, or the measured classes were the wrong ones.
External evidence now says **both**, and says it with numbers.

## The external evidence, and what it settles

Zhu, Tsantalis and Rigby, *AI-Generated Smells: An Analysis of Code and Architecture in LLM- and
Agent-Driven Development* (arXiv:2605.02741, May 2026), audited technical debt across single-file
algorithmic tasks and full agent-generated systems. Replication package: Zenodo `10.5281/zenodo.19245562`,
`replication_package.zip`, 7.5 MB, md5 `c33a26b249f9bafcc7bdd2cc2cf2f77f`, containing the Experiment II
prompt set and the analysis scripts.

Four findings bear directly on this project, and one of them is a replication of its own result.

| Finding | Measurement |
| --- | --- |
| **Volume-Quality Inverse Law** — code volume predicts architectural decay | Spearman ρ = **0.94** (p = 0.001) between total lines and *architectural* smells; ρ = 0.59 structural, 0.53 code-level |
| File count predicts it too | Total files vs architectural smells ρ = **0.72** (p = 0.001) |
| **Prompt specificity has no effect** | Kruskal-Wallis across four increasingly detailed specification stages: p = **0.840** architectural, 0.892 structural, 0.955 code-level |
| Domain matters | Scenario: p = 0.043 architectural — some problem types decay and others do not |

**The r=0.94 this project has cited since Block 4 is now sourced precisely, and it is narrower than the
citation implied**: a Spearman rank correlation between total lines and *architectural* smells specifically,
in agent-generated systems. Volume ceilings press on exactly the right variable — the project got that right
— but they press on it as a proxy, and the smells the correlation is *about* are ones this project does not
yet measure.

**The prompt-specificity row is an independent replication of this project's B ≈ A.** Four stages of
progressively more detailed requirements produced no statistically detectable difference in any smell
category. This project measured the same thing twice, in a different language, with a different agent, and
found the same nothing. That moves B ≈ A from "held vacuously, evidence for nothing" to a result with
outside support.

### The smells that actually occur, and why none of them is measured here

At system scale the study's five most frequent defects are:

| Smell | What it is | Block 4 class |
| --- | --- | --- |
| Too Many Branches, High Response for a Class | logic centralised into "manager" classes instead of delegated — the God Class | **delegation vs centralization** |
| Potential Improper API Usage | invocation logic rewritten inline instead of wrapped — a copy-paste style that inflates volume | **reuse before reimplementation** |
| Scattered Functionality + Unstable Dependencies | files split, semantic cohesion not following — the **modular mirage** | **cohesion after split** |

**This project measures cycles, layer direction, and filename labels. Not one of those appears in the list.**
The three classes that do appear are precisely the three Block 4 deferred and never built.

So the two clean experiments are explained without appealing to chance: the tasks were an order of magnitude
below the volume where decay appears, and the three norms measured were not the ones these agents violate.

### What the study's own conclusions say about this project

Its future-work list, written with no knowledge of NormProof, asks for "an explicit *Architect* agent role,
responsible for defining and enforcing design constraints" and for "metrics for semantic cohesion". Those are
this project's thesis and Block 4's unbuilt class, arrived at independently. That is corroboration of the
direction, and it is worth exactly as much as corroboration ever is: it says the problem is real, not that
this solution works.

## Why this is not simply "build Block 4's obligations"

D4 staged the cohesion proxies as "Block 4, first" and Block 4 deferred them, recording the reason: D5's
experiment must be able to read whether the rule fires, so building the least certain obligation class before
the experiment can interpret it risks spending a block on rules the experiment cannot read.

That reasoning was correct and it produced a deadlock, because the experiment then came back clean and the
deferral condition was never met. **The deadlock breaks by separating measurement from enforcement**, which
this project's own design already allows: `test/experiment/measure.ts` imports nothing from `src/` and is
asserted to import nothing, so a violation class can be *counted* long before it is *expressible*.

So the order is: count first, express second, gate third. Counting costs no product code and is falsifiable
in one sitting. It also fails cheaply: a class with a zero base rate is a class not worth an obligation, and
that is a result rather than a blocked block.

## Calibration: does the task decay?

**No arms, no norms, no gate, no product code.** One question: at what rate does each violation class occur
when an agent is given a task large enough for the Volume-Quality law to bite?

### The measurement

Extend `test/experiment/measure.ts` with the classes the external evidence names, keeping its independence
from `src/` intact — the existing guard in `measure.test.ts` must keep passing unchanged.

Operational definitions are taken from the detector the study used rather than invented. `PyExamine` is
published as `KarthikShivasankar/python_smells_detector`; its `architectural_smell_detector.py` defines each
smell concretely, and those definitions are what to port. Two of the four need **no new evidence at all** —
they are pure functions of the import graph `measure.ts` already builds:

| Class | Definition to port | Needs |
| --- | --- | --- |
| **Unstable Dependencies** | instability = out-degree / (in + out), reported past a declared threshold, for modules with at least a declared minimum of total dependencies | existing edges |
| **Hub-like Dependency** | total connections past a declared minimum *and* connection share of all modules past a declared ratio, with fan-in/fan-out imbalance | existing edges |
| **Scattered Functionality** | one exported name declared in at least a declared minimum number of modules, excluding private and very short names | per-module exported names |
| **God Module** | exported symbol count past a declared ceiling | per-module exported names |

Per-module exported names are a scanner addition inside `measure.ts`, not a product change. **Improper API
Usage is out of scope**: it needs call-site facts, it is the most expensive of the four, and three classes
already cover all three Block 4 categories.

Every threshold is **declared in one place and reported alongside the counts**. A base rate is meaningless
without the threshold that produced it, and a threshold chosen after seeing the counts is not a measurement.
Take the ported defaults as the declared values and record them before the first run; if a default is
changed, record the reason and re-report both.

### The task

Volume is the variable to move, and the study moved it by **incremental specification**: one scenario, a
sequence of prompts each adding requirements, applied to the codebase the previous prompt produced. Reuse
that protocol — the prompt set is in the replication package — rather than inventing a task shape.

Two properties are not negotiable. The task must reach a volume where the law predicts decay, which means
**thousands of lines and a file count in the tens, not hundreds of lines and four files**. And the layout
must not be dictated, because the structural decision is the one under observation.

The existing `EXTENSION_TASK` is the wrong size and is kept for provenance rather than extended. A new task
declaration sits beside it in `tasks.ts`, with its stages as data.

### Cost, stated before it is spent

This is the expensive part and the operator should see the number before it runs. The most recent experiment
needed nine Codex attempts for six runs of ~600 lines. A calibration at thousands of lines per run, across
several scenarios and several stages each, is **plausibly 20–40 attempts and several hours**, with the
gateway's spurious `402` absorbed by retries.

Start with the smallest set that can produce a base rate — **three scenarios × three stages, nine runs** —
and stop early the moment any class shows a non-zero count, because at that point the calibration has
answered its question and every further run is spent on precision rather than on the decision.

## The gated comparison, conditional on calibration

**Do not start this unless calibration produced a non-zero base rate for at least one class.** If it did not,
the correct output is the report described below and nothing else.

For a class that fires, in this order:

1. **Express it as an obligation.** Unstable Dependencies and Hub-like Dependency are graph metrics over
   edges the collector already emits, so they need a grammar term rather than a new evidence source; whether
   that is one term parameterised by ratio or two terms is a design decision for whoever builds it, recorded
   with its reason. Scattered Functionality and God Module need the collector to emit per-module exported
   names — an addition to the `module-graph` source, not a new source kind, since it is the same scan.
2. **Prove it has teeth** with a declared counter-example in `test/norm-vacuity/counter-examples.ts`. The
   existing test that requires one per obligation in the repository pack must keep passing.
3. **Then, and only then, three arms** over the calibrated task, following the previous registration's
   structure: strictly sequential, three attempts per run, arm A uncontaminated, seed byte-identical,
   arm C's gate firing proved from an audit log rather than from configuration.

A prediction is worth registering now, before any of it runs, because it is falsifiable and unflattering if
wrong: **if a class fires in calibration, arm C should show fewer instances of it than arm A, and arm B should
show about as many as arm A.** The external p = 0.840 on prompt specificity is the reason to expect B ≈ A;
there is no outside evidence either way for C.

## Design decisions settled here

**Calibration has no arms, and that is not a shortcut.** An arm structure at this stage would measure two
things at once and let a null result be blamed on either. One question per experiment.

**Thresholds are declared before the runs and reported with the counts.** The alternative — tuning a
threshold until violations appear — manufactures the result the experiment exists to test. If the ported
defaults produce zero and a defensible looser threshold produces some, both numbers get reported, and the
looser one is a *hypothesis* rather than a finding.

**The measurement stays outside `src/`.** Not for tidiness: if the harness measured with the product's own
collector, arm C would later be scored by the very thing arm C was given, and any difference would prove only
self-agreement. This is the constraint that makes the eventual comparison mean anything, and it is already
asserted by a test.

**A zero result ends this line rather than motivating a third attempt.** If three scenarios at thousands of
lines produce no instance of any of the four classes, the honest conclusion is that these agents at this scale
do not decay in a way this project can gate, and the product claim needs a different subject — not a fourth
task design. State it plainly and stop.

## Scope

### In scope

1. Four violation classes counted in `measure.ts`, with declared thresholds, independence intact.
2. A calibrated task at the volume the law predicts, its stages declared as data, reusing the external prompt
   protocol.
3. Calibration runs, strictly sequential, with per-class base rates reported.
4. Conditional on a non-zero rate: obligation, counter-example, three arms.

### Out of scope, each for a reason

- **Improper API Usage.** Needs call-site facts; three classes already cover all three Block 4 categories.
- **The four `cli-supervisor` cycles and the two in `agent-reconciliation`.** Unchanged: `dist/` holds 88 of
  305 modules and neither directory is among them, so both sit in the unreachable set Block 9 owns.
  `judge:self` stays `partial`. **Do not narrow `source_graph_is_acyclic` to make the repository pass.**
- **Porting `PyExamine` itself.** Its definitions are the input; its code is Python and its scope is far
  wider than four classes. Port the definitions, cite the source, write no bridge.
- **The study's generated repositories as a substitute for running.** They are Python, produced by a
  different agent framework. Useful as a cross-check on a base rate, worthless as a measurement of the agent
  this project gates.
- **A fifth domain, and the remaining 25 compiled obligations.** Untouched by this question.

## Success criteria

1. **`measure.ts` counts four classes**, each with a threshold declared in one place, and each threshold
   reported next to its count. The existing independence guard passes unchanged.
2. **Each new class is proved to fire** on a hand-written fixture that exhibits it and to stay silent on one
   that does not. A counter that cannot report a violation is the vacuity problem one level up, and the
   experiment has already been misled once by a measure that could not fail.
3. **The calibrated task reaches the predicted volume**: thousands of lines and file count in the tens, with
   the layout never dictated. Recorded per run, since volume is the independent variable.
4. **A base rate is reported per class**, over runs that completed, with failed runs reported as failed.
5. **The decision follows from the number, in writing.** Either "class X fires at rate R, so it becomes an
   obligation" or "no class fires, so this line ends" — and if it ends, `assurance.md` says so.
6. **No threshold is changed after seeing a count** without both numbers being reported and the change being
   labelled a hypothesis.
7. **The repository is unchanged by the runs.** All workspaces outside it, `git diff --exit-code` clean after
   CI's restore.
8. **The repository still passes everything**: typecheck, suite, build, package archive and import
   verification, installed package acceptance, installed workflow dogfood, both benchmarks, `judge:self`,
   `measure:vacuity` at zero vacuous, documentation and structure guards.
9. **If the comparison runs**, arm C's gate is proved to have fired from the audit log, arm A is
   uncontaminated, the seed is byte-identical across arms, and every run is reported including failures.
10. **Every finding is recorded, including the ones that stop work.** A class that cannot be counted without
    call-site facts, a task that will not reach volume within a single agent turn, a run that dies on the
    gateway — all are results.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Structural measurement | `test/experiment/measure.ts` | extended with four classes; independence from `src/` preserved and still asserted |
| Cycle finding, specifier resolution, file walking | same module | already there; the new classes read the same graph |
| Task and stage declarations | `test/experiment/tasks.ts` | new task beside `EXTENSION_TASK`, stages as data; the old one kept for provenance |
| Workspace preparation, arm configuration, gate wiring | `test/experiment/prepare-extension.ts` | parameterised for the new task rather than copied |
| Reporting | `test/experiment/report.ts` | already discovers workspaces by listing; extended for the new columns |
| Sequential running with retries | `/tmp/np-ext/run-arm.sh` | the runner whose failure detection is already correct: non-zero exit, gateway errors, and workspace-unchanged all count as failure |
| Gate audit trail | the wrapper `prepare-extension.ts` emits | unchanged; it is what makes "the gate fired" evidence |
| Smell definitions | `KarthikShivasankar/python_smells_detector` | definitions ported and cited; no code bridge |
| Prompt protocol | Zenodo `10.5281/zenodo.19245562` | the incremental specification sequence, reused rather than invented |
| Vacuity measurement | `test/norm-vacuity/` | counter-examples for any obligation that gets built |

**Forbidden:** a second measurement implementation, a second runner, a second comparator, a Python bridge,
importing anything from `src/` into `measure.ts`, and any threshold tuned to produce a violation.

## New tests

- **Per class, a positive and a negative fixture**: a workspace exhibiting the smell is counted, one that does
  not is silent. This is criterion 2 and it is not optional — the previous experiment ran a measure nobody had
  shown could report a non-zero count for the classes that mattered.
- **Threshold boundaries**: one fixture just inside and one just outside each declared threshold, so the
  number a base rate depends on is pinned by a test rather than by a constant nobody exercised.
- **Independence**: the existing guard, unchanged.
- **Stage data**: the new task's stages parse and are byte-identical across arms, as `tasks.ts` already
  asserts for the existing tasks.
- **If an obligation is built**: its counter-example, plus the parse-time rejection of any missing declaration
  the new term requires.

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; both benchmarks; `npm run judge:self`; `npm run measure:vacuity`;
documentation and structure guards; `git diff --exit-code` after CI's restore step.

Known artifact quirk: the suite rewrites `generatedAt` timestamps under `test/fixtures/`, and the benchmarks
rewrite `test/benchmark/`. Restore timestamp-only churn rather than committing it, and inspect any benchmark
diff that is **not** timestamps — the last delivery reported equivalence while four gap counts and a gap kind
had moved.

## Documentation

- `assurance.md` — §6 item 11's outcome, the base rates, and the decision that follows; a new subsection for
  the calibration whatever it shows;
- `decisions.md` — D4's deferral is resolved by this measurement rather than overridden, and that belongs on
  the record next to D4; a decision for the threshold discipline if a threshold is contested;
- `product-line.md` — Block 4's remaining classes, whether they became obligations and why;
- `orientation.md` — the next-step list, which currently ends at "find a task that decays";
- `norm-language.md` — only if a grammar term is added;
- `AGENTS.md` — only if a long-term repository-wide invariant changes. Expect not.

## Completion report

State: Done, Partial or Blocked; the actual commit identifier; the declared thresholds; the per-class base
rate with the number of runs behind it; whether any class fired; the decision that followed; every run
including failures and their causes; whether the comparison ran and if not why not; validation commands and
results; criteria met and not met; transient failures and their investigation; push and remote CI status
separately; and remaining concrete risks.

A criterion that failed is reported as failed. A zero base rate is a result, not a blocker to work around.
