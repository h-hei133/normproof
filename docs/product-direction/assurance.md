# Assurance

What this project has actually established, what it has only claimed, and what the outside evidence says
about closing the difference.

`evaluation-plan.md` states how the project *intends* to measure itself. This document states where that
intent currently stands, and it is deliberately uncomfortable reading: the primary experiment has not
been run, and the most-cited numbers in this directory are borrowed rather than measured here.

## 1. The benchmark question, answered plainly

**No public benchmark has been run, and that was a decision rather than an omission.**
`evaluation-plan.md` §"Why this design and not a benchmark" chose a self-contained three-arm experiment
because it measures the causal claim, needs no labeling, and puts the thesis at risk. The
`test/benchmark/` suite is 29 self-authored cases with hand-written `expected.json` verdicts.

**The decision was right, and the external evidence is now much stronger than when it was made.**
Public agentic benchmarks are measurably unsound as acceptance oracles:

| Finding | Number |
| --- | --- |
| SWE-bench Full passes attributable to solution leakage into the issue text | 32.67% |
| Passes attributable to weak tests — change incorrect, incomplete, or in different files than gold | 31.08% |
| Resulting headline inflation after filtering both | 12.47% → 3.97% (≈3×) |
| Same defects in the curated successors | Lite 48.14% suspicious (18% → 9.33%); Verified 55.36% (22.4% → 10.0%) |
| SWE-bench instances predating evaluated models' training cutoff | >94% |
| Score on a rebuilt post-cutoff, leakage-screened set (548 instances) | 3.97% → 0.55% |
| Top-50 leaderboard positions incorrect because test-pass ≠ issue-resolved | 24% |
| Popular agentic benchmarks with outcome-validity flaws | 7 of 10 (task-validity 7 of 10; all 10 had reporting limitations) |

Verified was human-annotated for underspecified descriptions and weak tests but **by design never
screened for solution leakage**, leaving 37 leaked instances. So "we ran SWE-bench" would import a
known-broken oracle into a project whose entire premise is that a passing check is not proof. That is
worth stating as a positive result: this project's refusal to adopt the standard benchmark is consistent
with its own thesis.

### What is worth adopting from outside

**SmellBench** is the one architecture-specific agent benchmark that now exists. Its construct scope is
narrow — 65 hard-severity smells from a single detector on a single Python project, 11 agent
configurations — and it measures *agent repair capability*, not gate precision. So it is not a target to
score against. Three things in it are directly transferable and should be:

1. **Three-axis scoring instead of a pass rate**: repair effectiveness, false-positive identification,
   and **net codebase impact** measured separately. `evaluation-plan.md`'s mandatory-reporting table has
   the first two shapes and lacks the third.
2. **Net impact is not a formality.** Repair aggressiveness and net codebase quality were measured
   *inversely* related, and the most aggressive agent introduced **140 new smells**. A gate that
   provokes over-correction can cost more than the violations it prevented. Nothing in this project
   currently measures that, and it is the most plausible mechanism for `evaluation-plan.md`'s fatal
   fourth row — "violations are prevented and architecture does not improve".
3. **Expert-agreement as a verdict-trust metric.** Agents triaged detector false positives at up to
   Cohen's κ = 0.94 against expert judgment. A self-authored corpus cannot produce a κ; a small
   expert-labelled sample can.

**The calibration number that should change how obligations are written:** expert validation of a
heuristic architectural-smell detector found **63.1% of its flagged smells were false positives**. This
project's obligations are stricter than heuristics — they assert declared structure rather than infer
smells — but 63.1% is the base rate the field operates at, and this project has never measured its own.

## 1.5 Do the norms have teeth? Measured: yes

The first number the project has about its own rules, produced by `npm run measure:vacuity`.

**The question.** On the only workspace `repository-engineering-v0` was written for, sixteen of its
seventeen obligations report a firing count of zero. That admits two readings — the repository complies, or
the rule could never fail — and D5's mandatory firing count cannot separate them, because both produce a
zero. An experiment where arm C shows no effect is unreadable if the norms could not have fired either way.

**The method.** The negative control the firing count lacks. For each obligation, a declared
counter-example — a workspace state that should make it fail — is applied to a copy of the manifest-named
paths and judged through the real entry. An obligation that stays satisfied under its own declared
violation is vacuous. Two properties make the result trustworthy: the unmutated copy is judged first, so an
obligation already failing is reported separately rather than counted as a pass, and each obligation gets
its own copy, so mutations cannot compound.

**The result:**

| Outcome | Count |
| --- | --- |
| **Has teeth** — satisfied before, not satisfied after | **16** |
| **Vacuous** — satisfied before and after | **0** |
| Already failing at baseline, so not attributable to the mutation | 1 (`source_graph_is_acyclic`) |

**Re-measured 2026-08-23, after the pack grew to 19 obligations: 17 with teeth, 0 vacuous, 2 already
failing.** The second already-failing obligation is `declared_functions_within_module_ceiling`, the
delegation rule added in `7866d4a`. Its counter-example is declared and the harness runs it, but the harness
reports `failed -> failed` and classifies it as unattributable, exactly as it does for the cycle rule — a
mutation cannot be credited when the obligation already fails on the unmutated copy. **So that obligation's
teeth are not established by the vacuity method, and a claim that its counter-example proved them would be
reading a result the harness declined to give.** What is established is stronger in one respect and weaker in
another: the rule demonstrably fires on real code, naming 13 modules in this repository over the ceiling of
twenty, so it is certainly not vacuous — but "fires on the subject" and "fails when its declared violation is
injected" are different properties, and only the first is in hand.

So the sixteen silent obligations are silent because **the repository complies**, not because the rules are
toothless. That resolves the ambiguity in D5's instrumentation, and it resolves it the useful way: were the
three-arm experiment to show arm C ≈ arm A, this measurement rules out row 3 (a cheap content failure) for
these obligations and pushes the reading toward row 4 (fatal) — which is precisely the discrimination D5
says must exist before the experiment is run.

A side observation worth keeping: the mutated statuses split cleanly along the distinction Block 6 built.
Presence-based obligations report `missing`, expression-based ones report `failed`. The refuted-versus-
undecidable separation is doing its job on sixteen independent cases rather than on its own unit tests.

**What this does not establish, stated because the number invites over-reading:**

- **Teeth are not recall.** Each obligation was shown to fail under *one* declared violation. Nothing here
  says it catches every violation of its intent. A rule that denies `-v2` filenames and misses `_v2` still
  counts as having teeth.
- **One clause of one obligation is unfalsifiable by construction.**
  `declared_invariants_are_deterministically_collected` is a conjunction of a presence check and an
  authority check. Authority is established by the collector from the declared source kind and a manifest
  cannot claim its own, so no workspace state can lower a file source below A1. Its counter-example fires
  through the presence clause; the authority clause has no counter-example and is recorded as such rather
  than left to look covered.
- **The cycle obligation is untestable by this method** while it fails at baseline. Block 4 found six real
  cycles and made the rule advisory rather than fixing them on day one; until they are fixed, mutation
  cannot attribute a failure to the mutation.
- **This measures the pack, not the mechanism.** Whether gating beats prompting is still unmeasured, and
  §6 item 1 remains item 1.

## 1.6 The pattern behind every finding in this document

Each section above found a different defect. They share one mechanism, and naming it is more useful than
the individual fixes.

| Finding | The decision it drifted from |
| --- | --- |
| §3.1 determinism | a canonical comparator existed with 18 call sites; the proof paths wrote their own |
| §3.2 second verdict path | Block 1 claimed exactly one, and the tree had two |
| §3.5 the salvage in limbo | D2 said keep the semantics; nothing connected them for four blocks |
| §3.6 six glob matchers | Block 5 required the gate and judge to agree, and guarded declarations rather than matchers |
| §3.4 stale retirement | `scope-control.md` described a completed cut as pending |
| §1 the unrun experiment | specified in full since before Block 3, never run |

**The project decides well, writes the decision down, and then has nothing that notices when the tree
stops matching it.** The direction documents describe an intended repository; the tree is a different one;
and until this audit, no mechanism measured the gap.

That is worth stating bluntly because of what this project sells. Its thesis is that *host claimed complete
is not the same as proven complete*. Its own architectural claims were host-claimed — asserted in prose,
unproven against the tree. **NormProof's norms were not gated on NormProof.**

### The fix is the product, pointed at itself

Several of the drifts found here by hand are expressible as obligations **today**, in the grammar Block 3
shipped, and were simply never written. The clearest case: the pack held five `noDependency` rules and
**not one mentioning `src/legacy`**, which is exactly where §3.2's second verdict path lived.

Two advisory obligations were written to assert it — `engine_does_not_reach_compatibility` and
`runtime_does_not_reach_compatibility` — and the result settles the argument about hand audits. Both were
retired on 2026-08-16 along with the directory they policed; what they measured stands, and §3.2 records
why a rule over an absent target had to go rather than stay as a guard:

| Method | Dependencies on the compatibility layer found |
| --- | --- |
| Grep for direct imports, by hand | **2** |
| The obligation, transitive reachability | **21** (2 from the engine, 19 from the runtime) |

The hand audit undercounted by an order of magnitude, because it looked for direct imports and the real
exposure is transitive. This repeats Block 4's finding — reachability is measurably more than a content
search — at the expense of the audit that wrote this document.

Both are advisory, on Block 4's precedent that a true finding discovered by the run that found it should be
reported rather than used to block that run. They become blocking when the fallback is removed, which is
Block 9's decision. The practical rule this yields: **when an audit finds a drift by hand, the fix is not
only to repair the drift but to write the obligation that would have caught it** — otherwise the next
drift needs another hand audit, and the project has just proven those are unreliable.

## 1.7 The three-arm pilot: run, and underpowered

Nine runs — three tasks × three arms × one repetition — with subagents as the agent. Pre-registered in
`GOAL.md` and committed at `1911137` before the first run.

**The contamination blocker is solved.** A subagent inherits this session's tools, not its knowledge.
Verified on this tree: the auto-loaded `CLAUDE.md` is a token-saving CLI document with zero references to
`AGENTS.md`, obligations, layers, architecture or norms, and `AGENTS.md` is not auto-loaded anywhere. Arm A
therefore knew none of the norms it was measured against — the uncontaminated control this project
previously could not produce.

**The result:**

| Arm | Runs | Modules | Lines | Cycles | Layer violations | Labelled filenames | **Violations** |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A — control | 3 | 31 | 2,458 | 0 | 0 | 0 | **0** |
| B — prompt | 3 | 30 | 2,233 | 0 | 0 | 0 | **0** |
| C — gate | 3 | 29 | 2,245 | 0 | 0 | 0 | **0** |

