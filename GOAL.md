# GOAL — Measure the Instrument Before Anything Else Trusts It

## Provenance of this file

Drafted by the Agent at the operator's instruction, then executed against. The operator holds the pen. Two
consequences bind: the Agent must not weaken a criterion to make its own work pass, and self-graded success is
not proof.

The previous contents set the retirement and the pack's promotion to single source. Both landed, in `9761fd3`
and `ba81cfe`. What they delivered is recorded below and removed from scope; what they left open is carried
forward unchanged.

Every number in this file was re-derived against the working tree at `ba81cfe`. Where a planning note and the
tree disagree, the derivation is here with the command that produced it, and one planning claim is retired as
false rather than scheduled.

## What the previous goal delivered

- **The retirement.** `src/` fell from 305 modules and 70,186 lines to 107 and 19,956; `test/` from 267 files
  to 105. `judge:self` went from fourteen proof gaps to three and from one dependency cycle to none.
- **The pack compiles to prose.** `src/engine/norm-prose-compiler.ts` is total over the obligation expression
  grammar, fails closed on what it cannot state, and reproduces the frozen three-arm arm B stimulus byte for
  byte. The experiment's prose is now sourced from it.
- **Spec-kit detection**, against the real paths — `.specify/memory/constitution.md` as evidence,
  `specs/<feature>/` for feature artifacts, nothing written under `.specify/`.
- **One continuous-integration format.** The static-analysis interchange output ships behind a flag, with the
  existing artifacts byte-identical when it is absent.

Four things from that goal remain open and are restated here rather than assumed: the two operator decisions,
the three surviving over-ceiling contract modules, and the second pipeline format.

## Objective

**Produce a false-positive rate per architectural class, and clear the four small debts the retirement
exposed.**

`assurance.md` §6 item 5 has carried this since the classes were built: *"Measure this project's own
false-positive rate — 63.1% is the field's base rate for architectural detection and this project has no
number. A gate that denies is more exposed than a linter that warns."* One data point exists, from
2026-08-21: a pure type module flagged as a hub, cause identified as a Python-idiomatic exemption list. One
observation is not a rate.

It was blocked on a clean baseline. The baseline now exists, and the instrument run over it is the reason this
is first rather than next.

## What the instrument says about this repository now

`measureWorkspace` over `src/`, thresholds unchanged and declared in one place:

| Class | Triggers | Threshold |
| --- | --- | --- |
| God module | **3** | more than 20 declared function-like names |
| Unstable dependencies | **12** | outgoing share above 0.8, at least 5 total edges |
| Hub-like dependencies | **0** | connected to more than half of all modules, imbalanced |
| Scattered functionality | **21** | one name declared in at least 3 modules |
| Dependency cycles | 0 | — |

Three facts make this the right moment.

**The instrument and the product agree exactly on the class that has a product obligation.** Its three God
modules are the three `judge:self` reports — `contracts/artifacts/artifact-contracts.ts` at 43 declared names,
`contracts/sidecar/sidecar-contracts.ts` at 27, `contracts/base/interface-contracts.ts` at 25. Independent
implementations, same answer. That agreement is what makes a hand verdict on those three transferable to the
product's own obligation.

**Two classes have never had a single trigger verified by hand.** Unstable dependencies and scattered
functionality were built, threshold-tested against synthetic fixtures, and then measured on workspaces too
small to fire them. Twelve and twenty-one triggers on a real codebase is the first population either has had.

**The scattered-functionality triggers look wrong in a way that is diagnostic rather than embarrassing.** The
top five are `fail` in 8 modules, `isObject` in 6, `parseArgs` in 5, `has` in 4, `isStringArray` in 3 — local
helper names, not one responsibility smeared across a system. The ported detector excludes `main`, `init`,
`setup` and `test` because those are the names every Python module legitimately declares; a TypeScript
codebase's equivalents are type guards, argument parsers and local failure helpers, and none of them are on
that list. That is a concrete hypothesis about *why* a class over-fires, and it is exactly what a measured rate
plus a stated exemption list is for. **It is not licence to widen the list until the count looks right**: the
previous calibration recorded, and did not widen, its first suspected false positive for that reason.

## Scope

### In scope

1. **A false-positive rate per class, this repository first.** All 36 triggers are inspectable without leaving
   the tree, and every one has a readable owner. Judge each: real violation, or false positive with a named
   cause.
2. **Then two or three external TypeScript repositories**, chosen by a rule recorded before they are read, not
   after. The rule: independently maintained, architecture discussed in its own documentation, no dependency on
   this project, and large enough that the classes can fire — the volume law says architectural smells appear
   with size, so a small repository proves nothing either way.
3. **An exemption-assumption list**, stated as inherited assumptions rather than as tuning. Every name and
   pattern the ported detector excludes, plus every one this measurement finds it should have excluded, with
   the evidence for each.
