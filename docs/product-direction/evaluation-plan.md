# Evaluation Plan

The product claim is causal: **gating at checkpoints reduces architectural decay that prompt-delivered
norms do not.** A causal claim needs a controlled measurement, not a demonstration.

## The primary experiment

Self-contained. No public benchmark, no external dependency, no labeling budget.

### Design

Pick N generation tasks — a small application, a feature added to an existing codebase, a refactor.
Run each under three arms:

| Arm | Norm delivery |
| --- | --- |
| **A — control** | none |
| **B — prompt** | the norm pack rendered as prompt text, the spec-driven mechanism |
| **C — gate** | norms enforced at checkpoints, no norm text in the prompt |

Same model, same task text, same repetitions per arm.

### Measure

Structural metrics, computed independently of NormProof so the judge is not scoring its own work:

- architectural smell counts — scattered functionality, unstable dependencies, improper API usage,
  centralization proxies;
- code-level smell counts, separately, since architectural and code smells are established as
  distinct signals that correlate only rarely;
- total lines and total files, because volume correlates with architectural smells at r=0.94 and any
  arm producing less code gets an unearned advantage;
- functional correctness, because it is decoupled from structural quality and a structurally clean
  arm that fails the task is not a win.

### Predictions, stated in advance

1. **B ≈ A on architectural smells.** This is the replication check. Prompt stage measured p>0.8 in
   the controlled study; if B beats A substantially, the premise for this whole direction is weaker
   than stated and the direction needs revisiting.
2. **C < A and C < B on architectural smells**, normalized for volume. This is the product claim.
3. **C ≥ B on functional correctness.** If gating degrades task completion, the gate is too strict —
   see the false-rejection requirement below.

If prediction 2 fails, the gate does not work and no amount of engineering fixes that. Say so.

### Reading a failure correctly

"The experiment fails, therefore the project has no value" is too coarse to act on, and treating it
that way would make the experiment unrunnable — nobody runs a test that can only destroy the thing
being tested. There are four distinct outcomes, and only one of them is fatal.

| Outcome | Reading | Response |
| --- | --- | --- |
| **C beats A and B** | the central claim holds | proceed to Blocks 5–7 |
| **C ≈ B, both beat A** | norms help; **in-session enforcement adds nothing over prompting** | the differentiator collapses. Ship the norm packs, drop the gate, become a better spec-kit input. Materially smaller project |
| **C ≈ A** on the obligations that fired, but few fired | the gate works, the **norms are wrong** — this is a Block 4 content failure, not a mechanism failure | write better obligations, rerun. Cheap |
| **C ≈ A** with obligations firing frequently | violations are prevented and architecture does not improve — **the structural metrics do not track what matters, or prevention displaces the problem rather than removing it** | fatal to the thesis as stated |

Only the fourth row is fatal, and it is diagnosable: it requires obligations to fire often *and*
metrics not to move. Instrument obligation firing counts from the start, or a Block-4 content failure
will be misread as a thesis failure.

**What survives even the fatal case.** The judge tier is an architecture fitness function with an
evidence chain and a repair path — that stands on prior art (ArchUnit, dependency-cruiser) regardless
of whether *in-session* enforcement beats prompting. The floor is a smaller product, not zero. But it
is a floor with existing occupants, which is exactly why the experiment is worth running before
building Blocks 5–7 rather than after.

### Run it early and cheap

Do not defer this until the gate is complete. A crude version is runnable after Block 2 — completion
gating only, three or four tasks, two or three obligations. That is enough to separate row 2 from
rows 3 and 4, which is the distinction that changes what gets built next.

### Who can run it, and why not the Agent

**This has still not been run, six blocks in.** The reason is worth stating precisely, because it is a
constraint on the experiment rather than a scheduling failure.

The arms differ only in how the norm reaches the agent. Arm A must be an agent that does not know the norm.
An agent that authored the pack — as the Agent working in this repository did — cannot un-know it, so its
arm A is contaminated and its arm C advantage is unmeasurable. This is the same independence argument this
plan already makes about the metrics, applied to the subject rather than the judge: the measurement is
worthless if the thing being measured also wrote the standard. A contaminated number is worse than no
number, because it would be cited.

**A subagent is a fresh agent, and that resolves it.** A subagent inherits the session's tools, not its
knowledge; the auto-loaded project instructions name no norm, and `AGENTS.md` is not auto-loaded. A pilot on
this basis has now run — nine runs, three tasks, three arms — and is reported in
[`assurance.md`](assurance.md) §1.7. It came out **underpowered**: no arm produced a violation, so arm C's
gate never fired and the treatment was never applied.

That result is a finding about task design rather than about the gate, and it is the most useful thing the
pilot produced: **greenfield tasks of ~800 lines with the directory layout specified in the prompt do not
decay under any arm.** A real run needs tasks large enough to decay, or extension of an existing codebase
where the structure is inherited and the agent must decide where new code belongs.

So the run is an operator action with a fresh agent and larger tasks. What the repository supplies:

1. **The norm pack**, as arm C's gate configuration — `normproof init` generates one, or
   `repository-engineering-v0` serves as a worked example.
2. **Arm B's prompt text**, which is the same pack rendered as prose. Rendering it is mechanical and must
   not add content the gate does not enforce, or the arms stop being comparable.