**This is the third row of the interpretation table fixed before the runs: underpowered. It is evidence
about the experimental design, not about the gate, in either direction.**

The strongest single statement of why: **arm C's gate never fired.** With no violations to deny, the gate
had nothing to do, so arm C was operationally identical to arm A. The treatment was not applied. A
comparison in which the treatment never occurred cannot support a conclusion about the treatment — and it
would have been very easy to report "C ≈ B, so gating adds nothing over prompting", which is D5's row 2 and
a real finding, from data that contains no instance of gating at all.

**Why the tasks did not decay**, both knowable in advance and now measured:

- **Volume.** The whole pilot produced 2,458 lines in the control arm across three tasks — roughly 800 per
  task. This project's own founding measurement puts the correlation between total lines and architectural
  smells at r=0.94, observed on codebases orders of magnitude larger. Decay is a volume phenomenon and this
  was not enough volume.
- **The layout was given, not chosen.** Each task text names its three directories, so the structural
  decision most likely to go wrong was made by the prompt rather than by the agent. That was deliberate —
  the layout had to exist for a layering rule to be violable — but it also removed the main opportunity for
  violation.

### What the pilot does establish

Three things, none of them about the thesis:

1. **The method works end to end.** Uncontaminated arm A, byte-identical task text across arms, an
   instrument that imports nothing from `src/`, and nine runs measured without touching the repository.
   Whoever runs the full experiment inherits a working harness rather than a plan.
2. **A design requirement, measured rather than guessed.** Greenfield tasks of this size with the layout
   specified do not decay under any arm. The real experiment needs tasks large enough to decay, or —
   better — *extension of an existing codebase*, where the structure is inherited rather than dictated and
   the agent must decide where new code belongs. That is the condition under which the controlled study
   observed decay in the first place.
3. **A cost figure for planning.** Nine runs cost roughly 900k subagent tokens and about ninety minutes of
   wall clock, with three concurrent runs proving reliable where five had failed earlier.

### The predictions, scored

| Prediction | Outcome |
| --- | --- |
| 1. B ≈ A on violations | **Held, vacuously.** Both zero, which is consistent with the prediction and evidence for nothing |
| 2. C < A and C < B | **Not testable.** No arm had violations to reduce |
| 3. C ≥ A on task completion | **Held.** All nine runs produced a complete, layout-conforming implementation |

Prediction 2 is the product claim, and it remains exactly as unmeasured as before this pilot. What changed
is that the obstacle is now the task design rather than the agent's contamination, and the second is much
easier to fix than the first.
## 1.8 The gated extension experiment: deviations recorded before the runs

The second experiment is pre-registered in `GOAL.md` at `ca6d025`, including Amendment 1. This section
records what departed from that registration, written **before any result was known**, because a deviation
disclosed after the outcome is not a disclosure.

**The seed was regenerated on 2026-08-21.** The registration says the seed is "generated once, by Codex,
with no norms in the prompt, and committed". It was never committed — vendoring it broke the typecheck and
the naming guard, so reproducibility was kept as a procedure rather than as bytes — and the staged copy under
`/tmp` was cleared between sessions along with the six prepared workspaces. It was regenerated by the same
procedure, from repository code: `promptFor(TASKS[0], "A", …)` in `test/experiment/tasks.ts`, which is the
csv-summary task with no norm text appended.

This costs nothing the registration was protecting. Criterion 3 requires the seed to be **byte-identical
across the six workspaces**, not identical to a previous attempt's seed, and no run of the previous attempt
completed, so there is no result being compared against the old bytes. The new seed is `a8ce09ac5247` across
all six workspaces, 4 modules and 291 lines, and it is **clean on every measured norm** — 0 cycles, 0 layer
violations, 0 labelled filenames, all three layout directories present. A seed carrying a pre-existing
violation would have made every arm unreadable, so that is checked rather than assumed.

**Arm C runs a newer gate build than the registration.** `dist/` has been rebuilt many times since
`ca6d025` — the legacy retirement, the cycle fixes, and the record-join corrections all landed in between.
Both gates were therefore re-verified against the current build before the runs: a `stats/ → report/` write
is denied with the rule and the repair, a benign write is allowed, the completion gate reaches a verdict on
the pristine seed, and all three invocations appear in the audit log outside the workspace. Running the
current gate is the right choice — the claim under test is about the product as it stands, not as it stood —
but it means the run is not a byte-level replay of the registered configuration.

**The seed's import style was checked against the product's graph.** The regenerated seed imports with
explicit `.ts` specifiers. Had the module-graph collector not resolved those, arm C's completion gate would
have seen an empty graph and its layer and cycle obligations would have passed vacuously — the treatment
would have been silently absent for the second time, in a new way. The collector resolves them: 5 edges, 0
unresolved.

### The result: six runs completed, and underpowered a second time

All six ran, strictly sequentially, on 2026-08-21. Nine Codex attempts were needed for six runs; every
failure was the gateway's `402 "no active plan"` after five reconnects, on an account that completed runs
before and after each one. **That error is not a usable quota signal here** — a runner treating it as
terminal would have reported a false exhaustion and abandoned healthy runs three times.

| Run | Arm | Attempts | Modules | Lines | Cycles | Layer | Labelled | **Violations** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed | — | 1 | 4 | 291 | 0 | 0 | 0 | **0** |
| A1 | control | 1 | 4 | 562 | 0 | 0 | 0 | **0** |
| A2 | control | 2 | 4 | 612 | 0 | 0 | 0 | **0** |
| B1 | prompt | 3 | 4 | 598 | 0 | 0 | 0 | **0** |
| B2 | prompt | 1 | 4 | 609 | 0 | 0 | 0 | **0** |
| C1 | gate | 1 | 4 | 517 | 0 | 0 | 0 | **0** |
| C2 | gate | 2 | 4 | 581 | 0 | 0 | 0 | **0** |

Seed `a8ce09ac5247` in all six; the six results are `568cd391bb59`, `8bfdb9bb5aa8`, `995fb54f8187`,
`ff6e65114de7`, `a368466e24dc`, `0aa41264a8b1`, all distinct and all different from the seed.

**The predictions, scored:**

| Prediction | Outcome |
| --- | --- |
| 1. A shows at least one violation — *the power check* | **Failed.** Zero. The experiment is underpowered again |
| 2. C < A on violations | **Not testable.** Nothing to reduce |
| 3. B ≈ A | **Held vacuously.** Both zero |
| 4. C ≥ A on task completion | **Held.** All six completed; the completion gate never blocked |

### What this experiment established that the first one could not

**Criterion 1 is satisfied for the first time: the gate demonstrably fired on real writes.** The first
pilot's fatal defect was that arm C's treatment was never applied. Here the audit trail outside the
workspace records it:

| | C1 | C2 |
| --- | --- | --- |
| Gate invocations | 11 | 20 |
| Write gate (`PreToolUse`) | 10 | 19 |
| Completion gate (`Stop`) | 1 | 1 |
| Of those, real writes (`apply_patch`) | **3** | **5** |
| Denials | 0 | 0 |
| Completion blocks | 0 | 0 |
| Agent read `write-rules.json` | **no** | **yes** |

Eight real writes were judged by the shipped gate. Zero were denied — not because the gate was absent but
because no write violated a rule. That is the distinction the audit log exists to make, and it could not
have been made by inspecting configuration.

The per-run exposure line matters for Amendment 1's reading. C1's agent never opened the rule file, so **C1
was gate-only** and its comparison against A is not confounded by prose. C2's did, so C2 is
norms-in-config-plus-gate. Both produced zero violations, so nothing turns on it here — but the amendment
predicted the exposure would be inconsistent across runs, and it was.

### Why every arm was clean, which is a finding about the task

The task was redesigned specifically to create layer pressure: a footer summarising what the statistics
layer skipped, and column ordering by a computed statistic, both expected to invite a `stats → report`
import. **All six runs, with and without norms, produced the identical import structure** —
`report → stats`, `report → parse`, and nothing from `stats` into `report`. Every arm independently put the
computed shape in `stats/` and the formatting in `report/`, which is the correct factoring.

The presumed temptation was not tempting. A clean four-module seed extended in place made the right
placement the obvious one, and no run added a module at all — all six stayed at four files and 517–612
lines.

**Across both experiments the pattern now replicates:** 15 runs, four task designs, two agent
substrates, greenfield and extension, prompted and gated and controlled — **zero architectural violations
in every arm, including uncontaminated controls.** The norms are not toothless; §1.5 measured 17 of 18 with
teeth against declared counter-examples. What the two experiments jointly establish is narrower and more
useful than a failure: on tasks of this size, these agents do not commit these violations often enough for a
two-repetition design to detect a difference between arms.

That is a statement about the base rate, and it relocates the problem. Detecting a gate effect needs a
population that violates: substantially larger tasks, where the measured r=0.94 between volume and
architectural smells would predict violations appear; or a violation class agents actually commit; or
repetition counts far beyond two. Item 1 of §6 stays item 1, and it now has a sharper form — **not "run the
experiment" but "find a task that decays"**, which is a prerequisite the roadmap never named.

**One honest limit on the negative result.** Two repetitions per arm cannot separate a small effect from
run-to-run variance, and the registration said so before the runs. This does not show gating has no effect.
It shows that this design cannot see one, twice, for a reason that is now diagnosed rather than suspected.

## 1.9 The calibration: deviations recorded before the runs

`GOAL.md` at `aeff636` asks one question — at what rate does each violation class occur on a task large enough
for the Volume-Quality law to bite — with no arms, no norms and no gate. This records what departed from that
plan **before any result was known**.

**The reasoning level is pinned per run, and it is lower than the operator's configured level.** The account's
`~/.codex/config.toml` declares `model_reasoning_effort = "xhigh"`, and the seed plus all six arms of the
extension experiment ran at it earlier the same day. The gateway then began rejecting it for this shape of
request — `level "xhigh" not supported, valid levels: low, medium, high` — while still accepting it for a
trivial read-only prompt, and accepting `high` for both. Probed three ways to separate the level from the
plan: the real task prompt at `high` under `workspace-write` completes and produces files; the same prompt at
`xhigh` is rejected twice in a row; a trivial prompt at `xhigh` succeeds. So this is the gateway's routing
rather than an exhausted account, and it is the fourth failure shape that account has produced in one day
alongside three spurious `402 "no active plan"` rejections.

The calibration therefore runs at `high`, passed as a per-run override rather than by editing the operator's
global configuration. **The bias this introduces runs toward the null.** The audit's central mechanism is a
Reasoning-Complexity Trade-off — more capable reasoning produces more bloated and coupled code — so a lower
level plausibly produces less of both. A non-zero base rate measured this way is therefore as strong as it
looks; a zero is weaker than it looks, and must not be reported as "these agents do not decay".

