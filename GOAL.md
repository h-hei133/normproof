# GOAL — Close the Last Obligation, and Decide What Each Measured Class Is Worth

## Provenance of this file

Drafted by the Agent at the operator's instruction, then executed against. The operator holds the pen. Two
consequences bind: the Agent must not weaken a criterion to make its own work pass, and self-graded success is
not proof.

The previous contents set the false-positive measurement and four debts. All landed, in `0f9cf6e`, `c7c4eaf` and
`4a8a237`. The measurement stands; two of the four debts had to be rebuilt because they were named for
properties they did not have, and that is recorded rather than smoothed over.

Every number here was re-derived against the working tree at `4a8a237`. Two figures in the follow-up notes do
not reproduce and are corrected in place rather than repeated.

## What the previous goal delivered

- **A false-positive rate per class**, over four repositories, 823 modules and 182,096 lines, with denominators
  and an exemption list stated rather than tuned. The instrument and both matchers were untouched before the
  rates were reported, which is what makes the numbers usable.
- **The three God modules on this repository confirmed real by hand**, so the product obligation
  `declared_functions_within_module_ceiling` carries a measured **0% false-positive rate**.
- **Four debts cleared**: a second pipeline format, an independent verdict recomputer that reads only the
  ledger, the matcher divergence decided as D14, and a mutation baseline plus contracts-layer validation tests.
- **Two of those four rebuilt after review.** The mutation baseline scored itself — every case's kill predicate
  restated its own expectation and no mutation was ever applied — and the byte-identity test compared one parsed
  field across fixtures with different run identifiers, making full-text equality impossible by construction.
  Both now measure what they name; the second confirmed the underlying claim was true and merely untested.

Two figures from the follow-up notes are wrong. `src/` holds **108 modules and 20,053 lines**, not 88 — 88 was
the emitted module count, now 91. And the mutation baseline is 7 of 7 declared mutants killed by a harness that
reports survivors by name, not a "100%" that held by construction.

## Objective

**Take this repository to a proven verdict against its own norms, and give each of the four measured classes a
recorded disposition.**

One obligation is open. `judge:self` is `partial` with exactly one unsatisfied obligation of nineteen —
`declared_functions_within_module_ceiling`, failed on three modules — and zero dependency cycles. Closing it is
the first time NormProof would pass everything it asserts about other people's code.

The dispositions are the other half, and they are not optional: a measurement that produces rates and then
changes nothing has spent its budget on a number. Three of the four classes now have enough evidence to be
promoted, retired, or explicitly left unexercised, and the fourth is the one being closed.

## What the measurement found that the follow-up plan did not use

The follow-up notes propose splitting all three modules by public surface. That is right for one of them,
wrong for another, and misses the finding that makes the whole task cheaper.

**The three files need three different operations, because their name counts come from different places.**

| Module | Names | Lines | Exported | Locally declared | The operation that fits |
| --- | --- | --- | --- | --- | --- |
| `contracts/artifacts/artifact-contracts.ts` | 43 | 1,157 | 28 | 27 | both: consolidate primitives, then split by artifact family |
| `contracts/base/interface-contracts.ts` | 25 | 588 | 18 | 6 | a public-surface split by lifecycle phase |
| `contracts/sidecar/sidecar-contracts.ts` | 27 | 532 | **5** | **25** | **not a public-surface split at all** |

`sidecar-contracts.ts` exports five symbols. Its twenty-five other declarations are private validation
primitives — `requireObject`, `requireString`, `requireBoolean`, `optionalString`, `requireStringArray`,
`requireAllowedKeys` and their neighbours. Splitting its public surface into input, output and telemetry, as the
notes propose, would move almost nothing the counter is counting. What is oversized is its private kit.

**Those primitives are duplicated across the tree, and an owner for them already exists.**

| Primitive | Modules declaring their own copy |
| --- | --- |
| `requireStringArray` | 8 |
| `fail` | 8 |
| `requireString` | 7 |
| `isObject` | 6 |
| `requireBoolean` | 5 |
| `requireObject` | 4 |

