# GOAL — Judge Deltas Against the Repository's Own Committed Baseline

## Provenance of this file

Drafted by the Agent at the operator's instruction, then to be executed against. The operator holds the pen. Two
consequences bind: the Agent must not weaken a criterion to make its own work pass, and self-graded success is not
proof.

This goal replaces the previous one, which landed in `8538fa5` and earlier. Its evidence base is three weeks of
real use on `h-hei133/coding-agents` plus a three-scout reassessment, both archived:
`.wiki/raw/notes/direction-study-2026-09-18.md` and `.wiki/raw/notes/baseline-tradeoff-2026-09-18.md`.

## What the operator reported, and what the investigation found

The operator's complaint, in their words: obligations are "很多都是写死的标准（像是不能超过 20 个模块）", and the
product "只是让 agent 在完成任务之后跑一次测试，价值很大". Both are confirmed below as structural, not stylistic.
Neither is answered by relaxing a number.

**Finding 1 — the hardcoded threshold is a grammar limitation, not a generator oversight.**

`groupSizeUnder.ceiling` is the only threshold position in the entire expression language, and it accepts a
JavaScript `number` literal only (`src/contracts/proof/obligation-expression.ts:409-424`). The five value terms
(`literal`, `count`, `byteSize`, `authority`, `task`) cannot read prior state; `task` facts never reach an
obligation body (`src/engine/proof/expression/applicability.ts`).

So this pack cannot be written today, in any form:

```json
{ "kind": "groupSizeUnder", "evidenceId": "source_module_functions",
  "ceiling": { "kind": "baseline", "evidenceId": "structure_baseline" }, "onEmpty": "unsatisfied" }
```

`MODULE_FUNCTION_CEILING = 20` (`src/adapters/cli/generate-config.ts:31`) exists in the generator because the
grammar offers nothing else. It is emitted into every generated pack (`:178`) and into the repair text (`:181`).
The only derived threshold in the product is the volume ceiling at `:105`, and its derivation still contains a
hardcoded floor of 20.

**Finding 2 — "run once after finishing" is literally accurate.**

Three interception tiers exist. Measured: the write gate was invoked **2,242 times with zero write judgements**
(`docs/product-direction/assurance.md:629-630`) because the host wraps `apply_patch` inside `Bash`, and
`parseWriteGateHookPayload` returns null for `Bash`. The completion gate blocks **at most once per increment** by
design — its only loop guard is the host's `stop_hook_active` flag. The deployment's CI could not fail at all:
`normproof-watch.yml` ran `set +e; normproof judge; exit 0`, so all ~24 runs were green while the verdict sat at
`failed` for twelve days.

**Finding 3 — deferral is permanent, so the record cannot converge.**

64 dispositions in the real project, **all on the one hardcoded ceiling obligation**, 39 `fix` / 25 `defer` /
**0 `ignore`**. The gap count moved 36 → 28 and stopped. It cannot reach zero: the judge re-reports every finding
every run, and recording a disposition explicitly does not change the verdict. The 2026-09-18 batch consists of
entries whose own text says the finding *was already resolved by unrelated later work* — the ledger was maintained
by periodically re-measuring, never by an interception preventing a regression.

**Finding 4 — loosening the threshold is refuted by the same record.**

All 64 dispositions landed on the numeric obligation, and zero on the two obligations that never carried a number.
The number is not the obstacle; its permanence is. Raising or lowering it changes nothing about the equilibrium
the record exhibits.

**What is absent from the engine, each verified by the code path that would have to provide it:**

| Capability | Present? | Path checked |
| --- | --- | --- |
| Compare against a repo-derived baseline | **No** | `ObligationValue` union + `resolveValue` (`evaluate.ts:404-434`) |
| Anything temporal | **No** | no term references time or run ordering |
| Diff-scoped judgement | **No** | `write-rule-contracts.ts:44-48`; `write-gate/decision.ts:33-47` |
| Obligation referencing another obligation | **No** | no obligation-id term in `obligation-expression.ts` |
| Reference to a previous run | **No** | runs are isolated directories; `run-trace.jsonl` written at `check-run.ts:231` and never read |

**And the machinery to fix it partly exists already, unread:** `evidence/run-trace.jsonl` is written every run and
never read back; `summary.obligationFirings` is a 0/1 per-run flag (`src/core/proof-ledger.ts:420-425`) despite a
comment saying "Counts are per run and sum across runs", and nothing aggregates it;
`GateSemanticSnapshot` (`src/core/progress-fingerprint.ts`) already hashes gate state for fire/no-fire dedup but no
obligation can read it.

## Objective

**Give the expression language a baseline value term, an explicit committed baseline artifact that supplies it, and
the possibility of writing obligations whose bound is the repository's own accepted state rather than an authored
literal. Convert the generated default pack's thresholds to that form where a baseline meaningfully applies.**