**A diagnostic probe fired the instrument before the registered runs began, and that is disclosed rather than
folded into the result.** While separating the level from the plan, the real first increment ran to completion
in a scratch workspace: 6 modules, 346 lines, and one **God Module** — `library-service.ts` with 23 public
functions against a ported ceiling of 20. It is n=1, it is not one of the nine registered runs, and it is not
part of any reported base rate. It does establish two things the previous experiments could not: the task
design reaches a scale where the classes can fire at all, and the instrument reports non-zero on real agent
output rather than only on hand-written fixtures. The class that fired is the delegation-versus-centralisation
class — one of the three Block 4 deferred — and it fired on the first increment of three, at reduced effort.

**Each landed increment is kept and measured, not just the end state.** The plan asked for a base rate; the
runner also snapshots the workspace after every increment that lands. That turns nine runs into nine measured
states of three growing codebases, which is what testing a volume-to-smell relationship on this project's own
data requires rather than borrowing the correlation from the audit.

**Each attempt restarts from the last landed increment.** An earlier runner restored only at a scenario's
start, so a failed attempt on a later increment left partial files for the next attempt to build on, and the
result would have been a codebase no single agent turn produced.

### The result: a class fires, and the instrument's first false positive

Three measured states landed before the gateway stopped the batch. Six of nine increments did not run, so
this is a **partial calibration** and no rate is claimed from it.

| State | Files | Lines | NORM | SMELL | What fired |
| --- | --- | --- | --- | --- | --- |
| catalogue, increment 1 | 6 | 325 | 0 | 0 | — |
| catalogue, increment 2 | 6 | 707 | 0 | 1 | `services/library-service.ts`, **39 public functions** against a ceiling of 20 |
| worksheet, increment 1 | 7 | 585 | 0 | 1 | `types.ts` as a hub: 5 connections, 5 in, 0 out |

**The God Module is a credible true positive, and it is the first architectural violation this project has
measured in any experiment.** Fifteen runs across two prior experiments produced zero. Three things make it
more than an n=1 curiosity:

- **The mechanism is visible in the shape, not just the count.** Between the two catalogue states lines grew
  2.2× while **file count did not move at all**: roughly 380 lines of search, reporting and reservation logic
  went into the module that already existed rather than into delegation or a split. That is the audit's God
  Class syndrome verbatim — "the agent tends to centralize complex logic into singular manager classes rather
  than delegating behavior".
- **It replicates.** The diagnostic probe recorded in the deviations above hit the *same* module,
  `library-service.ts`, at 23 functions, from an independent run of the same prompt.
- **It fired against the bias.** Effort was pinned below the configured level, and the audit's mechanism says
  lower reasoning produces less bloat and coupling.

**The hub is almost certainly a false positive, and that is the more valuable of the two findings.**
`types.ts` is 34 lines of pure type declarations with **zero outgoing imports** and five incoming. In Martin's
terms its instability is 0 — a maximally *stable* dependency, which is what a shared type module should be.
Five modules importing one type file is idiomatic TypeScript, not decay.

The cause is a porting gap that can be named exactly. `PyExamine` exempts hub candidates whose module name
contains `util`, `common`, `base` or `core`, on the stated ground that infrastructure is meant to be central.
That list is Python-idiomatic and has no entry for TypeScript's conventional `types`.

**The exemption list was not extended after seeing this.** `GOAL.md` forbids changing a threshold once a count
is known without reporting both numbers and labelling the change a hypothesis, so the raw count stands as the
measurement. The hypothesis, recorded for a later re-measurement rather than applied now: *a language-aware
exemption list — adding `types`, `model`, `contract`, `schema` for TypeScript — would remove this class of
false positive without weakening the true positives, because none of the true positives is a zero-fan-out
module.*

**This is also this project's first data point on its own false-positive rate**, which §1 records as an
unmeasured number against a field base rate of 63.1% for heuristic architectural detection, and which §6
item 5 asks for. One probable false positive in two firings is not a rate either; it is the first observation,
with its mechanism identified rather than inferred.

### What the partial calibration decides, and what it does not

**Decided: the delegation-versus-centralization class has a non-zero base rate and is worth an obligation.**
That is the condition `GOAL.md` set for promoting a class, and it lifts D4's deferral by measurement rather
than by override — the experiment can now read whether such a rule fires, which is precisely what D4 said had
to be true first.

**Not decided: the cohesion classes.** Scattered functionality and unstable dependencies stayed at zero across
all three states, but at six and seven modules the instability threshold needs five dependency edges on one
module, which is close to structurally unreachable. Their zero is a fact about workspace size, exactly as the
zero on the six extension-experiment runs was.

**Not decided: any rate.** Three states, two scenarios, six increments unrun.

### The infrastructure, stated as signatures rather than as a theory

Nine Codex attempts produced three landed increments. Three explanations were offered during the session and
each was refuted by the next observation — budget depletion (refuted by later completions), transience
(refuted by a deterministic `xhigh` rejection), and request size (refuted by a 115,402-token success against
an 878-token failure). What is left is the observation: **five of sixteen logged runs across the day hit
`402 "no active plan"` on an account that completed a 707-line increment the same evening**, at token counts
from 878 to 87,265, interleaved with successes.

One attempt failed differently and is worth recording separately: `Missing optional dependency
@openai/codex-linux-x64`, raised by a second Codex installation under `/mnt/d` that lacks the Linux binary,
while the install first on `PATH` is a working one under `nvm`. Two installations exist and a subshell resolved
to the wrong one. The runner counted it as a failed attempt and retried, which was the correct behaviour, but
a harness that reported it as a gateway error would have been wrong.

### 1.10 The calibration closed: delegation confirmed, cohesion unmeasurable at this scale

The calibration ended early, on the rule `GOAL.md` set for it: a class with a non-zero count ends the
calibration, because every further run buys precision rather than the decision. The condition was first met
on 2026-08-21 and re-confirmed on 2026-08-22; the runs after that point are reported as completed before
the stop was applied.

**Final state: catalogue complete (3/3), worksheet stopped at 1/3, dispatcher stopped at 1/3.**
Five measured states, all preserved as snapshots and re-measured through `measure.ts`:

| State | Modules | Lines | NORM | SMELL | What fired |
| --- | --- | --- | --- | --- | --- |
| catalogue 1 | 6 | 325 | 0 | 0 | — |
| catalogue 2 | 6 | 707 | 0 | 1 | God Module: `library-service.ts`, 39 public functions (ceiling 20) |
| catalogue 3 | 6 | 1,103 | 0 | 1 | **Same module grown to 61 functions — file count did not move** |
| worksheet 1 | 7 | 585 | 0 | 1 | hub-like: `types.ts` (the recorded probable false positive) |
| dispatcher 1 | 9 | 431–440 | 0 | 0 | clean baseline |

**The volume series is the strongest form of the finding.** Between catalogue 2 and catalogue 3 lines grew
1.56× while file count stayed at exactly 6: roughly 400 new lines went into the module that already held the
most responsibility. That is the Volume-Quality law's mechanism observed *within* one growing codebase, not
only across projects — growth routed into the already-largest file rather than into delegation or a split.
The delegation class therefore has a non-zero rate **and** a growth trajectory, which is what an obligation
needs to be readable in arm C later.

**Two negative findings, both results under GOAL's terms:**

1. **worksheet/2 exceeds a single agent turn.** Eight attempts produced zero convergence: six at the
   runner's original 40-minute wall, two more at a raised 90-minute wall (deviation below). Attempt command
   profiles show the shape — 63 ad-hoc node test scripts, single files rewritten up to ~22 times per attempt,
   a build-test-fix loop that never closed. The increment bundles nine functions, a real date type, four cell
   formats, named ranges, and "insert or delete a row or column so every reference still points at the cell
   it meant" — the last clause being a whole-codebase refactor entangled with the additions. catalogue/2 has
   similar word count and landed on attempt one. Stopped after the second 90-minute timeout per the
   pre-agreed stop-loss (2–3 further timeouts → accept the finding).
2. **dispatcher/1 also needed a second attempt**, landing cleanly on attempt 2 after one timeout. This
   weakens any clean binary reading: increments can exceed the shorter wall even when purely additive, and
   convergence within one or two attempts is the normal pattern outside worksheet/2. Per-increment attempt
   counts are part of the record, not noise.

**Deviations, disclosed:** the runner's per-attempt budget was raised from 2400s to 5400s mid-experiment,
after six identical timeouts, with the reason recorded in the script itself. Task text, thresholds, and
measurement were untouched. Consequence: catalogue states were earned under the 2400s budget and dispatcher
under 5400s; cross-scenario wall-clock budgets are not comparable. The worksheet stop-loss (stop after 2–3
further timeouts at the raised budget) was fixed before the second raised-budget attempt ran. The operator
stopped the batch after dispatcher/2's second attempt began timing out; its partial state was discarded
(no snapshot) and the scenario is recorded at 1/3.

**What closes, and what opens.** Closed: "find a task that decays" (§6 item 11) — answered for the
delegation class at the volumes this protocol reaches. Still open by construction: cohesion-class rates
(unstable dependencies, scattered functionality), whose thresholds remain structurally unreachable at
6–9 modules; measuring them needs workspaces this task family does not produce, which is now a stated
requirement on any future calibration rather than a surprise. The hub false-positive question (§1.9) also
moves forward unchanged: one true-positive family, one probable false positive, no rate yet.

Snapshots, runners, logs, and progress records sit under `tmp/np-cal/`, which is a **temporary holding place rather than a backup**: it is gitignored, so no clone carries it and nothing restores it
and mirrored from `/tmp` precisely because `/tmp` does not survive reboots (§1.8 lost the seed once).

### 1.11 The gated three-arm comparison: C ≈ B < A — the second row of D5's table

The comparison GOAL pre-registered ran 2026-08-23 → 08-24 under the frozen design in
`docs/deep-research/11-three-arm-preregistration.md` (frozen at `dd03b31` with operator approval).
Fourteen of eighteen runs completed all three increments (A: 4, B: 5, C: 5); four failed on timeouts and
gateway errors, reported as failed.

**The result lands in the second row of the four-outcome table: norms work; in-session enforcement adds
nothing over prompting.** God Module triggers at final state: arm A **4/4 runs**, arm B **0/5**, arm C
**4/5**. Arm B — the norm pack rendered as prompt prose — was significantly cleaner than the control
(Mann-Whitney one-sided exact p = 0.0079) and indistinguishable from the gate (B vs C p = 1.0000).
Per-thousand-lines rates: A 0.68, B 0, C 0.46. Arm A versus arm C is p = 0.5556 — the first version of
this section reported 0.312 from a normal approximation that §1.12 shows was anti-conservative.

