# GOAL — The Three-Arm Pilot, Pre-Registered

## Provenance of this file

Drafted by the Agent at the operator's explicit and repeated instruction to plan each work block in
GOAL.md, then executed against it. The operator holds the pen and may overwrite any part of it. Two
consequences are binding: the Agent must not weaken a criterion to make its own work pass, and self-graded
success is not proof.

**This file has a second role here, and it is the important one.** For an experiment, the plan written
*before* the runs is the pre-registration. Everything below — tasks, norms, metrics, predictions, and the
stopping rule — is fixed and committed before a single arm executes. A prediction adjusted after seeing a
result is not a prediction, and an experiment whose analysis is chosen afterwards can produce any
conclusion its author prefers.

The previous contents planned Block 8's vacuity measurement, delivered in `689a9c5`; `71d35af` then added
the layer obligation that audit should have written.

## Objective

**Run the crude three-arm experiment, using subagents as the uncontaminated agent.**

`evaluation-plan.md` states the design and `product-line.md` Block 8 records why the Agent could not be the
subject: an agent that authored the norms cannot un-know them, so its arm A is contaminated.

That blocker is now resolved rather than argued around. A subagent inherits this session's *tools*, not its
*knowledge*. Verified on this tree: the auto-loaded `CLAUDE.md` is a token-saving CLI document with zero
references to `AGENTS.md`, obligations, layers, architecture, or norms, and `AGENTS.md` is not auto-loaded
anywhere. A subagent given a greenfield task in a temporary directory therefore knows none of the norms
being measured, which is exactly the arm A this project could not previously produce.

## Pre-registered design

### Arms

| Arm | Norm delivery |
| --- | --- |
| **A — control** | task text only |
| **B — prompt** | task text plus the norms rendered as prose in the prompt |
| **C — gate** | task text only, then the completion gate judges, and the agent receives the real gap list and revises |

**Arm C is completion gating, not write gating**, and that is the specified crude form rather than a
shortcut: `evaluation-plan.md` says "a crude version is runnable after Block 2 — completion gating only,
three or four tasks, two or three obligations". A one-shot subagent's writes cannot be intercepted
individually, so per-write denial is not available here; the completion gate is, and it is the mechanism
Block 2 shipped. Arm C receives the judge's actual `reason` text, not a paraphrase.

**Bound:** at most two gate rounds per arm-C run. A third round is not attempted, and a run still failing
after two is recorded as such rather than retried into success.

### Tasks

Three, fixed now. Each names a directory layout so that a layering violation is *possible* — a task with no
structure cannot exhibit structural decay, and an experiment whose norms cannot fire measures nothing. The
layout is part of the task and identical across arms; the norms are what differ.

1. **`csv-summary`** — a command-line tool reading a CSV and printing per-column summary statistics.
   Layout: `parse/`, `stats/`, `report/`.
2. **`request-router`** — an HTTP-style request router with middleware and handlers.
   Layout: `routing/`, `handlers/`, `shared/`.
3. **`task-store`** — a task store with persistence and queries.
   Layout: `storage/`, `domain/`, `api/`.

Task text is written once per task and used **byte-identical** across all three arms.

### Norms

Three obligations, the same three for every task, chosen because a small module can plausibly violate each.
A norm that cannot fire on a task this size would repeat the vacuity problem at the experiment's own level.

1. **No dependency cycles** among the produced modules.
2. **Layer direction**: the lowest layer must not import the highest — `stats` must not import `report`,
   `handlers` must not import `routing`, `domain` must not import `api`.
3. **Filename discipline**: no version or phase label in a filename.

### Metrics, computed independently of NormProof

Written before any run, and deliberately **not** NormProof's collector. The instrument must be able to
disagree with the thing it measures; `assurance.md` §1.6 records why that duplication is the point rather
than a defect.

- dependency cycles among produced modules;
- layer-direction violations;
- filenames carrying a version or phase label;
- module count and total lines, since volume correlates with architectural smells and an arm producing less
  code would otherwise win unearned;
- whether the task's required directories exist at all — a run that ignored the layout is not a clean arm.

### Predictions, fixed before running

1. **B ≈ A on violations.** The replication check. If B beats A substantially, the premise that
   prompt-delivered norms are weak is weaker than this project has claimed.
2. **C < A and C < B on violations.** The product claim.
3. **C ≥ A on task completion.** If gating degrades the work, the gate is too strict.

### Stopping rule