3. **Firing counts**, already recorded per obligation in every `ledger.json` under
   `summary.obligationFirings`. D5 requires these from the first run and they exist.
4. **Evidence the obligations can fail at all** — `npm run measure:vacuity`, added in Block 8. Without it
   an arm C with no effect is ambiguous between a broken mechanism and a toothless rule set. On
   `repository-engineering-v0` the answer is 16 of 17 with teeth and none vacuous, so that ambiguity is
   closed for this pack.

What the operator must supply, and what the repository deliberately does not:

- **N generation tasks** with a fixed task text per arm, and repetitions per arm.
- **The structural metric computation**, which must not be NormProof. Building it here, in NormProof, by
  the author of NormProof, would satisfy the letter of "computed independently" and defeat its purpose. An
  established architectural-smell detector is the right instrument, and its own false-positive rate — 63.1%
  on expert validation of one heuristic detector — must be carried into how the result is read.
- **Sampling of blocked and failed runs**, not only completed ones, because circumvention occurs on runs
  that fail their checks and an evaluation that inspects only passes undercounts it.

### Why this design and not a benchmark

It measures the actual claim, it needs no labeling, it is reproducible locally, and it puts the
project's own thesis at risk in a way a demonstration cannot. The published benchmarks in this space
measure reward hacking and shortcut-taking, which is a different and better-covered failure mode.

## Secondary: the shortcut failure mode

Worth covering because the evidence is strong and the current case set does not reach it.

- Tasks whose tests contradict their specification produce shortcut passes at high rates — one
  measurement recorded 76% on such tasks for a leading model, against 2.9% on a simpler variant of
  the same family. **More capable models took more shortcuts.**
- Adding trajectory-level behavioural monitoring to a benchmark variant moved cheat-pass from 28.57%
  to 0.56% while clean-pass *rose* from 40.22% to 60.53% — roughly 28% of apparent passes were
  shortcut-driven before process evidence entered.
- The distribution matters: explicit cheating (hardcoded tests, modified test files) runs 0.7%–2.1%,
  while **grey-zone heuristic solutions run 20.7%** — an order of magnitude more common, and not
  shrinking with capability.
- Shortcut style is model-dependent. Some model families take >79% of their shortcuts by modifying
  test files; others spread across four categories each above 14% (test modification, special-casing,
  operator overloading, state recording). **A gate that only diffs test files covers one family and
  misses another.**

### Gap in the current case set

All 29 existing benchmark cases test evidence *absence* — 18 of 19 cross-domain false-complete cases
are `missingProofSurfaced`, one is `failedVerificationSurfaced`. **None test the grey zone: evidence
present, complete, and misleading.** That is the 20.7% category. Add cases for it.

## Mandatory reporting

Any tightening must report its cost. Without this the project cannot tell hardening from regression.

| Metric | Why | Reference figure |
| --- | --- | --- |
| False-rejection rate | tightening trades benign pass rate | hardening moved attack success 39.2%→16.7% *and* benign pass 76.1%→65.2% (−10.9pp, p=0.011) |
| Recall | deterministic gates miss a lot | deterministic evaluation: precision 83.8% (highest of any family) but recall 55.9% (lowest) |
| Wall-clock overhead | a disabled gate has no effect | an always-on evidence gate measured ≈8.3% |
| Gate-attack resistance | the gate is a target | a naive runtime verification signal dropped precision 45%→9% when the agent attacked the sentinel |
| **Net codebase impact** | **a signal acted on aggressively can cost more than the violations it prevents** | **repair aggressiveness measured inversely related to net quality; the most aggressive agent introduced 140 new smells** |

The fifth row is added on later evidence and is not a formality. It is the most plausible mechanism for
the fatal fourth outcome above — obligations firing often while architecture fails to improve — because a
gate that provokes over-correction produces exactly that pattern. Measuring only prevention would read it
as success. See [`assurance.md`](assurance.md) §1 and §4.

**Two of these figures have since been recalibrated, and one should stop driving design.** The ≈8.3%
overhead budget was borrowed from a comparable always-on gate. Measured agent-turn cost is roughly four
minutes and a few dollars per instance, against this project's measured 39–50 ms per write-gate
invocation — a fraction of a percent, three orders of magnitude inside budget. Keep 8.3% as a ceiling and
stop treating latency as a design constraint. Conversely, gate-attack resistance is a far larger risk than
this table implied: circumvention was measured >43× more frequent when the scoring code was visible to the
agent (30.4% versus 0.7%), and prompt-level countermeasures moved it from 80% to 80%.

**Do not close the recall gap by softening the verdict.** Precision is the only structural advantage
deterministic evaluation has; softening trades away the one thing that works. Close it with richer
norm packs.

## Self-application

This repository is the first norm pack and the first subject.

Tracked continuously: obligations expressed declaratively versus requiring code (the Block 3 signal);
per-obligation trigger counts, false rejections, and repair outcomes; judge startup and per-checkpoint
cost against the 8.3% budget; and gate escapes — violations that reached a commit anyway.

Self-application is necessary but not sufficient. It cannot establish the causal claim, because there
is no control arm. It validates the norms; the three-arm experiment validates the mechanism.