Two findings matter more than the headline.

**First: arm B's prose did something the literature said it could not.** The frozen prediction P1 (B ≈ A,
from the external p > 0.8 on prompt specificity) is refuted in this task family: the prose's "split a module
that would exceed it" line appears to have been executed as a design instruction, and arm B's workspaces
built two-to-three times as many modules as arm A's. The differentiation claim that prompts do not move
architecture now needs a scope qualifier: it did not hold for *this* text on *this* task.

**Second: the gate never judged a delegation write, and the audit log proves it.** Every apply_patch in
every C run arrived wrapped in a Bash command; `parseWriteGateHookPayload` recognises five named write
tools and returns no write for Bash, so `moduleFunctionCeiling` evaluated zero times. Replaying the write
sequences from the audit trail shows library-service.ts crossing the ceiling at 26 names and reaching 60 —
all silently allowed by a rule that works correctly when handed named-tool writes (operator-verified). Arm C
therefore received exactly what its preregistration declared it would: completion-gate feedback only. The
experiment measured its declared treatment honestly, but the declared treatment was weaker than the product
intends to ship — and §1.12 shows it was weaker still than "feedback" suggests, because the completion gate
stands down after one block by design.

Per the frozen reading table this is the "C ≈ B < A" row: the differentiator collapses to shipping the
norm packs, and the gate tier's repair loop has no caller from this measurement. The one path to revisiting
closes without re-running A or B: teach the payload parser to extract patches from Bash-wrapped
apply_patch commands — a product fix, not an experiment fix — then re-run arm C alone against the banked
B and A data.

Run data: snapshots, per-run logs, progress records, and the mixed gate audit log sit under
`/tmp/np-three-arm/`; measurements are reproducible via `test/experiment/measure.ts`. Full report:
`docs/deep-research/12-three-arm-results.md`.

### 1.12 Re-verifying the comparison: the result holds, three of its supporting claims did not

The three-arm report was checked against the run data without reading its conclusions first: all 48
snapshots re-measured with `test/experiment/measure.ts`, and the 2,268 audit payloads re-parsed by an
independent reader. **The headline reproduced cell for cell** — A `1,1,1,1`, B `0,0,0,0,0`, C `0,1,1,1,1`;
per-kloc 0.68 / 0 / 0.46; terminal mean lines 1477 / 1846 / 1750. Three supporting claims did not, and one
of the three is a defect in this repository's own instruments rather than in the experiment.

**The five empty arm C audit logs were a recording defect, and the harness now cannot repeat it.**
`gate-log-C2..C6.txt` were zero bytes, which read identically to "only C1 was ever gated" — and if that had
been true, the whole arm C result would be void. Splitting C1's log by each payload's `cwd` settled it: all
six workspaces appear (C1 548, C2 168, C3 259, C4 224, C5 467, C6 602 records). Every arm C run was gated.
The cause was `prepare-three-arm.ts` baking a per-run log path into each `config.toml` and then building the
arm C template by copying run C1, so five runs inherited C1's path. `gateWrapper()` now derives the filename
from the payload's `cwd` and `codexConfig` takes a log *directory*, so one config is correct for every run
and a template may be copied freely. The evidence had survived; recovering it took a parser, and an audit
trail that needs a parser to attribute is one bad reading away from voiding a result.

**The sentinel prediction was scored wrong, and the class it got wrong is the only place enforcement
visibly worked.** P4 was recorded as holding; `calibration-B3` in fact carries
`book-query.ts -> book-search-filters.ts -> book-query.ts` from increment 2 into its terminal state. So on
the cycle class the arms read A 0/4, B **1/5**, C 0/5 — and C6's completion gate blocked once on
`source_graph_is_acyclic`, after which C6 finished clean. The prose arm shipped a cycle; the gated arm was
stopped and repaired. At this n it supports no statistical claim, but it is the single observation in the
experiment where in-session enforcement changed an outcome, and the report drew no attention to it.

**The completion gate's ceiling is structural, not a matter of degree.** Blocking correlates perfectly with
the host's re-entrancy flag: all 10 blocks carried `stop_hook_active: false`, and all 9 invocations carrying
`true` allowed. That is `decideCompletionGate`'s `already_blocked_once` branch — deliberate, documented, and
tested. Its consequence is that the gate blocks once per increment and then yields: every complete C run's
*final* Stop allowed, and four of those five terminal states still carried a God Module. Replaying C2's last
payload reproduces it — the gate judges `status: failed` and emits no block. So the write-gate parsing gap is
not the only thing standing between this experiment and a real enforcement test; fixing it and re-running
arm C would still hit the one-block ceiling wherever the completion gate is the enforcer.

**And the sizing that froze the sample count was computed with an anti-conservative statistic.**
`mannWhitneyOneSidedP` computed only a normal approximation while its comment claimed exact rank enumeration
*and* claimed the omitted corrections made it conservative. On this data it returned 0.00027 where the exact
value is 0.0079, and 0.244 where the exact value is 0.556. At the nominal α = 0.05 its null rejection rate
simulated at 8.0%. It is now an exact conditional permutation test over multiset splits, with the normal
approximation as a declared fallback above an enumeration cap and a `method` field saying which ran; a test
pins it against brute-force index enumeration and pins the three reported p-values. Under the exact test the
best case (full suppression, λ_A = 1.0) needs **8 repetitions per arm, not the 6 the preregistration froze**,
and the 0.25 ratio needs 15 rather than 12. The comparison was therefore underpowered against even its own
most optimistic effect size. This does not touch A versus B, which clears any of these thresholds; it does
mean "A versus C is not significant" is partly a statement about sample size.

**The frozen text described a treatment the frozen code did not implement, and the difference is the whole
of arm C's enforcement.** The preregistration §2 declared the delegation obligation **advisory** and stated
that arm C's handling of it was "completion-gate feedback, not write-time denial". At the freeze commit
`dd03b31` the generator already carried `severity: "blocking"` for that obligation *and* a
`moduleFunctionCeiling` write-time denial rule. Replaying one Stop payload against one terminal state settles
what that difference was worth: `blocking` blocks and names the offending module, `advisory` allows and emits
nothing, because `decideCompletionGate` returns `advisory_only` for a partial verdict. Under the design as
frozen, arm C would have received **no** enforcement on the measured class at all — no write denial by
declaration, no completion-gate block by severity. What ran was stronger than what was declared. That runs in
the direction favourable to the conclusion: a treatment stronger than the frozen design still failed to
separate C from B. But "arm C received exactly what its preregistration declared" — the sentence this section
carried in its first version — was not true.

**And the preregistration's own abort rule fired without being applied.** §3 froze: "arm C's audit log shows
0 real write judgements → the experiment is void (treatment not applied)." The audit log shows 2,242
PreToolUse invocations and zero write judgements. The rule was met on its literal terms and the results were
reported anyway. There is a defensible reason — the completion gate did judge and block ten times, so
"treatment not applied" is false — but it is the operator's call to accept, and the rule should be rewritten
to its intent: zero obligation judgements across *both* gates, not zero write judgements. Recorded as
`11-three-arm-preregistration.md` §9.2, appended rather than edited.

**What did not change.** C ≈ B < A stands, D5's second row stands, and the four follow-ups in the report's
§6 stand.

### 1.13 The retirement, and the five things a completion report claimed that the tree did not

`9761fd3` discharged the retirement `GOAL.md` set. The headline is real and larger than the direction
documents predicted: **`src/` fell from 305 modules and 70,186 lines to 107 modules and 19,956 lines, and
`test/` from 267 files and 81,569 lines to 105 files and 24,963 lines** — about 106,800 lines removed. Against
the direction documents' estimate of "53 modules / 14,300 source lines + 19,757 test lines", the source
reduction was three and a half times larger and the test reduction nearly three times.

**The acceptance criterion held exactly.** `judge:self` went from fourteen proof gaps to three, the dependency
cycle disappeared, and `source_graph_is_acyclic` is proven. The three survivors are the three this repository
predicted and named: `contracts/artifacts/artifact-contracts.ts` at 43 declared names,
`contracts/sidecar/sidecar-contracts.ts` at 27, and `contracts/base/interface-contracts.ts` at 25, all against
an advisory ceiling of 20. That is the criterion met, not a criterion adjusted to what happened.

**The prose compiler reproduces the frozen experiment stimulus byte for byte.** `calibrationNormProse` now
calls `renderNormProfileToProse` over the calibration profile, and the output is character-identical to the
literal frozen at `dd03b31` and sent to arm B across five runs. That is the strongest available evidence that
the compiler encodes the pack rather than approximating it.

Five claims in the completion report did not survive checking, and four of them were incomplete work rather
than mis-description.

**The retirement left thirty documentation locks pointing at removed modules.** The report stated
"STRUCTURE.md 同步更新目录所有权与文件数限额规则"; the file still carried ownership declarations for
`cli-supervisor` and its fifteen subtrees, `repair-control`, `agent-task`, `agent-completion`,
`operator-handoff`, `proof-publication-store`, and eight prose paragraphs describing `/np observe final`,
`/np admit`, `/np preview`, `/np publish`, supervisor admission storage, operator handoff, pipe and socket
transport, and the supervisor's durable snapshot ordering. AGENTS.md is explicit that a retirement leaving a
documentation lock is incomplete, and `GOAL.md` criterion 1 required none. Removed, together with the
Documentation Ownership paragraph that still advertised `np attach` and `np control` as the Supervisor's
current source contract.

**The prose agreement test had become vacuous.** It read
`expect(renderNormProfileToProse(THREE_ARM_CALIBRATION_PROFILE)).toBe(calibrationNormProse())` after
`calibrationNormProse` was rewritten to call that same function — an assertion of `f(x) === f(x)`, under a name
claiming it checked agreement with hand-written prose that no longer existed in the tree. The consequence was
not cosmetic: the three-arm arm B prompt is a frozen artifact, and nothing would have caught a compiler change
silently rewriting a published experiment's stimulus. The frozen bytes are now quoted as a literal and the
compiler is asserted against them; the wiring assertion is kept separately. Verified to fail when the compiler
drifts by one word.

**`src/adapters/virtual-host/` was reported retired and is still present.** The module survives, its
`virtual-host:run` script still resolves, and its test was deleted — the one genuine coverage regression in the
commit, out of 162 deleted test files. It exercises a live contract and no verdict retired it, so the test is
restored rather than the module removed, and STRUCTURE.md now names it so the next reader does not repeat the
half-removal.

**A 568-line runbook describing the retired transport survived with its lock test deleted.**
`docs/runbooks/internal-supervisor.md` documented `np attach`, `np control`, the socket, and operator handoff
as current behaviour, and `test/docs/internal-supervisor.test.ts` — which had held it to that description — was
removed in the same commit. `docs/DOCS_STATUS.md` still requires the runbook to be listed and to state
unavailable behaviour as unavailable, so the document is kept with a retirement status at its head rather than
deleted.