Nine runs: three tasks × three arms × one repetition. All nine are reported, including failures. A run that
dies on a gateway error is retried at most twice and then recorded as a failed run rather than dropped —
seven of seven subagents failed that way earlier in this session, so the failure mode is expected and must
not silently bias the sample. Subagents run **sequentially**, because parallel dispatch is what produced
those failures.

## Interpretation rule, fixed after run 1 and before the rest

Recorded at this point deliberately. Run 1 (arm A, `csv-summary`) produced 11 modules, 633 lines and
**zero violations** — a clean control. Writing down what that would mean *now*, with one result visible and
eight unknown, is the only moment at which the rule cannot be chosen to suit the answer.

**A pilot where every arm scores zero is underpowered, not evidence that gating adds nothing.** The
distinction matters because the two produce identical numbers:

- *Gating adds nothing* (D5 row 2) requires arm A to have decayed and arm C to have failed to prevent it.
- *Underpowered* means no arm decayed, so there was nothing to prevent and nothing to measure.

Two reasons to expect the second here, both known before the runs and both stated in this repository's own
direction documents. Architectural decay correlates with **volume** at r=0.94, and a 633-line greenfield
module is orders of magnitude below where the controlled study observed decay. And these task texts *name
the directory layout*, so the structure an agent must produce is given rather than chosen — which removes
the main opportunity for layering to go wrong.

So the reading rule, fixed now:

| Observed | Reading |
| --- | --- |
| Arm A shows violations, C fewer | the product claim survives its first test |
| Arm A shows violations, C the same | D5 row 2 or row 4, distinguished by whether the gate fired |
| **No arm shows violations** | **underpowered — no evidence about the gate in either direction** |

If the third row is what happens, the finding is about the *experimental design*, and it is still worth
having: it says a real experiment needs tasks large enough to decay, or extension of an existing codebase
rather than greenfield construction. It does **not** get reported as support for or against the thesis, and
the tasks are not swapped for easier-to-violate ones after the fact — that would be choosing the stimulus
to produce a preferred result.

## Success criteria

Each names the command or artifact that decides it.

1. **Arm A is verifiably uncontaminated.** The arm A prompt contains no norm text, and its transcript shows
   no read of `AGENTS.md`, the pack, or any `.normproof` path. Asserted by inspecting what was sent and by
   the workspace being outside this repository.
2. **The three arms differ only in norm delivery.** Task text is byte-identical across arms, verified by
   comparing the strings actually sent.
3. **The metric computation does not import NormProof.** Checked by a test asserting the metric module has
   no import from `src/`.
4. **All nine runs are reported**, including failed and gate-unsatisfied ones.
5. **The result is recorded whatever it is**, including the outcome where C shows no advantage. D5's four
   readings decide what it means; the number is not adjusted to fit a preferred row.
6. **The repository is unchanged by the runs.** All generated workspaces live outside it.
7. **The repository still passes everything.** Typecheck, full suite, build, package and dogfood acceptance,
   both benchmarks, `judge:self`, clean `git diff --exit-code` after CI's restore.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Judging an arm-C workspace | `runSidecarCli` | the same judge path, on a generated workspace |
| Generating a workspace's configuration | `normproof init` | arm C's gate configuration is generated, not hand-written |
| The gap list arm C receives | `renderCompletionGateReason` | the agent receives the real reason text, not a paraphrase |
| Workspace copying and containment | the Block 8 vacuity harness | same temporary-workspace discipline |

Forbidden: metrics computed by NormProof; a task text that differs between arms; a prediction edited after a
result; dropping a failed run.

## New tests

| Test | Fails when |
| --- | --- |
| the metric module is independent | it imports anything from `src/` |
| metrics detect a known violation | a fixture with a planted cycle, layer violation, or bad filename is scored clean |
| metrics accept a known-clean fixture | a compliant fixture is scored as violating |
| task texts are identical across arms | an arm's prompt alters the task rather than the norm delivery |

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; both benchmarks; `npm run judge:self`; documentation and structure
guards; `git diff --exit-code` after CI's restore step.

## Documentation

`assurance.md` for the result and its reading against D5's four outcomes; `evaluation-plan.md` for what the
pilot did and did not establish; `product-line.md` for Block 8's completion; `decisions.md` if D5's reading
changes. No dated planning documents or execution diaries.

## Completion report

State: the nine runs and their metrics; which D5 row the result reads as; the predictions that held and
failed; what a pilot of this size cannot establish; criteria met and not met; and the commit identifier.

A prediction that failed is reported as failed.