`src/utils/schema-validation.ts` already owns `isObject`, `isNonEmptyString`, `isStringArray`,
`validationResult` and `parseJsonArtifact` — and `artifact-contracts.ts` **already imports it** while declaring
its own `requireObject`, `requireString`, `requireBoolean` and `requireStringArray` beside the import.
AGENTS.md is direct about this shape: do not rebuild an existing parser or validator when the established owner
can be extended safely. Extending that owner drops the name count in several modules at once, and it is the
cheapest half of closing the obligation.

**It also reinterprets the class that measured 100% false positives.** Scattered functionality's top signals on
this repository are `fail` in 8 modules, `isObject` in 6, `parseArgs` in 5. Those are false positives *for the
smell they claim to name* — one responsibility smeared across a system — and they are simultaneously true
reports of copy-duplication. The class is unusable as an architectural obligation and its top signal was
pointing at something real and cheaper. Both halves go on the record; only one of them survives as a rule.

**And there is a risk in the split that the notes do not name.** Fragmenting three modules into ten raises the
module count, spreads fan-out, and gives each new module a single importer — which is the exact shape of the
seven unstable-dependency triggers this repository already carries. Splitting duplicates local helpers too. That
is the **modular mirage**: satisfying the God-module counter by creating the cohesion defects whose own detector
just measured 100% false positives and therefore cannot warn about it. The defence is a before-number on every
class, not only on the one being closed.

**The pre-split baseline, recorded here so the split is held to it:**

```
modules=108  lines=20,161  cycles=0
god=3  unstable=12 (7 with fanIn>=1, 5 with fanIn=0)  hub=0  scattered=21
```

## The work, in the order the evidence sets

### 1. Consolidate the validation primitives into their existing owner

Extend `src/utils/schema-validation.ts` with the `require*` and `optional*` family, then delete the local copies
from the modules that declare their own. This is one change with several beneficiaries: it lowers the declared
count in `sidecar-contracts.ts`, `artifact-contracts.ts` and every other contracts module carrying a copy, and it
removes duplication that the scattered counter was pointing at.

Three constraints, each from a source rather than from taste:

- **`src/utils` is the right home for these and the wrong home for anything else.** AGENTS.md gives it
  "narrow domain-neutral helpers", and a function that asserts a value is a string is exactly that. A
  proof-semantic identity is not, which is why the progress fingerprint went to `src/core` instead.
- **`schema-validation.ts` has no test.** It is one of two live modules with no coverage, which is a poor place
  to concentrate every contract's validation. Coverage comes with the consolidation, not after it.
- **Behaviour must not move.** Local copies may differ in message text or in how they report a failure. Where two
  copies differ, the difference is resolved deliberately and the resolution is recorded — a silently changed
  rejection message is a changed contract.

### 2. Split `artifact-contracts.ts` by artifact family

After consolidation it is still over the ceiling, so the seams matter. They are already visible in its exports:
six artifact families, each with an object validator and a text validator — ledger, verification runs, repair
plan, enforcement, open-obligations summary, and task manifest. Each becomes its own module beside the existing
`context-bundle-contracts.ts` and `task-workspace-contracts.ts`, which is the layout `src/contracts/artifacts`
already uses.

`createArtifactContractMetadata`, `validateRunArtifactObjects` and `validateRunArtifactTexts` compose across
families and stay with the composing owner. A composer is not a seventh family.

### 3. Split `interface-contracts.ts` by lifecycle phase

Five phases with input and output validators each — init, capture-before, capture-after, verify, check — plus an
async pair for verify and check, `validateRunInputs`, and `validateEventStreamMessage`. The phases split cleanly.
The four remaining symbols are the decision: place each deliberately and say why, rather than leaving them in
whichever file ends up smallest.

### 4. Reduce `sidecar-contracts.ts` without moving its public path