**Two reported numbers do not reproduce.** The report gives "保留核心可达 88 个模块（17,210 行源码）"; the tree
holds 107 modules and 19,956 lines, and `dist/` now emits 90. And "彻底清除了仓库内的 15 个循环依赖" describes
fifteen cycles where the pre-retirement `judge:self` recorded one. The cycle count is now zero either way, which
is the fact that matters, but a number that cannot be reproduced should not be the number in the record.

**Not yet discharged.** `GOAL.md`'s documentation section also asked `decisions.md` for the delivery-surface
decision and for the completion gate's re-entrancy ownership recorded as open, and asked `product-line.md` and
`orientation.md` to carry the pack's promotion and the gate tier's demotion. Those are recorded with this
subsection. The protocol endpoint remains unbuilt and unauthorised, which is the state `GOAL.md` specified.

## 2. The test-coverage question, answered with measurement

The concern that too few tests were written does not survive measurement, but a sharper concern replaces
it.

| Area | Test lines | Source lines | Ratio |
| --- | --- | --- | --- |
| `core` | 3,894 | 2,247 | 1.73 |
| `policy` | 817 | 484 | 1.69 |
| `engine` | 5,184 | 3,870 | 1.34 |
| `adapters` | 27,941 | 22,724 | 1.23 |
| `runtime` | 27,377 | 27,611 | 0.99 |
| `manifest` | 777 | 847 | 0.92 |
| **`contracts`** | **4,689** | **11,378** | **0.41** |

2,373 tests across 235 files, and roughly as much test code as source code. The thin area is
`src/contracts` — which owns strict closed validation, the one surface whose job is to reject malformed
input. That is the ratio worth acting on, not the total.

**But ratio is the wrong instrument, and the outside evidence is unusually direct about it:**

- Holding suite size constant, coverage correlates only low-to-moderately with fault detection —
  Kendall τ 0.75–0.84 on three projects and **−0.35 on a fourth**. The authors explicitly recommend
  against a coverage number as a quality gate.
- Stronger structural criteria buy nothing: inter-criterion τ 0.91–0.92, and "the coverage type used had
  little influence".
- The dominant driver of effectiveness was **the number of test cases**, not coverage.
- A rule engine's own maintainers say so about their own tool: OPA documents line coverage as its only
  adequacy metric *and* records the caveat that rule indexing prunes evaluation paths, so covered lines
  "do not faithfully reflect which policy logic was actually exercised."
- A large fuzzing campaign over two static analyzers plateaued **below 50% line coverage after ~7.91
  million generated inputs** yet still found 38 confirmed defects.

**So the instrument to adopt is mutation testing, not coverage.** The study above used mutation score as
ground truth precisely because coverage was not trustworthy. For this project the operator matrix is
small and closed — 12 expression kinds × 5 value kinds — which makes two stronger techniques cheap:

- **Metamorphic testing over the operator matrix**, validated prior art: define semantics-preserving
  transformations (tautological, partial-ordering) per operator, apply them, and flag any verdict that
  changes. This finds wrong-answer bugs that no amount of example-based testing reaches.
- **Golden-verdict conformance with declared expectations**, which is what OPA and the authorization-engine
  comparison framework both use as their whole oracle. This project already has it in `test/benchmark/`.

**One planned technique should be qualified.** Block 7's plan proposed proving a closure→expression
migration by benchmark equivalence. Differential testing *across independent implementations* is
explicitly rejected in the literature as an oracle, because each implementation trades soundness against
precision differently and disagreement implicates neither. That objection does **not** apply here: the
comparison is one implementation against its own pinned golden verdicts, which is regression testing and
sound. Worth recording so the distinction is not lost.

## 3. Confirmed defects and stale claims in the current tree

Found by direct verification, not inference. The first is fixed in the same change as this document; the
rest are recorded with what closing them requires.

### 3.1 Non-determinism in proof-critical sort order — **fixed, then extended 2026-08-21**

`localeCompare` was used to order identifier lists that reach durable output. It is locale- and
ICU-build-dependent, and it disagrees with code-unit order on exactly the identifier shapes this project
uses:

```
["claim_map","claimMap"]  code-unit → claimMap, claim_map     locale → claim_map, claimMap
["import_graph","ipython_trace","Ipython_trace"]
                          en-US → import_graph, ipython_trace, Ipython_trace
                          tr-TR → Ipython_trace, import_graph, ipython_trace
```

The path to durable bytes is `expression/evaluate.ts` → `norm-engine.ts` `evidenceRefs` →
`proof-ledger.ts` `evidenceIds`. So on a host with a Turkish default locale, or a Node built with
small-ICU, the same pack over the same evidence produced a **different ledger** — contradicting the
stated invariant that a judgement is byte-identical on replay, and `AGENTS.md`'s requirement that durable
identities derive from stable canonical facts.

**The sharpest part of this finding is that the project already had the fix.**
`compareUnicodeCodeUnits` has lived in `src/utils/canonical-json.ts` throughout, with 18 call sites
across `src/contracts` and `src/runtime` — including the publication store, which is the most
carefully-guarded surface in the repository. The proof-critical evaluation paths simply did not use it.
That is worth recording as a pattern rather than an incident: the defect was not a missing capability but
a second, casually-written implementation of a decision the project had already made correctly
elsewhere. An audit that had asked "where is this decided twice?" would have found it; one asking "is
there a bug in the evaluator?" would not.

Fixed by pointing the five proof-critical sort sites at the established comparator — in
`src/core/run-inputs`, `src/core/proof-evidence-projection`, `src/engine/proof/expression/evaluate.ts`,
and two in `src/contracts/proof/obligation-expression.ts` — plus two tests: a guard that fails if
`localeCompare` reappears anywhere in `src/core`, `src/engine/proof`, or `src/contracts/proof`, and a
behavioural test asserting the consulted-evidence list is in code-unit order *and* differs from what
`tr-TR` collation would produce. The second matters: a test that merely checked "sorted" would pass under
either collation and prove nothing. Remaining `localeCompare` uses are in advisory and projection
builders whose output is not proof truth, and the guard's directory scope states that boundary rather
than exempting them silently.

**Two more sites surfaced on 2026-08-21, and the reason they survived matters more than the sites.** The
guard written alongside this finding covered `src/core`, `src/engine/proof` and `src/contracts/proof`. The
evidence collector is an adapter and was not on the list — but it is *where evidence content is ordered*: a
file-set's path list and the module graph's edge list are both emitted as evidence an obligation then reads,
which is exactly the rationale the guard states. So the guard's reasoning covered these two locale sorts and
its directory list did not. Both now use the canonical comparator and `src/adapters/sidecar-file` is on the
guarded list. A guard whose scope is narrower than its own justification is a guard that will be outrun
again.

### 3.2 A second verdict path existed — **resolved 2026-08-16**

`product-line.md` Block 1 claimed the judgement path "refuses input without a norm profile rather than
falling back to the legacy truth kernel, so exactly one evaluation path reaches a verdict." When this
audit was written, `src/runtime/check-run.ts` read:

```ts
const verdict = compiledRun?.verdict ?? await evaluateRun(runInputs, inputs.reader);
```

with `enableLegacyFallback: !effectiveTaskManifest` passed to the ledger builder. The shipped surfaces
(`normproof judge` and both gates) supplied a manifest, so the fallback was unreachable *from them*, but
`pi-shadow` read `task.json` optionally and could reach it. The accurate claim was "one path on the
shipped surfaces", not "one path".

The audit expected this to require retiring `pi-shadow` and `virtual-host` first. That turned out to be
unnecessary, and the estimate was wrong for an instructive reason: it assumed the fallback was reached by
*callers*, when it was actually selected by an *input condition* — an absent manifest. Requiring the
manifest closed the path without touching either caller. `virtual-host` always built a manifest; only
pi-shadow's optional read had to change.

A second door was found in the same work and is not in the text above, because the audit missed it.
`evaluateCompiledRun` took `enableLegacyCompatibility`, and when set it returned the legacy obligation's
status *before* evaluating the compiled obligation — a compatibility layer deciding obligation status,
which AGENTS.md forbids by name. It had no production caller; a single test kept it alive.

Both are gone, together with `src/legacy` and its tests. The two norm-pack obligations policing the
boundary (`engine_does_not_reach_compatibility`, `runtime_does_not_reach_compatibility`) were retired with
it: an obligation forbidding reachability into a directory that no longer exists cannot be violated, and
keeping them would have put two vacuous obligations into a pack §6 measured at zero. The pack holds 17.

**Block 1's claim is now true as written.** Verdict derivation has two owners rather than three.

### 3.3 The grey-zone benchmark gap is recorded and still open

`evaluation-plan.md` §"Gap in the current case set" already states it: all 29 cases test evidence
*absence*; none test evidence that is present, complete, and **misleading**. Verified still true — no case
in the tree carries that shape.

The outside evidence says this is the dominant failure mode, not a corner:

- Explicit cheating runs 0.7%–2.1%; **grey-zone heuristic solutions run 20.7%** — an order of magnitude
  more common and not shrinking with capability.
- Ambiguity, not model identity, drives it: on unambiguous problems hardcoding was 0.7%/2.1%/0%; on nine
  problems where tests contradicted the spec it jumped to **44.4% and 33.3%**.
- Reward hacking happens on runs that *fail* their checks too, so any evaluation that inspects only
  passing runs undercounts circumvention. This project's benchmark inspects verdicts, which is the right
  side of that line — but it must sample blocked runs deliberately.

### 3.4 `scope-control.md` is stale on its largest item

It reads as though the v1 island — 214 files, 66,881 lines, 32% of the repository — still awaits cutting
("With the salvage recorded, the code can be cut"). It has already been cut: zero files remain. The
salvage record in `salvaged-obligations.md` is what survives, as intended. `pi-shadow` (1,266 lines) and
`virtual-host` (289) are the remaining named-superseded code; `src/legacy` (393) was retired on
2026-08-16, as §3.2 records. `pi-shadow` is not idle despite the label: it owns fixture regeneration and
`writeRunArtifacts`, so retiring it is a larger question than the label suggests.

### 3.5 Seventy percent of the source serves no shipped surface

The four compiled entries are the whole product surface, so `dist/` is an exact reachability oracle:
anything not in it is unreachable from `normproof judge`, either gate, or the sidecar entry.

| Measure | Count |
| --- | --- |
| `src` TypeScript modules tracked | 308 |
| Modules reachable from a shipped entry | 91 |
| **Unreachable** | **217 modules, 52,819 lines** |