4. **The four small debts**, each independently landable:
   - the second pipeline format, so a platform that reads test-report XML gets a native rendering of the same
     gaps;
   - an **independent verdict recomputer, in test form.** The ledger already carries every input reference, so
     a second evaluator that reads only the ledger and reaches the same verdict turns "the verdict is
     verifiable" from a claim into a mechanism. `06-value-uplift.md` §V6 records it as the least
     pre-covered and most distinctive item on the norm-language list;
   - **the two matchers, decided.** `src/utils/glob-pattern.ts` and `src/utils/wildcard-matcher.ts` disagree on
     two measured inputs: `src/**` matches a bare `src` in the first and not the second, and `a**b` matches
     `axx/yyb` in the second and not the first. Both are verified present in the tree. The divergence is
     already written in `glob-pattern.ts`'s own header and tabulated in `assurance.md`, which means the work is
     not discovery — it is deciding, with a test either way;
   - **mutation testing on the expression evaluator**, whose operator matrix is small and closed, and the
     contracts layer's test ratio, which is **0.37** and the lowest in the tree.

### Out of scope, each for a reason

- **The protocol endpoint over the judgement.** Specified in full by the previous goal and still unauthorised.
  The decision it waits on is unchanged: `test/package/package-boundary.test.ts` asserts the archive declares no
  runtime dependency, so the endpoint is either written against the wire directly — newline-framed JSON-RPC over
  standard input and output, `server/discover`, `tools/list`, `tools/call`, the revision as one constant — or the
  operator authorises relaxing a pinned boundary. The recommendation remains the first. The current protocol
  revision is stateless, which is what makes the surface admissible against "invoked, not resident" at all.
  **Nothing here should be built on the assumption that this was approved.**
- **The gate tier's three-part repair.** Shell-wrapped patch parsing, the completion gate's multi-round loop,
  and a re-run of the gated arm bind together or not at all: repairing one ceiling and re-running would
  re-measure the other. Two facts are already on the record for whenever it is decided — the re-run is sized at
  **eight runs per arm**, not the six the preregistration froze, and the primary host should move to the one
  whose hook layer fires on named write tools, because this host's agent wraps every write in a shell command.
  D13 records why re-entrancy ownership stays with the host until the cheaper shape is priced against the
  durable-state one.
- **Splitting the three over-ceiling contract modules.** They are live, shipped, and the only thing between this
  repository and a proven verdict on its own norms. But this goal is about whether the instrument's verdicts are
  trustworthy, and splitting a module *because* a possibly-mis-calibrated counter fired is the exact inversion
  this measurement exists to prevent. **They are judged in step 1 like every other trigger.** If a hand verdict
  says all three are real, splitting them becomes the next goal with evidence behind it.
- **Widening any exemption list, or moving any threshold, before the rate is reported.** A threshold changed
  after seeing a count is not a measurement. If a change is proposed, both numbers are reported and the change is
  labelled a hypothesis for the next run.
- **A fifth class.** Improper API usage still needs call-site facts, and the four that exist have never been
  measured for precision. Adding a fifth unmeasured counter would make the problem larger, not smaller.

### One planning claim retired rather than scheduled

A note in the follow-up list recorded that the `dev` script still points at a retired check-run path. It does
not. Every `src/`-, `test/`- and `scripts/`-rooted target in `package.json` resolves, `dev` included —
`src/adapters/pi-shadow/check/check-run.ts` is present at 7,387 bytes. Verified by walking every script value
against the filesystem. The item is dropped, and the check that produced the answer is worth keeping as a guard
rather than as a one-off.

## Success criteria

1. **A rate per class, with its denominator.** Not one aggregate number: four classes have different failure
   modes and the field's 63.1% base rate is not a per-class prediction. A class with zero triggers is reported
   as "no population", never as "no false positives".
2. **Every trigger has a written verdict and a named cause.** Real violation, or false positive because of a
   stated mechanism. A trigger judged without a mechanism is not judged; it is deferred, and deferred is a
   reportable outcome.
3. **The verdicts on the three God modules are transferable to the product.** The instrument and the collector
   agree on those three today, and the existing counter-agreement test proves the agreement rather than assuming
   it. If a hand verdict finds one of the three is a false positive, that is a finding about the *product's*
   obligation and it goes on the record next to the obligation, not only in the report.
4. **The external repositories are chosen by a recorded rule and named before they are measured**, with their
   commit identifiers, so the numbers can be recomputed. A repository dropped after being read is reported with
   the reason.
5. **The exemption assumptions are enumerated**, inherited ones and newly identified ones separately, each with
   evidence. The scattered-functionality hypothesis above is a hypothesis until the verdicts support it.
6. **No threshold and no exemption list moved before the rate was reported.** If either moves afterwards, both
   numbers appear and the change is labelled.
7. **The instrument's independence holds.** `measure.ts` imports nothing from `src/`, and the existing guard
   passes unchanged. Independence is what makes the God-module agreement meaningful; folding the instrument into
   the collector would destroy the measurement while making the code tidier.
8. **The four debts each land with a test, or are reported as not landed.** For the matchers specifically, a
   decision either way needs a test that pins the chosen semantics on both of the two divergent inputs — and if
   the two owners are kept apart deliberately, a guard that fails when they are unified by accident.
9. **The mutation score is a recorded baseline, not a target.** A first number with the operator matrix it
   covers. Surviving mutants are listed; killing them is the next goal's work if it is anyone's.
