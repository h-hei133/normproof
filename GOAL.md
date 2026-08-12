# GOAL — Make a Domain Cost Authoring, Not Engineering

## Provenance of this file

Drafted by the Agent at the operator's explicit and repeated instruction to plan each work block in
GOAL.md, then executed against it.

This is a delegation, not an exemption. `AGENTS.md` states GOAL.md is operator input and not Agent
editing; that invariant exists so the standard a run is judged against cannot be authored by the run
itself. The operator holds the pen and may overwrite any part of this file — every requirement below
is a proposal until the operator lets it stand. Two consequences follow and are binding on this task:

- The Agent must not weaken a criterion in this file to make its own work pass. A criterion that
  turns out to be wrong is reported and left failing, not edited into agreement.
- Self-graded success is not proof. Every criterion below names a command whose output decides it.

If the operator prefers the invariant restored, replacing this file with operator-authored content is
the intended correction and requires no Agent change.

The previous contents planned Block 6, delivered in commit `5d08aa3`: one installed `normproof`
command with `init`, `judge`, and both gates; generated per-workspace configuration; the `np` package
surface retired. `docs/product-direction/product-line.md` records what that block did and did not do.

## Objective

**Make the cost of a domain be authoring a pack, not writing engine code.**

`product-line.md` frames Block 7 as "second domain". The prerequisite measurement below shows that
premise is already false in a way that changes the work: four domains exist, and all but one still pay
the exact cost Block 3 was built to remove. Adding a fifth in that style would multiply the cost D6
warned about while settling nothing.

## What the prerequisite measurement found

Measured on the tree at `5d08aa3`:

| Finding | Evidence |
| --- | --- |
| Breadth already exists — it is depth of expression that does not | `norm-packs/` holds `repository-engineering-v0`, `software-completion-v0`, `data-analysis-v0`, `data-analysis-review-v0`, `paper-writing-v0`, `paper-writing-review-v0` |
| Five of six packs are pre-Block-3 | 32 of 49 obligations name a `closureId`. Only `repository-engineering-v0` uses `expression`, 11 of its 17 |
| The cost is measurable, not theoretical | `src/engine/proof/closures/paper-writing-review.ts` is 16.6 KB of engine TypeScript for 7 obligations; `data-analysis-review.ts` is 6.8 KB for 6 |
| The grammar reasons over strings and graphs | Values are `literal`, `count`, `byteSize`, `authority`, `task`. Set predicates (`every`, `some`, `none`) take `matches` as a **literal substring**. Sources are `file`, `file-set`, `module-graph` |
| Every other domain reasons over **records** | `claim_map` is JSON records carrying `id`, `supportStatus`, `causal`, `citationIds`, `requiredEvidenceIds`, `providedEvidenceIds`, `limitationRequired` |
| The gap is not in the requirements list | `norm-language.md` records ordering (5, 6) and cohesion (10) as unexpressible and reachability (8) as done. Structured records appear nowhere |

**The diagnosis.** Block 3's grammar was built from Block 1's failure list, which came from *this
repository's own* norms — layering, ceilings, filenames, cycles. Those are properties of path sets and
graphs, and the grammar fits them exactly. The other three domains assert over documents with fields,
and no expression can read a field. That is why their rules are still compiled.

## Scope

In scope:

- One evidence source kind that flattens a structured document into declared, line-oriented records.
- `paper-writing-review-v0` and `data-analysis-review-v0` restated as expressions.
- Retirement of the closures those packs alone used, with their registry entries.
- One new domain pack authored with **zero** engine change, as the confirmation.

Out of scope, with reason:

- **`software-completion-v0`.** Its nine obligations assert over git state, mutation semantics, and
  verification exit codes — proof-critical closures with their own uncertainty coverage. Migrating them
  is a separate decision with its own evidence, and the two review packs settle the hypothesis.
- **The unexpressible requirements 5, 6, and 10.** Ordering, change coupling, and cohesion need facts
  the collector does not produce. If a migrated obligation needs one, it is reported as not migrated.
- **A new evidence format for the new domain.** The confirmation is only meaningful if it needs no
  adapter, so the new pack asserts over formats that already exist.

## Direction choices

### Choice 1 — Migrate before adding

A migration is falsifiable and an addition is not. If seven paper-writing obligations become
expressions and 16.6 KB of engine code retires, the claim "a domain costs authoring" has evidence. If a
fifth domain is merely added in the old style, the claim is untested and the cost is paid again.

**Reversal.** A migration that needs a new expression kind per obligation — at which point the grammar,
not the packs, is the subject.

### Choice 2 — Flattening is a format adapter; the predicate stays in the pack

`norm-language.md` already draws this line: evidence adapters turn raw evidence into structured facts
and grow with **formats**; obligations are pack-owned and grow with **domains**.