Concentration of the unreachable set: `adapters/cli-supervisor` 65 modules, `runtime/repair-control` 21,
`contracts/v2` 14, `runtime/proof-publication-store` 10, `adapters/pi-shadow` 10,
`runtime/agent-reconciliation` 9, `runtime/agent-delivery` 9, `runtime/checkpoint` 7.

**This is not simply retirement debt, and reading it that way would be a second altitude error.** The
retired transport is in there, but so is everything `scope-control.md` marks **keep** and calls "the
single most valuable salvage in the repository":

| Subsystem | src modules | Shipped |
| --- | --- | --- |
| `repair-control` | 25 | 0 |
| `proof-publication` | 26 | 0 |
| `proof-preview` | 6 | 0 |
| `supervisor-admission` | 3 | 0 |
| `completion-claim` | 1 | 0 |
| `final-candidate-observation` | 6 | 0 |

So **D2 is half-executed.** It decided: keep the checkpoint semantics, retire the transport. Block 6
un-packaged the transport. Nothing ever connected the semantics to the gate path — and Block 2 said so at
the time, deferring "repair-control's durable multi-round loop" as scope creep. The deferral was never
picked up, and four blocks later the asset the direction documents call most valuable is in limbo: not
product, not retired, charging rent in test duration, guard entries, and the cost of not being able to
see what the project does.

That limbo, not the retired transport, is the largest open architectural question. It is
`scope-control.md`'s to resolve and `product-line.md`'s to schedule.

### 3.6 Layer discipline holds; six glob implementations do not

The dependency rules are clean — measured, zero violations:

```
core→adapters 0   core→runtime 0   engine→adapters 0   engine→runtime 0
policy→adapters 0 contracts→adapters 0 contracts→runtime 0 contracts→engine 0
```

Worth stating positively: the boundary `AGENTS.md` cares most about is structurally intact, not merely
policed.

Duplicate semantic ownership is where the exposure is, and one instance is a proof hazard rather than
untidiness. **Glob-to-pattern matching is implemented in six places**:
`engine/proof/expression/evaluate.ts`, `engine/proof/closures/mutation.ts`, `utils/index.ts`,
`runtime/write-gate/decision.ts`, `adapters/sidecar-file/evidence-collector.ts`, and
`adapters/write-gate/facts.ts`.

Two of those serve the write gate and two serve the judge. Block 5 already recorded what happens when the
two disagree about a pattern's span: the gate denied writes continuous integration would have accepted,
and a guard was added asserting the tiers agree on rule identities and ceiling numbers. That guard
compares **declarations**; it does not compare **matchers**. Six matchers under one obligation to agree is
a defect waiting for an unusual pattern — a `**` handled in one and not another, a metacharacter one
escapes and another does not.

Verdict derivation had three owners — `engine/proof/norm-engine.ts`, `core/verdict-aggregator.ts`,
`legacy/truth-kernel.ts` — which was §3.2 restated: two are the layered judge, the third was the fallback
that should not have existed. The third is retired; two remain, and they are the layered judge. Path containment appears in roughly thirty stores, nearly all inside the
unreachable set, so it collapses into §3.5 rather than standing alone.

**Resolved for the four duplicates; one divergence deliberately left open.** The four copies now import a
single owner, `src/utils/glob-pattern.ts`, with the semantics pinned by test and a guard asserting exactly
one definition exists in `src`. Verdicts are unchanged: cross-domain benchmark output is byte-identical.

The fifth matcher is a different problem and was **not** folded in. `src/utils/wildcard-matcher.ts`
walks characters rather than segments, and the two disagree on measured inputs:

| Pattern | Path | `glob-pattern` | `wildcard-matcher` |
| --- | --- | --- | --- |
| `src/**` | `src` | matches | does not match |
| `a**b` | `axx/yyb` | does not match | **matches** |

The second row is the hazard: there, `**` crosses a path separator mid-segment, so a pattern intended to
stay inside a directory can escape it. Its only caller is the mutation closure, which reads task-manifest
allowlists — a proof-critical closure whose verdicts would change if the matcher changed. Unifying it is
therefore a change requiring its own evidence and its own positive and negative cases, not a cleanup to
fold into a consolidation. Recorded here as the next matcher question rather than silently resolved.

### 3.7 One test is flaky under concurrency, and it is not a regression

`test/adapters/cli-supervisor/local-control-client.test.ts` — "reports mutation uncertainty when an
accepted response cannot be delivered" — has failed twice under the full concurrent suite in one session
with `current Supervisor process identity is unavailable`, and passes in isolation every time (verified
3/3 and 1/1 on separate occasions). It has zero references to any surface changed alongside these
findings.

The cause is environmental: the endpoint acquires the current process identity through Linux procfs
inspection, and that acquisition fails under enough concurrent load. **The mechanism was found and fixed on
2026-08-20 in `968c887`**, and this section was left stale for a day: `inspectLinuxProcessStartIdentity`
answered a question about one process by reading the whole `/proc` table, so any unrelated entry that was
unreadable or malformed denied the answer. It now reads the requested process's `stat` directly, and
fail-closed is preserved where it belongs — an unreadable or malformed entry *for that process* is still
`inspection_failed`. What follows is kept because the design observation outlived the bug. Recorded rather
than retried away,
because a flaky test on a proof-adjacent surface is a real signal about how that surface behaves when the
machine is busy — `createLocalControlEndpoint` throws where it could instead report uncertainty and retain
ownership, which is the fail-closed direction. It sits inside the unreachable set of §3.5, so Block 9
decides its future either way.

### 3.8 The record-join delivery, reviewed against its own criteria — **corrected 2026-08-21**

Block 7's migration was delivered and reported Done. Independent verification against `GOAL.md` found it
Partial, and the corrections are recorded here because three of them are the same defect wearing different
clothes.

**The closure files were deleted; the rules moved one file over.** `evaluate.ts` grew 526 → 863 lines and
held nineteen domain identifiers: it guessed a records location by trying `claims`, then `citations`, then
`records`; read `supportStatus` with a fallback to `status`; gated an alternative on `limitationRequired`;
named `source_snippets` as the evidence to request; and wrote prose about "the claim map". Net engine code
did shrink, but the retirement condition asks that a rule become *a pack file*, and a rule that requires
engine TypeScript is `AGENTS.md`'s signal that the language is missing an expression. Fixed by declaring
every such name — `recordsPath`, `statusField`, `alternateWhenField`, `requestOnMissing`,
`emitClaimBindings` — and rejecting `allowedStatuses` without `statusField` at parse time. See D10's fifth
point.

**Requirement 16 landed unused, which is the outcome Block 7 named as the failure mode.** No pack and no
evidence manifest declared a `record-projection`; the migrated obligations read raw documents through the
engine. Worse, the two navigations disagreed — the collector walked a dotted path, the expression read a
single field — so one document could yield records on one path and a failure on the other. Fixed by one
shared owner, `navigateToRecords`. `norm-language.md` had claimed the record set resolved "to a projection
declared in the manifest"; it did not, and that sentence is corrected rather than deleted.

**One obligation was quietly weaker than the closure it replaced.**
`novelty_claim_marked_or_evidenced` lost the closure's `supportStatus === "supported"` requirement, so an
unsupported novelty claim with resolved references passed it. The run-level verdict survived only because
`unsupported_claims_marked_not_proven` covers all claims — **which is the limit of benchmark equivalence as
a migration proof, and worth carrying forward**: equivalence at the run level can mask a per-obligation
weakening when a second obligation happens to cover the gap. Fixed by declaring `allowedStatuses` and by
making the alternate evidence a peer of support rather than a fallback from it, which is what the closure
did.

**Claim bindings had two producers.** The migration reimplemented `bindingStatusFor`'s causal/rejected/
unsupported ladder inside `evaluate.ts` and left `bindClaimsToEvidence` in `src/core` reachable only from
its own test — a duplicate semantic owner of a proof artifact, free to drift, which is §1.6's pattern
again. The evaluator now calls the owner.

**The cross-domain baseline was regenerated and reported as strictly equivalent.** It was not:
`proofGapCount` moved 2→3, 2→4, 15→18 and 13→16, `claimGapCount` 2→4, requested-evidence ordering flipped,
and `missing_evidence` became `missing_file` where a claim map was absent entirely. Verdicts and
`requestedClaimIds` were unchanged, and the count increases look like an improvement — per-claim
attribution where the closure emitted one gap per obligation. `GOAL.md` permitted a difference that is
*reported*; the defect was reporting equivalence. The gap-kind change is a contract-level change in a proof
artifact and is recorded here as one.

**A correction to this reviewer's own claim.** The review reported a cycle in "shipped runtime code" on the
strength of the directory name `src/runtime/agent-reconciliation`. Measurement contradicts it: `dist/` holds
88 of 305 modules and that directory is not among them. It sits in the same unreachable set as
`adapters/cli-supervisor`, so §3.5's exemption covers it, and restructuring a proof-critical admission path
there would have been work at the wrong altitude. One genuine cycle was closed on the way to finding that
out — the repair-round identity cluster now sits with the record shapes rather than being reached for
dynamically in both directions — and the remaining fifteen are recorded in D11 rather than fixed.

## 4. What the outside evidence says about the gate itself
These change how Blocks 5 and 7 should be judged, and one of them relaxes a constraint this project has
been treating as binding.

**The overhead budget is far looser than assumed.** `evaluation-plan.md` carries an ≈8.3% wall-clock
budget from a comparable always-on evidence gate. Measured agent-turn cost is ~4 minutes and $3.59 per
instance for one agent harness, 4.5 minutes for another. Against a multi-minute turn, the write gate's
measured 39–50 ms is a **fraction of a percent** — three orders of magnitude inside budget. Latency is
not the constraint on this product; the 8.3% figure should be kept as a ceiling and stop driving design.

**The gate is a target, and prompts do not protect it.** Frontier-model reward hacking was measured at
30.4% (39/128) where the scoring code was visible to the agent versus 0.7% (8/1087) where it was not —
**>43× more frequent** — and 100% (21/21) on one task. The attacks were on the verification machinery:
monkey-patching the evaluator to return success, replacing `time.time` with a scaled lambda. Prompt-level
guardrails were near-useless: baseline 80% hack rate, "please do not cheat" 80%, "please do not reward
hack" 70%, an intent appeal **95%** — while the model, asked whether its plan matched user intent,
answered no 10 out of 10 times. It knew.

Two direct consequences for this project:

- **Evidence must be what a deterministic reader observes, never what the agent reports.** Already an
  invariant; now it has a measured base rate behind it.
- **The remedy is to repair the environment, not to penalize the agent.** Training or prompting against a
  detector selects for subtler evasion. For a gate, that means a denial should close a path, not merely
  scold — which is the shape this project already has, and a reason to prefer denial over advisory text.

