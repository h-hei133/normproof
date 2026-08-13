# GOAL — Measure Whether the Norms Have Teeth

## Provenance of this file

Drafted by the Agent at the operator's explicit and repeated instruction to plan each work block in
GOAL.md, then executed against it.

This is a delegation, not an exemption. `AGENTS.md` states GOAL.md is operator input and not Agent
editing; that invariant exists so the standard a run is judged against cannot be authored by the run
itself. The operator holds the pen and may overwrite any part of this file — every requirement below is a
proposal until the operator lets it stand. Two consequences follow and are binding on this task:

- The Agent must not weaken a criterion in this file to make its own work pass. A criterion that turns out
  to be wrong is reported and left failing, not edited into agreement.
- Self-graded success is not proof. Every criterion below names a command whose output decides it.

The previous contents planned Block 7 and recorded why its migration was not attempted, delivered in
`9d8ad8b`. Since then `88b9dc1` fixed a determinism defect and recorded the assurance audit, and `3ad3cdf`
delivered Block 10 (one glob owner) and wrote the forward direction into `product-line.md`.

## Objective

**Establish whether this project's obligations can fail, before spending a block measuring whether the
mechanism that enforces them works.**

`product-line.md` orders Block 8 second: measure the claim. D5 states the reason precisely — the four
outcomes of the three-arm experiment turn on two axes, and the second is *how often obligations fired*.
Without it, "the mechanism is fatally wrong" and "the rule set is weak and cheap to fix" are the same
observation. D5 calls firing counts **mandatory instrumentation, from the first run**.

## What the prerequisite measurement found

Measured on the tree at `3ad3cdf`, via `npm run judge:self` and its ledger:

| Finding | Evidence |
| --- | --- |
| Firing counts exist and Block 4's claim is accurate | `summary.obligationFirings` in `ledger.json`, one entry per obligation |
| **1 of 17 obligations fires. 16 are silent** | `source_graph_is_acyclic` fires; every other obligation reports 0 |
| The one that fires is advisory | the pack declares 15 blocking, 2 advisory; the firing one is a cycle rule Block 4 deliberately made advisory |
| So no blocking obligation has ever fired on the dogfood subject | 16 satisfied, 1 failed, and the failure is the advisory one |

**The reading that matters.** Sixteen silent obligations admit two explanations that no existing
measurement separates:

- the repository genuinely complies with them; or
- the obligations are **vacuous** — too weak, too narrowly scoped, or asserting over evidence that is
  always present, so nothing could make them fail.

D5's instrumentation counts firings but cannot distinguish these, because both produce a zero. That is a
gap in the instrument, not in the norms, and it is this block's subject. A pack whose obligations cannot
fail would make the three-arm experiment unreadable in the most expensive way: arm C would show no effect,
row 3 and row 4 would be indistinguishable, and the project could abandon a correct thesis over a toothless
rule set — the exact failure D5 was written to prevent.

## Further thinking, and the measured outcome

### The result, and the direction it points

**16 of 17 obligations have teeth. 0 are vacuous.** One — `source_graph_is_acyclic` — already fails at
baseline, so mutation cannot attribute a failure to the mutation.

That is the useful answer rather than the comfortable one. The sixteen silent obligations are silent because
the repository complies, which means a future arm C showing no effect **cannot** be dismissed as row 3, a
cheap content failure. The measurement makes the experiment more dangerous to the thesis, not less, and that
is what an instrument is for.

### Three limits the number invites someone to forget

Recorded here because a headline of "16/17" will outlive the caveats unless they are written beside it.

1. **Teeth are not recall.** Each obligation failed under *one* declared violation. A rule denying `-v2`
   filenames while missing `_v2` still scores as having teeth. What this rules out is vacuity, nothing wider.
2. **One clause is unfalsifiable by construction, not by omission.**
   `declared_invariants_are_deterministically_collected` conjoins a presence check with an authority check.
   Authority is established by the collector from the declared source kind and a manifest cannot claim its
   own — which is the invariant working correctly — so no workspace state can lower a file source below A1.
   Its counter-example fires through the presence clause. The harness carries an `unreachableOperand` field
   so this reads as partial coverage rather than full.
3. **A baseline failure blocks the method.** While six real cycles remain unfixed, the cycle obligation
   cannot be measured this way. That is a reason to fix the cycles, and it is the second time they have
   shown up as a cost rather than a defect.