10. **The repository still passes everything**: type check, suite, build, package archive and import
    verification, installed package acceptance, installed workflow dogfood, both benchmarks, `judge:self`,
    `measure:vacuity` at zero vacuous, documentation and structure guards, `git diff --check`.
11. **Every finding that stops work is recorded**, including a class that cannot be judged without call-site
    facts, an external repository that will not build, and any place where this file's derived numbers fail to
    reproduce.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| The four class counters and their thresholds | `test/experiment/measure.ts` | run as-is; independence from `src/` preserved and still asserted |
| Counter agreement with the product | `test/experiment/arm-equivalence.test.ts` | already proves the instrument and `declaredFunctionNames` count identically; it is what makes a God-module verdict transferable |
| Threshold provenance | the ported detector's configuration, cited in `measure.ts` | the exemption list is read from there and reported, not re-invented |
| Gap summary shape | the open-obligations summary builder | the second pipeline format is a projection of it, exactly as the first one is; no second evaluation |
| Verdict inputs for the recomputer | `ledger.json` | the recomputer reads only the ledger, which is the point: if it needs anything else, the ledger is not self-sufficient and that is the finding |
| Pattern semantics | `src/utils/glob-pattern.ts` header and the `assurance.md` table | the divergence is documented with its two inputs; the work is the decision and its test |
| Expression operator matrix | `src/contracts/proof/obligation-expression.ts` | the closed union is the mutation matrix; it does not need generating |
| Script-target verification | the walk that retired the `dev`-script claim | becomes a guard so a script pointing at a removed module fails a test rather than a reader |

**Forbidden:** a second measurement implementation; importing anything from `src/` into `measure.ts`; a
threshold or exemption list tuned to change a count; a second judgement path behind the new pipeline format; a
recomputer that reads the workspace instead of the ledger; and unifying the two matchers without a test pinning
which semantics won.

## New tests

- **The script-target guard**: every `src/`, `test/` and `scripts/` path named in `package.json` resolves. This
  is the check that retired one planning claim; as a test it retires the whole class.
- **Matcher semantics, both inputs, whichever way the decision goes**: `src/**` against a bare `src`, and `a**b`
  against `axx/yyb`. If the owners stay separate, a guard asserting they are *expected* to differ on exactly
  those inputs, so an accidental unification fails.
- **The independent recomputer**, reading only `ledger.json` and reaching the same verdict on the existing
  fixtures. Plus its negative: a ledger with one input reference altered must not reach the same verdict.
- **The second pipeline format** validated against its published schema, with the existing artifacts asserted
  byte-identical when it is not requested.
- **Mutation runs on the expression evaluator** recorded as a baseline with the surviving mutants listed.
- **Contracts-layer additions** aimed at the strict closed validation that layer exists for — unknown field
  rejection, and the parse-time refusal of each declaration a term requires. Ratio is the symptom; the closed
  validators are the subject.

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package acceptance;
installed workflow dogfood; both benchmarks; `npm run judge:self`; `npm run measure:vacuity`; documentation and
structure guards; `git diff --check`.

Known artifact quirk, unchanged: the suite rewrites `generatedAt` under `test/fixtures/` and the benchmarks
rewrite `test/benchmark/`. Restore timestamp-only churn rather than committing it, and inspect any benchmark diff
that is **not** a timestamp.

Specific to this task: `judge:self` before and after, with the gap count and failing obligation ids recorded both
times. It is expected to stay at three gaps and zero cycles. A measurement task that moves the repository's own
verdict has changed something it was not asked to change.

## Documentation

- `docs/product-direction/assurance.md` — §6 item 5's outcome: the per-class rates with their denominators, the
  exemption assumptions, and the transferable verdict on the three God modules. A new subsection for the
  measurement whatever it shows, including "the class could not be judged" if that is the answer.
- `docs/product-direction/decisions.md` — a decision for the matcher divergence, recording which semantics won
  and what it changed; and a decision for any threshold or exemption change, with both numbers.
- `docs/product-direction/product-line.md` — Block 4's classes, now with a precision number beside each rather
  than only a definition.
- `docs/product-direction/orientation.md` — the next-step list, whose first item this is.
- `STRUCTURE.md` — the recomputer's and the new format's owners, and any ceiling a new directory needs before its
  second file exists.
- `docs/architecture/current-implementation-system-map.md` — only if an implemented boundary changes. The
  recomputer is test-form, so expect not.
- `AGENTS.md` — only if a long-term repository-wide invariant changes. Expect not.

## Completion report

State: Done, Partial or Blocked; the actual commit identifier; the per-class false-positive rate with its
denominator and the verdict on every trigger; the external repositories with commit identifiers and the rule that
selected them; the exemption assumptions, inherited and newly found, separately; whether any verdict transfers to
a product obligation and what was recorded next to it; which of the four debts landed and which did not; the
mutation baseline with surviving mutants; `judge:self` before and after; validation commands and results; criteria
met and not met; transient failures and their investigation; push and remote continuous-integration status
separately; and every open decision named as a decision rather than as a risk.