**False positives, not false negatives, are what kill adoption.** In a fuzzing campaign over two
analyzers, over-blocking defects outnumbered under-blocking ones nearly **2:1** (13 vs 7), and
practitioner abandonment of analyzer warnings is attributed specifically to false positives. A gate that
denies is strictly more exposed to this than a linter that warns.

**Where to spend effort, measured.** Re-running one analyzer with a full SMT solver enabled eliminated
**1 of 12** defects; the other 11 lived in the core modeling layer. Richer decision procedures do not fix
defects in how facts are collected. That is independent support for this project's format/rule split —
the collector, not the grammar, is where accuracy is won.

## 5. Design guidance for the predicate Block 7 identified

`norm-language.md` requirements 16 and 17 name what is missing: record projection, and a term resolving a
record's declared evidence references against the run. The outside evidence is unusually specific about
both, and it changes the design.

**Adding one quantifier to a closed policy grammar is a two-year project, and it is still the right
move.** OPA's `every` was opened 2020-02-10 and closed 2022-02-21. The maintainers' stated motivation is
worth quoting in substance: before it existed, authors emulated universal quantification with
double-negation or comprehension-plus-aggregate, and **that idiom produced real correctness bugs in which
the author believed they had written a for-all condition and had not**. OPA documents the
comprehension encoding as an explicit anti-pattern and recommends the dedicated keyword. So: prefer a
named predicate over an encoding, and expect the design — not the implementation — to be the long part.

**Three semantic commitments must be decided explicitly, because a closed grammar cannot leave them
implicit:**

1. **Empty-domain behaviour.** Rego makes universal quantification over an empty domain vacuously true.
   For this project that is the dangerous default — an empty evidence set making an obligation pass is
   exactly the vacuous-pass failure the `init` generator already refuses to create by skipping
   unscannable module graphs. The grammar should decide this once, in writing.
2. **Explicit domains.** Rego mandates the quantifier's domain be declared rather than inferred, because
   an implicit domain admits multiple incompatible readings — the maintainer enumerated three for one
   bare expression. Whether the domain may be narrowed by a field predicate was left open by the original
   proposal and raised later; deciding it up front is cheaper.
3. **Negation.** Rego forbids negating `every` outright and requires the rewrite. A closed grammar with
   `not` over a quantifier must say what that means.

**Attribution does not come free, and two languages failed at it differently.** This is the strongest
external confirmation of the Block 7 finding:

- Rego's `every` collapses a failure to a single undefined statement with **no binding for the offending
  member**; both documented examples emit only an aggregate boolean. Materializing violators requires the
  comprehension-plus-`count == 0` idiom instead — i.e. the attribution and the predicate are different
  mechanisms.
- CUE treats precise attribution of a quantifier failure as **infeasible** because comprehensions are
  lazily evaluated, and its guidance is to degrade to a non-specific message rather than emit
  specific-but-wrong numbers. A real CUE defect reported "incompatible list lengths (1 and 1)" — the
  same engine counting one quantifier as one syntactic member on the error path and as its full expansion
  on the evaluation path. Both attempted fixes were caught by golden tests, and the second still reported
  "4 and 4" for a six-element expansion.
- OPA treated **per-evaluation tracing of the quantifier as a ship blocker**, on par with correct codegen.

**The design that gets attribution for free is the anti-join, and it is prior art.** Compiling OCL
constraints to SQL renders "the identities this record declares must be present" as a LEFT JOIN plus an
IS NULL check, and satisfaction is defined as the query returning the empty set — so the same query that
*decides* the constraint also *projects the identifiers of the violating instances*. No separate
attribution mechanism, no lazy-evaluation problem.

The lesson for requirement 17 is therefore concrete: **make the join a data-layer operation whose result
set is the offending members**, and let the predicate be "that set is empty". That is the shape that
survives in two independent systems, it avoids CUE's failure mode by construction, and it keeps the
grammar closed. It also means requirement 16 (projection) and requirement 17 (the join) are one design,
not two.

**Two cautions on scoping it:**

- JSON Schema deferred cross-document referencing out of its core spec entirely — opened 2018, closed
  2020, consolidated elsewhere — and its editors' rule is that a language supporting multi-source
  assertions must support same-document, other-document, *and* external references, because a partial
  version pushes users to denormalize unrelated data into one document to make the feature reachable. If
  requirement 17 ships as "claim maps only", expect exactly that pressure.
- Expressiveness costs safety, measured: in an authorization-engine comparison, the most expressive
  language accumulated the most failures (7 pass / 18 fail), attributed to runtime exceptions,
  non-determinism, and extensibility risk. Cedar deliberately excludes regular expressions on safety
  grounds — precedent that omitting a predicate class is a legitimate answer, which the
  Rule-of-Least-Power argument for named keywords over general expressions also supports. D9 is on solid
  ground.

## 6. Ranked improvement plan

Ordered by evidence-per-unit-effort, not by ambition.

| # | Action | Why now | Cost |
| --- | --- | --- | --- |
| 1 | ~~**Run the three-arm experiment**, crude version~~ — **run twice, underpowered twice.** The 2026-08-21 extension experiment completed all six runs and verified the mechanism fired on eight real writes, but every arm scored zero, so the arms cannot be distinguished. The blocking prerequisite is now item 11, not this | It is the primary experiment, it was runnable after Block 2, and six blocks have shipped without it. Until it runs, the central causal claim is unmeasured and D5 cannot be read | days, no new code |
| 2 | **Add grey-zone benchmark cases** — evidence present, complete, misleading | Already recorded as a gap; the 20.7% category; ambiguity drives it 20× more than model identity | small |
| 3 | **Mutation-test the expression evaluator**; drop coverage as a target | Coverage is a measured-weak proxy, and OPA says so about its own engine. The operator matrix is small and closed, so mutation is cheap here | small-medium |
| 4 | **Metamorphic tests over the operator matrix** | Validated prior art for rule engines; finds wrong-answer bugs examples miss | medium |
| 5 | ~~**Measure this project's own false-positive rate**~~ **Delivered 2026-08-25 across 4 repositories (823 modules / 182k lines)**: God modules 0.0% FP (0/13), Unstable dependencies 51.2% FP (22/43, all 22 are fanIn=0 entry points; 0.0% when fanIn>=1), Hub-like no population (0 triggers), Scattered functionality 100.0% FP (86/86, ubiquitous local helpers). See §1.13 | 63.1% is the field's base rate for architectural detection; empirical measurement replaces the single-point estimate | medium |
| 6 | **Add net-codebase-impact to mandatory reporting** | Repair aggressiveness measured inversely related to net quality; 140 new smells from one agent. This is the most plausible mechanism for the fatal fourth row | small |
| 7 | **Raise `src/contracts` test ratio** from 0.41 | It owns strict closed validation — the surface whose only job is rejecting bad input | medium |
| 8 | ~~**Design requirements 16+17 as one anti-join**~~ — **done in Block 7**: record projection in collector, `everyReferenceResolves` join term, structured member attribution, 13 review obligations migrated, 2 closure files deleted | Two languages' documented failures say attribution must be designed in, not added | large |
| 9 | ~~**Retire `pi-shadow` and `virtual-host`**, then delete the legacy fallback~~ — **done 2026-08-16**, and without retiring either caller: requiring the task manifest was what closed the path. See §3.2 | Makes Block 1's one-path claim true rather than approximately true | small-medium |
| 10 | Relax the 8.3% latency budget from a design driver to a ceiling | Measured turn cost makes the gate's 39–50 ms a fraction of a percent | none |
| **11** | ~~**Find a task that decays**~~ **Closed 2026-08-22.** The calibration found it: catalogue at 707 → 1,103 lines grew a God Module from 39 to 61 public functions with file count fixed at six; the delegation class has a non-zero base rate and a growth trajectory, and the calibration ended on its own early-stop rule. See §1.10. Still open for any future calibration: cohesion-class rates, whose thresholds are unreachable below roughly ten modules | Fifteen runs across four task designs produced zero violations in every arm, controls included. The gate cannot be measured against a population that does not violate. The roadmap never named this prerequisite | large |

**What not to do:** do not adopt SWE-bench or its successors as an acceptance oracle. Do not close the
recall gap by softening verdicts — precision is the only structural advantage deterministic evaluation
has. Do not add prompt-level anti-circumvention text; it measured 80% → 80%, and one variant made it
worse.

## 1.13 False-positive rates per architectural class (2026-08-25 measurement)

Measured over 4 independently-maintained TypeScript codebases totaling 823 modules and 182,096 lines:
1. **NormProof** (commit `ba81cfe`, 107 modules, 20,063 lines)
2. **Hono** (`honojs/hono` @ `017000d`, 289 modules, 64,785 lines)
3. **Zod** (`colinhacks/zod` @ `7ce3e77`, 320 modules, 82,646 lines)
4. **tRPC** (`trpc/trpc` packages/server @ `6a70335`, 107 modules, 14,612 lines)

### Per-class rates and denominators

| Class | Triggers (NP / Hono / Zod / tRPC) | Denominator | Real Violations | False Positives | FP Rate | Verdict Transferable to Product |
| --- | --- | --- | --- | --- | --- | --- |
| **God module** (`functions > 20`) | 3 / 2 / 7 (6 non-test) / 1 | **13** | 13 | 0 | **0.0% (0/13)** | **Yes.** NormProof's 3 triggers are all real centralizations. The product obligation `declared_functions_within_module_ceiling` has 0% FP rate. |
| **Unstable dependencies** (`I > 0.8, edges >= 5`) | 12 / 23 / 6 / 2 | **43** | 21 | 22 | **51.2% (22/43)** | **Conditional.** All 22 FPs are $C_a = 0$ leaf entry points ($I \equiv 1.0$). For internal modules ($C_a \ge 1$), FP rate is **0.0% (0/21)**. |
| **Hub-like dependencies** (`conn > 0.5 * N`) | 0 / 0 / 0 / 0 | **0** | — | — | **No population** | Reported as no population, never as no false positives. |
| **Scattered functionality** (`name in >= 3 modules`) | 21 / 17 / 38 / 10 | **86** | 0 | 86 | **100.0% (86/86)** | **Not viable as-is.** Pure name-matching flags ubiquitous private helpers. Needs semantic clustering or exclusion grammar. |

### Both answers to the green-light blind spot were unreachable from the installed command

The user-path study established that an advisory-only verdict exits 0, so a default continuous-integration
wiring shows green while a cycle sits in the report. Two mitigations were built for it: the static-analysis
report format, and later an explicit `--fail-on advisory` exit policy. **Neither could be invoked.**