Three deliverables:

1. **A `baseline` value term** readable by `compare` and by `groupSizeUnder.ceiling`, where the value comes from a
   declared evidence entry — so the term is evidence-bound, deterministic, and A0, exactly like `count` and
   `byteSize`.
2. **A baseline artifact and its lifecycle**: a small canonical file, one command that writes it from a judged
   run, and a typed read failure when it is missing or unreadable. The file is committed to the repository and is
   an ordinary part of the evidence set.
3. **The generated default pack uses it**, so a stranger's `init` produces an obligation that says "no module worse
   than you accepted" instead of "no module above 20".

## The work

### 1. Add the `baseline` value term to the grammar

`ObligationValue` gains one variant: `{ kind: "baseline"; evidenceId: string; field: string }`. It resolves by
reading the declared evidence and extracting one numeric field.

Design constraints, each from an existing invariant rather than preference:

- **Evidence-bound, never ambient.** The term names an `evidenceId`, so a pack cannot read state the manifest did
  not declare. `norm-profile.ts` already enforces that an expression reads only its declared `requiredEvidence`,
  and the same check must cover this term.
- **Read failure keeps its cause.** A missing baseline file produces a typed pointer failure (`missing`,
  `unreadable`, `invalid`), never a zero and never a silent pass. The existing `failed` expression kind already
  branches on those causes, so a pack can state what happens when no baseline exists yet.
- **Total and bounded.** Field extraction is a closed lookup over a documented field set, not a path expression or
  a query. The evaluator stays total (`evaluate.ts` handles every kind without throwing), and the existing bounds
  (1024 members, 8192 edges, depth 8, 32 operands) are unaffected.
- **`groupSizeUnder.ceiling` must accept it**, which means the ceiling position stops being `number`-only. This is
  the specific change that removes the magic number.

### 2. Define the baseline artifact, and be explicit about the one stateful property

The artifact is written where the workspace config lives, beside the pack and the manifest:

```
.normproof/baseline.json
```

It carries, at minimum: a schema version; the run id and the evidence ids it was derived from; and, per measured
fact, the numeric quantities the packs reference. It must be canonical (sorted keys, fixed formatting) so a
regeneration that changes nothing produces identical bytes.

**The property that must be stated rather than glossed.** This makes judgement stateful across runs in the ordinary
sense: the same code can pass today and fail tomorrow because someone accepted a baseline. That is the intended
semantics of a ratchet, and it is admissible **only** because the state is an explicitly committed, reviewable file
that forms part of the declared evidence set. Two invariants are touched and both survive — this must be argued in
the decision record, not assumed:

- `AGENTS.md:245` — "reachable from a single **stateless invocation**". A baseline file is not a session, daemon, or
  process; it is an input to a stateless invocation, and its absence is a typed read failure.
- `AGENTS.md:149` — "the same pack over the same evidence yields the same verdict, **byte for byte**". The file is
  evidence, so same-pack-same-evidence still holds. This is true only because the baseline is a **declared,
  path-resolved artifact** and not ambient run history.

**Explicitly rejected, and recorded as rejected:** deriving the baseline from accumulated `.normproof/out/` history.
That makes the evidence set depend on which machine happened to run, breaks "same evidence", and would reproduce
the deployment's failure mode (24 green CI runs over a `failed` workspace). This alternative is written down so it
is not rediscovered as an idea.

### 3. Add the command that writes the baseline

One command, `normproof baseline accept` (or the equivalent under the existing CLI tier), which runs the judge's
own collection and writes `.normproof/baseline.json` from the result. Requirements:

- **It judges and records; it decides nothing.** Like the gates, it maps facts to a file. It must not close an
  obligation or produce a verdict.
- **It is explicit.** Never written as a side effect of `judge`. Accepting a baseline is a deliberate act, and the
  diff it produces is the review surface.
- **It refuses on an incomplete read.** If any evidence entry needed for the baseline failed to read, the command
  fails rather than writing a baseline that records absence as a value. This is the same rule that forbids an
  unreadable file from becoming a passing member of a counted set.
- It respects the CLI tier's file ceiling: `src/adapters/cli` stands at six files against a documented ceiling of
  eight, so a new file there is permitted only with the ceiling respected and recorded.

### 4. Convert the generated default pack, and decide each threshold separately

The generated pack's obligations must be revisited one at a time. The baseline is a **capability, not a mandate** —
a threshold that has no meaningful repo-relative form must stay a literal, with that recorded.

- **`declared_functions_within_module_ceiling`** — convert to a baseline comparison, per module: no module may
  declare more than it has been accepted at, plus the pack's tolerance. The literal 20 retreats to being the value
  the *baseline* is seeded with on a repository that has no baseline yet, not a universal claim about code.