`test/guard/public-surface.test.ts` pins `src/contracts/sidecar/sidecar-contracts.ts` by path, and
`test/structure.test.ts` imports `SIDECAR_ARTIFACT_PATHS` from it. **The file keeps its name and its five
exports.** What leaves is the private kit, in step 1. If it is still over the ceiling afterwards, the next
extraction is the sidecar-specific validators — and `sidecar-result-contracts.ts` beside it is the precedent for
where they go.

### 5. Give each measured class its disposition

Three decisions, not one. The follow-up notes propose retiring the class that failed and say nothing about the
class that can be repaired or the class that never fired.

- **Scattered functionality — retire as an architectural obligation.** 100% false positives, 86 of 86, across
  four repositories. Name equality without semantic clustering does not name the smell it claims to. Record the
  redesign precondition so a future attempt starts from it rather than from the same rule: either syntax-tree
  clustering over what the duplicated names *do*, or a declared lexical exclusion grammar with its own evidence.
  Record separately that its top signal was real duplication, and that step 1 acts on that.
- **Unstable dependencies — promote, with the exemption stated.** 51.2% false positives overall, and **0% over
  the 21 modules with at least one incoming edge**. Every one of the 22 false positives is a module with no
  incoming edges, whose instability is exactly 1.0 by arithmetic rather than by design. That is a mechanism, not
  a correlation, and it converts an unusable class into a usable one. The previous goal deferred applying it "with
  both numbers on the record" — this is where both numbers go on the record and the exemption is applied.
- **Hub-like dependencies — neither promote nor retire.** Zero triggers across 823 modules. That is **no
  population**, which is not the same as no false positives, and §1.5's discipline says an obligation that cannot
  fail does not belong in a pack. Record what population would exercise it — the threshold is connection to more
  than half of all modules, so it needs a codebase with a genuine central hub — and leave it unshipped until one
  is measured. Reporting it as "clean" would be the vacuity problem one level up.

## The two pending decisions, decided

The operator asked for a choice. Both are recorded as decisions with reasons, and either can be overridden.

**The protocol endpoint: authorised, as step 6, after the split.** It reaches the hosts that have no hook layer
at all, which the ecosystem scan found is most of them. It costs no external budget and no dependency: the wire
is newline-framed JSON-RPC over standard input and output, and the surface is `server/discover`, `tools/list` and
`tools/call` with the protocol revision as one constant. `test/package/package-boundary.test.ts` asserts the
archive declares no runtime dependency and that assertion is not to be touched. The revision that removed the
handshake and the session is what makes the surface admissible against "invoked, not resident" — under the
previous revision it would have had to argue with that sentence.

It comes **after** the split rather than beside it, for a reason that is not scheduling: an endpoint that judges
other people's workspaces while its own workspace fails its own pack inverts this project's first principle onto
the vendor. That ordering is a preference with a reason, not a hard gate; if the split stalls, shipping the
endpoint with the three gaps disclosed is better than shipping neither.

**The gate triad: declined, and not because the gate is dead.** Shell-wrapped patch parsing, the completion
gate's bounded loop, and a re-run at eight runs per arm bind together, and the binding is the argument against
them. The three-arm comparison already measured the claim the triad exists to rescue and found no gain over
prose. D13 leaves the completion gate's re-entrancy ownership open precisely because moving round state into
NormProof durable state contradicts "invoked, not resident" and would owe replay, conflict and uncertainty
coverage. So the best case is a treatment that enforces on one host, to reach an outcome prose already reaches,
at the cost of a proof-adjacent durable-state decision and eighteen external calls.

The gate remains a shipped optional surface with both of its ceilings on the record. What would change this
decision is new evidence, not a new attempt: a task family where prose *fails* and the gate could not have,
which is a measurement rather than a repair.

## Scope

### Out of scope, each for a reason

- **The gate triad**, per the decision above. Not deferred pending effort; declined pending evidence.
- **Recomputing the false-positive rates.** The denominators include test files — one of zod's seven God-module
  triggers is a test file, and the unstable and scattered counts include `*.test.ts` modules. That is recorded in
  `assurance.md` as a stated limit on how the rates may be read, and correcting it belongs to the next
  measurement round with both numbers reported. A number moved after the fact is not the number that was
  measured.