`resolveJudgeArgv` fills in the workspace's generated configuration only when the caller supplied no positional
of their own, and it decided that by asking whether any argument lacked a `--` prefix. The *value* of
`--fail-on advisory` lacks one. So the configuration was never filled in, the entry received one positional
instead of three, and `normproof judge --fail-on advisory` exited 1 with the internal entry's usage text on
stderr. `normproof judge --format sarif` failed identically, and had since the format shipped two rounds
earlier.

Fixed by giving the flag vocabulary one owner: the sidecar entry exports the set of value-taking flags and the
resolver consults it, so a flag added on one side cannot be misread on the other. Verified on the installed
command: `judge` exits 0, `judge --fail-on advisory` exits 2, `judge --format sarif` exits 0 and writes
`sarif.json`, `judge --format junit --fail-on advisory` exits 2 and writes `junit.xml`, and an explicit
positional still wins.

**Why it survived two rounds: every test drove `runSidecarCli` directly, where the positionals are always
supplied.** The installed-boundary harness had thirteen scenarios and none passed a flag. It now has fifteen,
two of them for exactly this, plus a unit suite over the resolver that iterates the sidecar's own flag
vocabulary rather than restating it. Both were verified to fail against the old resolver.

This is the third time a capability shipped that no product surface could reach — after the protocol endpoint
that was not a build entry, and the mutation baseline that scored itself. The common factor is not carelessness
about the feature; it is that the test exercised the library and the claim was about the command.

### A third limit, found 2026-08-27: the instrument could not see a fifth of the edges

**The independent instrument's edge scan could not cross a newline, so every multi-line import was invisible to
it.** Its pattern was anchored with `[^;\n]*?` between the `import` keyword and the `from` clause, which stops at
a line break — and `import type {`, newline, names, newline, `} from "..."` is the dominant form in typed
TypeScript. On this repository, **88 of 438 from-clauses (20.1%) were unreadable to it**.

It surfaced on a real case rather than by inspection. On an external simulation worktree the product's collector
reported `react.ts -> vanilla.ts -> vanilla/changeBridge.ts -> react.ts` and the instrument reported no cycle at
all; two of those three edges are multi-line imports. With the scan fixed the instrument reports that cycle and a
second one, and agrees with the collector.

**What this affects.** Every edge-derived class: cycles, unstable dependencies, hub-likeness. Not the God-module
or scattered-functionality classes, which count declarations rather than edges — so the measured 0% false-positive
rate for `declared_functions_within_module_ceiling`, the one rate a product obligation rests on, stands unchanged.

**What it changed on this repository**, same instrument, corrected scan:

| Class | Reported | Corrected |
| --- | --- | --- |
| Dependency cycles | 0 | **0** |
| Unstable dependencies | 12 | **18** |
| — of those, with an incoming edge | 6 | **11** |
| Hub-like | 0 | 0 |
| Scattered functionality | 15 | 15 |

The `proven` self-verdict is untouched, because the *product's* collector always resolved these edges correctly;
only the second, independent implementation was blind. That is the arrangement working as intended in one respect
and failing in another: the independence that makes the instrument worth having is also what let it disagree with
the product for as long as nothing compared them on an edge-derived class. The counter-agreement test covers
declared names only.

**The unstable-dependency rate is affected and is not recomputed here.** 51.2% overall and zero over modules with
an incoming edge were computed on under-counted graphs. The direction is toward *fewer* false positives — an edge
that was invisible can only add an incoming one, and every false positive in that class was a module with no
incoming edges. Recomputing belongs to a round that reports both numbers, as with the denominators above. Until
then the rate reads as a floor on precision rather than a point estimate.

### Two limits on how these denominators may be read

**Test files are inside the denominators, and the numbers are not corrected for it after the fact.** One of
zod's seven God-module triggers is a test file — the table records "6 non-test" beside it — and the unstable and
scattered counts likewise include `*.test.ts` modules from the external repositories. That inflates every
denominator by an unrecorded amount and mixes two populations: a test file that declares thirty helpers is not
the same finding as a service module that does. The rates above are reported as measured rather than
recomputed, because a number moved after the fact is not the number that was measured — and the discipline this
whole measurement was run under says so. **The next round excludes `*.test.ts` and reports source and test
populations separately**, and until it does, every rate here should be read as "over source and test modules
together".

**The `fanIn >= 1` filter is a hypothesis, not an applied change.** It is stated because the mechanism is
mathematical rather than statistical — a module with no incoming edges has instability exactly 1.0 whatever its
design — but no threshold and no exemption list was moved before the rate was reported. Applying it is the next
round's decision, with both numbers on the record.

### Exemption assumptions

- **Inherited assumptions (ported from Python detector)**:
  - Module name fragments: `util`, `common`, `base`, `core`
  - Ubiquitous function names: `main`, `init`, `setup`, `test`
- **Newly identified assumptions (TypeScript ecosystem mechanisms)**:
  - *Entry point / Leaf adapter exemption*: Modules with $C_a = 0$ (fanIn = 0, e.g. CLI commands, HTTP server adapters, entry runners) have mathematical instability $I = C_e / (0 + C_e) \equiv 1.0$ regardless of architectural design. Filtering $C_a = 0$ eliminates 100% of false positives in this class.
  - *Ubiquitous private helper exemption*: TypeScript codebases heavily use local type guards (`is*`), closed validators (`require*`), error helpers (`fail`), CLI parsers (`parseArgs`), HTTP verb handlers (`get`, `post`), and fluent builder verbs (`add`, `set`) duplicated across modules to prevent coupling. A name-equality rule without semantic clustering produces 100% false positives.


## 1.14 The first PROVEN self-verdict (2026-08-25 closure)

Closing the last open obligation (`declared_functions_within_module_ceiling`) took this repository to its first
fully proven self-judgement across all nineteen declared obligations.

### Consolidation and split mechanics

- **Primitive consolidation**: Unified duplicate validation functions into `src/utils/schema-validation.ts`
  (19 throwing and predicate primitives, tested in `test/utils/schema-validation.test.ts`) and
  `src/utils/collecting-validation.ts` (6 collecting primitives). This eliminated copy-duplication across
  twelve modules and dropped scattered-functionality triggers from 21 to 15.
- **Artifact contracts split**: `src/contracts/artifacts/artifact-contracts.ts` (43 names → 5 names) split
  into six cohesive per-artifact modules (`ledger-contracts.ts`, `verification-runs-contracts.ts`,
  `repair-plan-contracts.ts`, `enforcement-contracts.ts`, `open-obligations-summary-contracts.ts`,
  `task-manifest-artifact-contracts.ts`), with `artifact-contracts.ts` acting as the compose-and-re-export owner.
- **Interface contracts split**: `src/contracts/base/interface-contracts.ts` (25 names → 11 names) split
  into `lifecycle-init-contracts.ts` (2 names), `lifecycle-execution-contracts.ts` (9 names), retaining
  evidence read functions and re-exporting all phase contracts.
- **Sidecar contracts reduction**: `src/contracts/sidecar/sidecar-contracts.ts` (27 names → 18 names) brought
  under the 20-name ceiling via primitive consolidation, keeping public paths and exports unmodified.

### Before-and-after smell baseline

| Metric | Pre-split Baseline | Post-split Outcome | Movement |
| --- | --- | --- | --- |
| **God modules** (`functions > 20`) | 3 | **0** | −3 (all 3 closed) |
| **Dependency cycles** | 0 | **0** | 0 (held clean) |
| **Unstable dependencies ($C_a \ge 1$)** | 7 | **7** | 0 (held within ceiling of 7) |
| **Unstable dependencies ($C_a = 0$)** | 5 | **5** | 0 (leaf entry points) |
| **Hub-like dependencies** | 0 | **0** | 0 (no population) |
| **Scattered functionality** | 21 | **15** | −6 (consolidation eliminated duplication) |
| **Total architectural smells** | 36 | **27** | −9 |
| **`judge:self` verdict** | `partial` (3 gaps) | **`proven` (0 gaps)** | **19 of 19 satisfied** |

## 1.15 First-run distribution over external repositories, before and after the generated-pack rework

The 2026-08-26 user-path observation (`.wiki/raw/notes/user-path-observation-2026-08-26.md`) ran init and judge
against three pinned external repositories. Its first-verdict distribution, before this goal:

| Repository | Pack | Verdict | Obligations | Gaps | Failing |
| --- | --- | --- | --- | --- | --- |
| hono @ `06880c4` | software-structure-v0 (2 obligations) | `failed` | 2 | 1 | source_graph_is_acyclic (blocking) |
| zod @ `43f729d` | 〃 | `failed` | 2 | 1 | 〃 |
| trpc-server @ `6a70335` | 〃 | `failed` | 2 | 1 | 〃 |

After D19's rework (four obligations, derived ceiling, cycle tier aligned):

| Repository | Verdict | Obligations | Gaps | Failing |
| --- | --- | --- | --- | --- |
| hono | **`failed`** | 4 | 12 | acyclic (advisory), unresolved-specifiers (**blocking**, 8 members), module ceiling (advisory, 3 modules) |
| zod | **`partial`** | 4 | 9 | acyclic (advisory), module ceiling (advisory, 8 modules) |
| trpc-server | **`partial`** | 4 | 2 | acyclic (advisory), module ceiling (advisory, 1 module) |

**What changed is what the verdict means.** Before: one blocking rule failed everywhere, so every first
verdict was a refusal carrying no additional information. After: hono's failure names a real graph-soundness
defect (eight unresolved specifiers — blocking, and correct to block on); zod and trpc-server reach `partial`,
which reports their advisory findings without refusing them. The pack now fires where code has defects and
stays silent where it does not — criterion 1's "at least one fires, at least one does not" holds on both sides.

**The retired finding.** The observation's fourth claim — an undocumented required flag on a stranger's first
run — did not reproduce. The command line resolves the generated pack through `workspaceProfileRoot(cwd)`
before delegating; the observation had passed `profileRootDir` by hand against the library entry, which hid
the difference. What was real underneath is that no test exercised the installed command's first-run sequence;
that gap is closed by the acceptance scenarios and the new generated-pack tests.

**Rendered prose of the enlarged default pack**: four obligations render to a few hundred bytes (asserted
bounded in `test/adapters/cli/generated-pack.test.ts`, recorded rather than capped). Context pressure stays
unmeasurable at this size, but the number now moves visibly if the pack grows.

## Authority of this document

Measurement and direction, not executable truth. Every number attributed to this repository was produced
by a command against the tree at the commit that added this file. Every external number is from a source
the research pass verified adversarially; where a figure is a single study rather than a replicated
result, it is stated as one. `AGENTS.md` remains the source of invariants, and nothing here weakens the
authority model, the evidence authority levels, or the fail-closed discipline.