- **`source_volume_within_ceiling`** — decide explicitly whether it becomes baseline-relative or stays derived.
  Record the observed distribution beside the decision.
- **`source_graph_is_acyclic`** and **`source_graph_has_no_unresolved_specifiers`** — state whether a baseline form
  is meaningful for each. A cycle is not a quantity; forcing it into the baseline vocabulary would be fitting the
  tool to the feature. If it does not apply, say so in writing.

The rule that governs all four: **a threshold moves only with both numbers reported**. Where a count is cited as
the reason for a change, the before-count and the after-count are both recorded, and the change is labelled a
hypothesis if the sample does not support it.

### 5. Keep the annotated-literal form working

Every existing pack stays valid and keeps its behaviour: `repository-engineering-v0`'s `ceiling: 20` and
`value: 9` remain legal literals, and every other shipped pack is untouched. The new term is an addition, and the
existing packs are the regression proof that it did not change what they assert.

## Scope

### Out of scope, each for a reason

- **Broadening write-gate tool coverage** (recognising `Bash`-wrapped patch invocations). It is a real and
  independently measured defect — 2,242 invocations, zero judgements — but it is a separate change with its own
  verification, and bundling it would make this goal's result ambiguous.
- **Claiming in-loop interception as the differentiator, or strengthening that claim.** The measurement stands and
  the honest direction is to weaken the claim, which is a documentation change, not this work.
- **Rule inference from the repository's structure.** Archprint shipped this with a Wilson-lower-bound statistical
  gate and a 92,861-repository census; re-deriving it is rework. If statistical gating is later wanted for
  NormProof's own false-positive claims, it is its own goal.
- **VCS-derived baselines** (diffing against a parent revision). It is the stronger eventual semantics and it is
  recorded as the follow-on, but it requires a git reader the collector inventory does not have and a revision
  parameter that CI could get wrong. Do not build it here.
- **Waiver syntax.** A baseline makes waivers unnecessary: "accept current state" *is* the waiver, expressed as a
  measurement rather than a suppression. Do not add a second mechanism.
- **Retuning advisory/blocking tiers** beyond what §4 explicitly decides, and **adding new structural obligation
  classes**. The measured record gives no support for either.
- **An LLM/inferential review path.** Martin Fowler's own conclusion is that cross-file modularity needs semantic
  interpretation, and the A3/A4 authority rules already permit an inferential finding that cannot close an
  obligation. It is a genuine gap and it is not this goal.

## Success criteria

1. **A baseline-relative obligation is expressible and judged.** A pack whose obligation bound comes from
   `.normproof/baseline.json` produces `proven` when the current facts are within the accepted state, and
   `partial`/`failed` when they are worse — demonstrated with a fixture, not asserted.
2. **A missing baseline is a typed failure, not a pass.** With the file absent, the obligation reports a read
   failure whose cause is distinguishable, and the verdict reflects that. No silent zero, no silent pass.
3. **Determinism holds with the baseline in evidence.** Two runs over identical workspace plus identical baseline
   produce byte-identical ledger and verdict, differing only in `generatedAt`. The same workspace with a *different*
   committed baseline may differ, and that is the intended semantics — but the difference is explained by an input
   difference, never by ambient state.
4. **`normproof baseline accept` writes the artifact and nothing else.** It closes no obligation, emits no verdict,
   and refuses to write when any required evidence read failed.
5. **The generated default pack no longer contains the literal 20 as its universal claim.** Either the ceiling is
   baseline-relative, or the decision to keep a literal is recorded with the observed distribution beside it.
6. **Every existing pack still produces its current verdicts.** `judge:self` stays `proven` with zero gaps and
   nineteen obligations, and each shipped pack's fixtures are unchanged.