- **Splitting anything the counter did not flag.** Three modules are over the ceiling. A fourth module that
  *feels* long is not in scope, and neither is any refactor whose justification is that the code was touched
  anyway.
- **Redesigning scattered functionality.** Its retirement is in scope; its replacement needs a syntax tree or a
  declared exclusion grammar, and that is a norm-language change with its own evidence to gather.
- **Narrowing any obligation so this repository passes.** Unchanged from every previous goal and worth repeating
  here, because this goal's headline is that the repository passes. The ceiling stays at 20, the three modules
  come under it, and if one of them cannot, that is reported as not met.

## Success criteria

1. **`judge:self` reports zero proof gaps and a `proven` verdict**, with nineteen obligations satisfied. If it
   reaches `proven` with fewer than nineteen, an obligation stopped being evaluated and that is a defect, not a
   pass.
2. **No class got worse.** Measured against the baseline recorded above, on the same instrument:
   `god 3 → 0`; `cycles 0 → 0`; **`unstable` with `fanIn >= 1` does not exceed 7**; and if `scattered` rises, the
   rise is explained by name rather than absorbed. This is the criterion that catches the modular mirage, and it
   is the one a name-count-only split would have skipped.
3. **The consolidation is a consolidation.** After step 1, no primitive from the table above is declared in more
   than one module. Where two former copies behaved differently, the resolution is recorded with both behaviours.
4. **`src/utils/schema-validation.ts` has tests**, positive and negative per primitive, including the rejection
   paths the contracts layer depends on. It carries every contract's validation after this change; going from no
   coverage to that is not acceptable.
5. **No public path or export moved without its guard.** `src/contracts/sidecar/sidecar-contracts.ts` keeps its
   name and its five exports; the public-surface guard and the structure test pass unmodified. A guard that had to
   be edited to accommodate a split is reported with the edit and its reason.
6. **Every new module has an owner entry in STRUCTURE.md** before it has a sibling, and no dangling entry is left
   behind. The retirement two goals ago left thirty of those; the rule that catches it is already written.
7. **The three dispositions are recorded as decisions**, each with its number: scattered retired with its
   redesign precondition, unstable promoted with its exemption and both rates, hub recorded as no-population with
   the population it would need.
8. **If the endpoint is built**: it declares its protocol revision as one constant, implements `server/discover`,
   holds no state between requests, adds no runtime dependency, and its acceptance test drives the wire it targets
   rather than a handshake the revision removed.
9. **The repository still passes everything**: type check, suite, build, package archive and import verification,
   installed package acceptance, installed workflow dogfood, both benchmarks, `measure:vacuity` at zero vacuous,
   documentation and structure guards, `git diff --check`.
10. **Every finding that stops work is recorded**, including a module that cannot come under the ceiling without
    breaking a contract, a primitive whose copies turn out to be deliberately different, and any place where this
    file's derived numbers fail to reproduce.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Validation primitives | `src/utils/schema-validation.ts` | extended, not replaced; it already owns this family and is already a dependency of the largest target |
| Artifact-family layout | `src/contracts/artifacts/` | new modules sit beside `context-bundle-contracts.ts` and `task-workspace-contracts.ts`, the layout already in use |
| Sidecar extraction precedent | `src/contracts/sidecar/sidecar-result-contracts.ts` | the sidecar surface was split once already; follow it rather than inventing a shape |
| Class measurement | `test/experiment/measure.ts` | the same instrument produces the after-numbers; independence from `src/` preserved and still asserted |
| Counter agreement | `test/experiment/arm-equivalence.test.ts` | already proves the instrument and the collector count identically, which is what lets criterion 1 and criterion 2 be checked with different tools |
| Judgement path | the sidecar command behind `judge:self` | the endpoint is a thin adapter over it; there is no second judgement |
| Single-file rule judgement | `src/runtime/write-gate/decision.ts`, `src/adapters/write-gate/facts.ts` | the endpoint's file check calls them and restates no threshold |
| Input-provenance guard | `test/guard/test-inputs-are-tracked.test.ts` | new tests inherit it; a fixture must be tracked to be read |