So the collector projects a record's fields into a stable line — `id=C1 supportStatus=unsupported
causal=true citations=0` — and the pack asserts over those lines with the substring predicates it
already has. Field projection is format work. Deciding that an unsupported claim must be marked is rule
work and stays in the pack.

**The honest edge.** A projected count (`citations=0`) is derived rather than copied. It is a
projection of the record's shape, not a judgement about it, and it is what lets a join be asserted
without a join operator. Recorded here rather than discovered later.

**Reversal.** A projection that cannot be described without naming the obligation it serves. That is
the rule leaking into the collector, and it means the grammar is missing an expression instead.

### Choice 3 — No new expression kind

The grammar is the thing under test. If flattening is the right boundary, `every`, `none`, `some`,
`count`, and `everyHasCounterpart` are already enough, and adding a kind would hide a failure of the
premise rather than fix one.

**Reversal.** An obligation that is genuinely about records rather than about a projection of them —
stated, not assumed, with the obligation named.

### Choice 4 — Benchmark totals are the migration's proof of equivalence

A migrated pack must judge the existing benchmark cases identically. The cross-domain benchmark already
records expected against actual verdict per case, so equivalence is measured rather than reviewed. A
migration that changes a verdict is a behavior change wearing a refactor's clothes.

## Further thinking, measured before building

The plan above assumed the obstacle was reading a field. Measured against the closures and the tests
that lock them, it is not — and the real obstacle is sharper, so it is recorded here rather than
discovered halfway through.

### The obligations do not only decide; they attribute

`paper-writing-review.ts` and `data-analysis-review.ts` emit `claimBindings` — per-record proof
accounting naming *which* claims left the obligation open. That is not decoration:

| Consumer | What it does with them |
| --- | --- |
| `ledger.json` | records the claim identities behind each open obligation |
| `context-bundle.json` | carries them into `nextActionRequest.requestedClaimIds` |
| `test/engine/proof/{paper-writing,data-analysis}-review.test.ts` | asserts `expected.proofGapClaimIds` appears in the ledger, the bundle, **and** the next-action request, per case |
| the cross-domain benchmark | prints them per case, which is the baseline criterion 4 compares against |

An expression obligation cannot produce them. `ObligationExpressionResult` is
`{ satisfied, consultedEvidenceIds, reason? }`; offending members exist inside the evaluator and are
flattened into prose, capped at five by `describeOffenders`.

**So the requirement is not "an expression must read a field".** It is: *a declarative obligation over a
set must be able to attribute its failure to the members that caused it, in structured form.* Reading
fields is what flattening already solves. Attribution is what nothing solves, and it is why these rules
are still compiled — the closure was never only a predicate.

That requirement appears nowhere in `norm-language.md`'s list. It is this block's real finding, and it
is a better one than the plan expected.

### Choice 3, refined rather than abandoned

"No new expression kind" stands, and it is the criterion that keeps the grammar honest. But the
evaluator does gain one thing: when a set predicate fails, the members that caused it are carried out
structurally instead of only as prose.

That is not a rule and not a kind. It is the engine's accounting — the same information the reason
string already contains, kept in a usable shape. The boundary test, stated so it can be checked rather
than asserted: **the mechanism must not name a domain, an obligation, a pack, or a field.** If it names
any of them, the rule has leaked into the engine and this choice was wrong.

One convention makes attribution possible without a field selector: a flattened record leads with its
own identity, and the evaluator attributes an offending member by its leading token. Declared once, in
the source kind, for every domain.

### What would make this block fail honestly

Two outcomes are acceptable and one is not.

- Every obligation migrates. The claim "a domain costs authoring" holds, with 23.4 KB of engine
  TypeScript retired as the evidence.
- Some obligation resists, stays a closure, and `norm-language.md` gains the requirement it revealed.
  Criteria 1 and 2 are then reported as not met for that pack.

Not acceptable: an obligation that migrates by *losing* its claim attribution while the tests are
adjusted to stop asking for it. That would trade a real proof-accounting artifact for a green suite,
and `expected.proofGapClaimIds` exists precisely so that trade cannot be made quietly. Those fixtures
are not edited by this block.

### Sequencing, so that a partial result is still a usable one

Foundation first, then the smaller pack, then the larger: the record source kind and its tests; member
attribution and its tests; `data-analysis-review-v0` (six obligations); `paper-writing-review-v0`
(seven); closure retirement; the new domain; documentation.

Each step leaves the tree green and the suite complete. If the block stops early, it stops at a
coherent point and the completion report names exactly which obligations migrated, which did not, and
why — rather than reporting a block that half-landed as one that landed.

### One criterion added

10. **Attribution survives migration.** For every migrated obligation that produced claim bindings, the
    same claim identities appear in `ledger.json`, `context-bundle.json`, and the next-action request as
    the closure produced. Decided by the existing per-case fixtures, unedited.

### Measured outcome, recorded before the criteria below are read

The migration was **not** attempted, and the reason is a measurement rather than a budget.

`bindClaimsToEvidence` is the centre of both review packs, not their edge. Nearly every record-level
obligation decides a claim's status by taking the evidence identities the claim itself declares and
asking whether those are present in the run. That is a join between a record's contents and the run's
evidence map. No collector projection can precompute it — deciding which of a claim's references count as
support *is* the rule, and moving it into the collector is the leak the format/rule split exists to
prevent — and no expression can state it.

So the thirteen obligations are not thirteen unexpressible rules. They are one missing predicate, plus a
record projection, plus structured member attribution. That is a sharper and more useful result than a
partial migration would have been, and it is recorded in `norm-language.md` as requirements 16 and 17,
in `product-line.md` as the block's result, and against D6 in `decisions.md`.

**What was deliberately not done, and why each would have been worse.** A record-set source kind was
started and reverted rather than landed: with no pack able to use it, it would have been scaffolding.
Only the presence-style obligations are expressible today — one-line closures whose migration would leave
both packs mixed for no gain. And no expression kind was added speculatively ahead of the migration that
would exercise it.

**Criteria status, stated plainly:** 1, 2, 4, 5 and 10 are **not met** — no obligation migrated, no
closure retired, no new pack authored. 3 is met but vacuously, since nothing was migrated to force a new
kind. 6 is met in the sense that matters: every obligation that resists is named, with the reason, in the
document that owns the requirement. 7 is met.

The next block is sized against this measurement rather than against the roadmap: requirement 16, then
requirement 17, then attribution, then the two packs with benchmark equivalence as proof, then a fifth
domain as the cheap confirmation.

## Success criteria

Each names the command that decides it.

1. **The two review packs contain no compiled rule.** `grep -c closureId` on
   `norm-packs/paper-writing-review-v0/profile.json` and
   `norm-packs/data-analysis-review-v0/profile.json` returns 0 for both.

2. **The engine lost the code those packs required.** `src/engine/proof/closures/paper-writing-review.ts`
   and `data-analysis-review.ts` are deleted, their registry entries are gone, and no import of them
   remains — checked by typecheck and by the full suite, not by inspection.

3. **The grammar did not grow.** `git diff` on `src/contracts/proof/obligation-expression.ts` adds no
   new `kind` value. If one was unavoidable, the criterion is reported as not met and the obligation
   that forced it is named.

4. **Every judgement is unchanged.** `npm run benchmark:run` and `npm run benchmark:cross-domain`
   report the same expected-versus-actual verdict for every paper-writing and data-analysis case as
   they do at `5d08aa3`, with the same proof-gap and requested-evidence columns.

5. **A new domain costs no engine code.** One new pack is authored and judged over a fixture, and
   `git diff --stat src/` shows no change attributable to it. Asserted by a test that judges the
   fixture, not by a claim.

6. **An obligation that could not be migrated is reported, not hidden.** If any of the thirteen
   resists, it stays a closure, the closure file survives for it alone, criteria 1 and 2 are reported
   as not met for that pack, and `norm-language.md` gains the requirement it revealed.

7. **The repository still passes everything.** Typecheck, full suite, build, package and dogfood
   acceptance, both benchmarks, `judge:self`, and a clean `git diff --exit-code` after CI's restore.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Declaring what to collect | `src/contracts/sidecar/evidence-manifest-contracts.ts` | the new source kind is added to the existing closed validator, not a second manifest |
| Collecting it | `src/adapters/sidecar-file/` collector | the flattener joins the existing collectors beside `file-set` and `module-graph` |
| Reading a set in an obligation | `readSetMembers` in `src/engine/proof/expression/evaluate.ts` | unchanged; flattened records are line-oriented precisely so this reads them |
| Claim map validation | `src/contracts/proof/claim-map-contracts.ts` | the flattener validates through it rather than parsing JSON itself |
| Proving equivalence | `test/benchmark/` cases and baselines | the same cases judge the migrated packs; no new benchmark |
| Domain fixtures | `test/fixtures/v0.13-data-analysis`, `v0.14-paper-writing` | reused as the migration's regression subjects |

Forbidden: a second manifest schema, a new expression kind added to make a rule fit, a flattener that
names an obligation, or a benchmark baseline edited to accept a changed verdict.

## New tests

| Test | Fails when |
| --- | --- |
| flattened records are stable | the same document produces different lines across runs |
| flattening validates its format | a malformed claim map yields records instead of an attributable read failure |
| a projected field is verbatim | a projection silently reinterprets a field's value |
| migrated obligation parity | a migrated obligation's verdict differs from the closure's on the same fixture |
| the new domain judges with no engine change | the fixture cannot be judged by pack authoring alone |
| unmigrated obligations are named | a closure is retired while an obligation still needs it |

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; both benchmarks; `npm run judge:self`; documentation and
structure guards; `git diff --exit-code` after CI's restore step.

`rtk tsc` is not a substitute for `npm run typecheck`.

## Documentation

Update only the owners this change touches: `norm-language.md` for what became expressible and what
did not, `product-line.md` for what the block delivered, `decisions.md` for D6's qualification being
discharged or refined, `STRUCTURE.md` for the new source kind's ownership, and `README.md` if the
manifest's declared surface changes.

No dated planning documents, execution diaries, or acceptance reports.

## Completion report

State: which obligations migrated and which did not, with the reason for each that did not; the engine
code retired, in bytes; whether the grammar grew and why if it did; benchmark equivalence evidence;
the new domain and what it cost; success criteria met and any not met; owners reused; deviations from
the direction documents; complete check results; and the commit identifier.

A criterion that was not met is reported as not met.