7. **The rejected alternative is documented as rejected**, with the reason (ambient run history breaks "same
   evidence" and diverges between CI and local), so it is not rediscovered.
8. **Prose still renders for the whole grammar**, including the new term — the compiler's total-over-the-grammar
   guarantee is what makes adding an expression kind safe, and a pack an agent cannot read is a pack an agent
   cannot follow.
9. **The repository still passes everything**: type check, suite, build, package archive and import verification,
   installed package acceptance, installed workflow dogfood, both benchmarks, `measure:vacuity` at zero vacuous,
   documentation and structure guards, `git diff --check`.
10. **Every finding that stops work is recorded**, including any threshold that turns out to have no meaningful
    baseline form, and any place where this file's derived numbers fail to reproduce.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Value terms and their resolution | `src/contracts/proof/obligation-expression.ts`, `src/engine/proof/expression/evaluate.ts` | one variant added to the union and one case to the resolver; bounds and totality preserved |
| Expression validation | `obligation-expression.ts:336-537` | the new term is added to the same closed validator; unknown shapes still rejected |
| Evidence declaration and authority | `src/contracts/sidecar/evidence-manifest-contracts.ts` | the baseline is a declared entry; it reads as A0 like every other collector output, and the manifest still cannot declare its own authority |
| Contained, bounded file reads | `src/adapters/sidecar-file/evidence-collector.ts`, `src/runtime/run-records/record-paths.ts` | the baseline is read through the same containment and size checks as any other evidence file |
| Canonical serialization | `src/utils/canonical-json.ts` | the artifact is serialized canonically so identical facts produce identical bytes |
| CLI tier | `src/adapters/cli/` | `baseline accept` joins the existing dispatch; the eight-file ceiling stands at six before this goal |
| Prose rendering | `src/engine/norm-prose-compiler.ts` | one case added so the new term renders; its exhaustive switch is the mechanism that keeps the compiler total |
| Vacuity | `test/norm-vacuity/` | a baseline-relative obligation earns a counter-example the same way every other obligation does |
| Determinism evidence | `test/guard/`, existing replay fixtures | reused as the mechanism for criterion 3 |

**Forbidden:** a second evaluator; a baseline read that bypasses the evidence manifest; writing the baseline as a
side effect of `judge`; a threshold fitted to observed counts without both numbers reported; norm semantics placed
in the CLI tier; and a VCS reader smuggled in to avoid declaring a revision.

## New tests

- **Baseline-relative judgement**: a fixture whose current facts equal the accepted baseline is clean; one whose
  facts exceed it is reported on. Criterion 1 in executable form.
- **Missing baseline is typed**: with no artifact, the failure cause is asserted, and it is distinguishable from a
  bad value and from an absent evidence entry.
- **Baseline determinism**: two runs, identical inputs, byte-identical outputs modulo `generatedAt`; and a run with
  a modified baseline producing a *different* result, proving the input is what moved.
- **`accept` refuses on a failed read**: an evidence entry made unreadable, then `accept`, asserting it fails and
  writes nothing.
- **Existing packs unchanged**: each shipped pack's fixtures produce their current verdicts, which is the regression
  proof that the grammar addition is additive.
- **Prose renders the new term**, asserted over the compiler rather than by reading the output.
- **The generated pack's ceiling decision is asserted**, so a future edit that silently reintroduces a universal
  literal fails.

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package acceptance;
installed workflow dogfood; both benchmarks; `npm run judge:self`; `npm run measure:vacuity`; documentation and
structure guards; `git diff --check`.

Known artifact quirk, unchanged: the suite rewrites `generatedAt` under `test/fixtures/` and the benchmarks rewrite
`test/benchmark/`. Restore timestamp-only churn rather than committing it, and inspect any benchmark diff that is
**not** a timestamp.

Recorded before and after: `judge:self`, expected to stay `proven` with zero gaps; the rendered prose size of the
default pack; and the generated pack's obligation list with each obligation's bound and its source (literal,
derived, or baseline). The type check is not optional — the suite transpiles without checking types, and a delivery
two rounds ago passed 864 tests while carrying a type error.

## Documentation

- `docs/product-direction/decisions.md` — a new decision recording the baseline term, the artifact, and the
  argument for why it satisfies `AGENTS.md:245` and `AGENTS.md:149` rather than weakening them; plus the rejected
  ambient-history alternative with its reason.
- `docs/product-direction/norm-language.md` — the grammar gains a term, so this document changes. It is the one that
  decides whether the project's name is true, and a value term that reads accepted state is a language change, not
  wiring.
- `docs/product-direction/assurance.md` — the measured basis: the three findings above with their numbers, and the
  before/after behaviour of the generated pack.
- `docs/product-direction/product-line.md` and `orientation.md` — where the baseline sits in the line, and the
  next-step list.
- `docs/USER_GUIDE.md` and `README.md` — the operator-facing lifecycle: what `baseline accept` does, and the honest
  statement that judgement now depends on a committed file.
- `STRUCTURE.md` — any new owner, respecting the CLI tier's file ceiling.
- `docs/architecture/current-implementation-system-map.md` — the grammar, the collector set, and the CLI command
  list all move.
- `AGENTS.md` — only if a long-term repository-wide invariant changes. The expected outcome is that the two
  invariants above are *argued to survive*, not amended; if they cannot survive, that is the finding, and it is
  reported rather than resolved by editing the invariant.

## Completion report

State: Done, Partial or Blocked; the actual commit identifier; the new value term and its validation; the baseline
artifact's schema and how a read failure is typed; the generated pack's obligations with each bound and its source
before and after; the determinism evidence for criterion 3; whether the two touched invariants survived and the
argument for it; `judge:self` before and after; the rendered prose size of the default pack; validation commands
and results; criteria met and not met; transient failures and their investigation; push and remote
continuous-integration status separately; and every remaining open decision named as a decision rather than as a
risk.