**Forbidden:** a second validation-primitive owner; a threshold or exemption moved to make a count pass; norm
semantics placed in an adapter; a runtime dependency; a second judgement path behind the endpoint; and any
module split whose only justification is the name count, with no cohesion account.

## New tests

- **Per consolidated primitive, a positive and a negative case**, including the exact rejection each contracts
  module relied on. This is the coverage `schema-validation.ts` does not currently have.
- **Per split module, its validators still reject what they rejected.** The contracts layer exists for strict
  closed validation, so the test that matters is the refusal path — unknown field, wrong type, missing required
  declaration — asserted per artifact family rather than once for the aggregate.
- **A class-regression test over this repository**, asserting the after-numbers against the baseline recorded in
  this file. It is the executable form of criterion 2, and it fails if a future split trades one class for
  another.
- **The unstable exemption**, with a fixture module that has no incoming edges and is therefore not reported, and
  one with a single incoming edge and a high outgoing share that is.
- **The scattered retirement**, asserted as absence: no shipped pack declares a name-equality scattering
  obligation, so the class cannot re-enter by being copied from a draft.
- **If the endpoint is built**: discovery, listing and calling, each with a valid and an invalid request; the
  declared revision asserted in the discovery result; statelessness asserted by serving two requests with no
  shared state; and the file check measured against its stated latency budget.

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package acceptance;
installed workflow dogfood; both benchmarks; `npm run judge:self`; `npm run measure:vacuity`; documentation and
structure guards; `git diff --check`.

Known artifact quirk, unchanged: the suite rewrites `generatedAt` under `test/fixtures/` and the benchmarks
rewrite `test/benchmark/`. Restore timestamp-only churn rather than committing it, and inspect any benchmark diff
that is **not** a timestamp.

Two checks are specific to this goal and both are run before and after, with their numbers recorded:
`npm run judge:self` — expected to go from three gaps and `partial` to zero and `proven` — and the instrument over
`src/`, expected to hold every class at or below its baseline. **The type check is not optional here**: the suite
transpiles without type checking, and a previous delivery passed 864 tests while carrying a type error.

## Documentation

- `STRUCTURE.md` — an ownership entry for every new module, and the primitive owner's widened responsibility.
  No dangling entry, no entry added after the second sibling exists.
- `docs/product-direction/decisions.md` — the three class dispositions as decisions with their numbers; the
  endpoint's authorisation and the gate triad's decline, each with what would reverse it.
- `docs/product-direction/assurance.md` — the before-and-after for every class, the consolidation's effect on the
  duplication counts, and the first `proven` self-verdict recorded as what it is: this repository passing its own
  nineteen obligations, on an instrument that agrees with its collector, not a claim about other codebases.
- `docs/product-direction/product-line.md` — Block 4's four classes with their dispositions beside their
  definitions.
- `docs/product-direction/orientation.md` — the next-step list, whose first two items this is.
- `docs/architecture/current-implementation-system-map.md` — the endpoint if it is built, because a new delivery
  surface is an implemented boundary; the contracts split only if a boundary changes, which it should not.
- `docs/product-direction/norm-language.md` — the scattered class's retirement and its redesign precondition,
  since that is a statement about what the grammar can and cannot express.
- `AGENTS.md` — only if a long-term repository-wide invariant changes. Expect not.

## Completion report

State: Done, Partial or Blocked; the actual commit identifier; `judge:self` before and after with the gap count
and obligation ids; every class's before-and-after count against the baseline in this file; the primitives
consolidated and any behavioural difference resolved between former copies; the modules created with their
owners; whether any guard had to be edited and why; the three dispositions with their numbers; whether the
endpoint was built and under which revision; validation commands and results; criteria met and not met; transient
failures and their investigation; push and remote continuous-integration status separately; and every remaining
open decision named as a decision rather than as a risk.