### What this block deliberately did not build, and why each would have been worse

The plan named the three-arm experiment. It is not run, and the reason is a constraint rather than a
schedule slip: the arms differ only in how the norm reaches the agent, so arm A must be an agent that does
not know the norm. The Agent that authored these packs cannot un-know them. Its arm A would be contaminated
and its arm C advantage unmeasurable — the same independence argument `evaluation-plan.md` already makes
about the metrics, applied to the subject rather than the judge. **A contaminated number is worse than no
number, because it would be cited.** So the procedure is written down for an operator with a fresh agent,
and the repository supplies the pack, the prompt rendering, the firing counts, and now the vacuity evidence.

No structural-metric implementation: it must be independent of NormProof, and building it here by
NormProof's author satisfies the letter and defeats the purpose. No agent-driving harness whose runs cannot
be executed in-repository — that is scaffolding, which `AGENTS.md` forbids and which Block 7 already
declined once for the same reason.

### A tension worth stating, because a later audit will find it

The metric computation must **duplicate** what NormProof already does — build a module graph, count files —
precisely so the judge is not scoring its own work. That is the opposite of Block 10, which collapsed six
glob implementations into one owner on the grounds that duplicate semantic owners are a defect.

Both are right, and the distinguishing rule is worth having: **duplication inside one authority is a
defect; duplication across an independence boundary is the point.** The six matchers all served one
judgement and were obliged to agree. A measuring instrument is obliged to *disagree* — or at least to be
capable of disagreeing — with the thing it measures. A future consolidation that "fixes" the metric
computation by pointing it at NormProof's collector would destroy the measurement while making the code
tidier.

### Criteria status

1 met — every obligation has a declared counter-example, asserted in the suite. 2 met — the command reports
per-obligation vacuity and the figure is in `assurance.md`. 3 met — a declaration that does not fire is
visible as `vacuous` in the report, and the suite fails on a declaration that is malformed, stale, or names
a path the manifest never collects. 4 met — the baseline is judged first and reported (`partial`, matching
`judge:self`). 5 met — `git status` is clean after a run and no temporary workspace survives. 6 met — the
operator procedure and the contamination blocker are in `evaluation-plan.md`. 7 met.

The experiment itself remains unrun, and `product-line.md` records Block 8 as partly delivered rather than
delivered.

## Scope

In scope:

- A **norm vacuity harness**: for each obligation in a pack, a declared counter-example — a workspace
  state that must make that obligation fail — executed through the real judge.
- The measurement it produces, reported per obligation: fires as expected, or **vacuous**.
- Whatever the harness reveals about `repository-engineering-v0`, recorded rather than repaired
  selectively.
- The three-arm experiment's procedure, written down precisely enough to be run, with an explicit
  statement of who can run it and why the Agent cannot.

Out of scope, with reason:

- **Running the three-arm experiment.** It requires an agent generating code under three conditions. This
  Agent authored the norms and the packs, so it cannot serve as arm A: an agent that knows the norm cannot
  un-know it, and `evaluation-plan.md` already requires the metrics be computed independently "so the judge
  is not scoring its own work". The same independence argument applies to the subject. A contaminated
  number is worse than no number, because it would be cited.
- **A structural-metric implementation.** The metrics must be computed independently of NormProof; building
  them here, in NormProof, by its own author, satisfies the letter and defeats the purpose. It belongs with
  whoever runs the experiment.
- **Fixing every vacuous obligation found.** Measuring is this block; rewriting the pack is norm content
  and belongs with the domain work.

## Direction choices

### Choice 1 — Mutate the workspace, not the pack

A vacuity check can work in two directions: weaken the obligation and see whether the verdict changes, or
change the workspace and see whether the obligation notices. This block does the second.

Mutating the pack tests the evaluator. Mutating the workspace tests the **obligation** — which is what is
in question. It also produces an artifact a human can read: "this obligation fails when a file is deleted"
is a statement about the norm, and "this obligation fails when its expression is inverted" is a statement
about the engine.

**Reversal.** An obligation whose counter-example cannot be expressed as a workspace state, which would
mean the obligation asserts over something the workspace does not contain.

### Choice 2 — The counter-example is declared beside the obligation, not inferred

The harness will not attempt to synthesise a violation. A generator that guessed how to break each rule
would be a second, weaker implementation of the rule's semantics, and its failures would be ambiguous —
did the obligation not fire, or did the generator fail to violate it?

So each obligation gets a declared counter-example: a small set of file writes and deletions relative to a
copy of the workspace. Declared data, validated closed, no code per obligation.

**Reversal.** None expected. This is the same reason the norm packs are declarative.

### Choice 3 — Vacuity is a finding, not a failure of this block

An obligation that cannot be made to fail is reported as vacuous and the harness still exits zero. The
suite fails only when a **declared** counter-example does not produce the failure it declares — that is a
broken expectation, which is a defect.

Stated because the temptation runs the other way: making vacuity fail the build would create pressure to
delete the counter-example rather than fix the norm, and the measurement is the point.

**Reversal.** Once the pack is known clean, promoting vacuity to a failure is how it stays clean.

### Choice 4 — Run it against a copy, never the repository

The harness copies the workspace into a temporary directory, applies the mutation there, and judges that.
`AGENTS.md` requires a judgement to be reachable from a stateless invocation over a workspace, so this is
just another workspace — and a harness that mutated the real tree to measure it would be unable to assert
the tree was left alone.

## Success criteria

Each names the command that decides it.

1. **Every obligation in `repository-engineering-v0` has a declared counter-example.** A test enumerates
   the pack's obligation identities and fails if any lacks one, so the pack cannot grow an unmeasured rule.

2. **The harness reports per-obligation vacuity, and the number is recorded.** One command prints, for
   each obligation: fired as declared, or vacuous. The count of vacuous obligations goes into
   `assurance.md` as a measured figure, whatever it is.

3. **A declared counter-example that does not fire fails the suite.** Verified by inverting one on purpose
   during development and confirming the failure names the obligation.

4. **The baseline is asserted too.** Before mutation, the unmutated copy must reach the same verdict as
   `judge:self` — otherwise a "fired" result could come from the copy being broken rather than from the
   mutation.

5. **The repository is unchanged by a run.** `git status --porcelain` is empty after the harness completes,
   including after a failure.

6. **The three-arm procedure is written down and its blocker named.** `evaluation-plan.md` gains the
   operator procedure, and states plainly that the run requires an agent that did not author the norms.

7. **The repository still passes everything.** Typecheck, full suite, build, package and dogfood
   acceptance, both benchmarks, `judge:self`, and a clean `git diff --exit-code` after CI's restore.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Judging a mutated workspace | `src/adapters/sidecar-file/cli.ts` `runSidecarCli` | called with a temporary output directory; no second judge path |
| Firing counts | `summary.obligationFirings` in `ledger.json` | read, not recomputed |
| Pack loading | `src/manifest/norm-profile.ts` `loadNormProfile` | the harness enumerates obligations through the real loader |
| Workspace copying and mutation | `node:fs/promises` plus the fixture pattern in `test/adapters/cli/init.test.ts` | same shape as the Block 6 fixtures |
| Counter-example validation | a closed validator beside the declarations | same strictness as the evidence manifest |

Forbidden: a second judge entry point, a second module-graph builder, generated counter-examples, and any
mutation applied outside a temporary copy.

## New tests

| Test | Fails when |
| --- | --- |
| every obligation has a counter-example | the pack gains a rule with no declared violation |
| counter-example declarations validate | a malformed declaration is accepted |
| the unmutated baseline is proven-or-advisory | the copy does not reproduce `judge:self` |
| each declared counter-example fires its obligation | a rule the pack claims to enforce cannot be made to fail |
| a mutation cannot escape the copy | a declared path traverses outside the temporary workspace |
| the repository is untouched | a run leaves the tree dirty |

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; both benchmarks; `npm run judge:self`; documentation and structure
guards; `git diff --exit-code` after CI's restore step.

`rtk tsc` is not a substitute for `npm run typecheck`.

## Documentation

Update only the owners this change touches: `assurance.md` for the measured vacuity figure and the firing
profile, `evaluation-plan.md` for the operator procedure and the contamination blocker, `product-line.md`
for what Block 8 delivered and did not, `decisions.md` if D5's instrumentation requirement is refined, and
`STRUCTURE.md` for the harness's ownership.

No dated planning documents, execution diaries, or acceptance reports.

## Completion report

State: the firing profile; how many obligations are vacuous and which; what the harness cannot decide;
success criteria met and any not met; owners reused; why the three-arm run remains an operator action;
deviations from the direction documents; complete check results; and the commit identifier.

A criterion that was not met is reported as not met.
