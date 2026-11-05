# Norm Language

This is the technical constraint that decides whether the project's name is true. Everything else in
the product line is wiring or subtraction; this is the one place real design is required.

## The current ceiling

*Superseded by Block 3 for obligations and applicability; kept because the measurement is what
produced the requirements list below.*

A norm pack before Block 3 was not a declaration language. It was a configuration file that selected
among closure rules compiled into TypeScript.

An obligation template had exactly seven fields:

```json
{
  "id": "final_answer_exists",
  "title": "Host produced a final answer",
  "severity": "blocking",
  "requiredWhen": "always",
  "requiredEvidence": ["final_answer"],
  "closureId": "final_answer_exists",
  "requiredAuthority": "A4"
}
```

- `closureId` named a rule that existed only as a compiled branch.
- `requiredEvidence` was a presence list.
- `requiredWhen` was a fixed enumeration of seven literals matched in
  `src/engine/proof/norm-engine.ts` — including `task.goal includes package.json scripts`, a single
  software scenario compiled into the evaluation core.

The consequence measured in [`current-state-audit.md`](current-state-audit.md): the two non-software
packs contained no domain semantics, because none was expressible. Every genuinely new rule cost a
TypeScript change, a new enum branch, and new tests. Domain count therefore multiplied engineering
cost linearly, which is exactly the stall the project had been worried about.

## The split that resolves it

Separate **parsing** from **asserting**.

| Layer | Owner | Language | Grows with |
| --- | --- | --- | --- |
| Evidence adapters — turn raw evidence into structured facts and establish their authority | `src/engine`, collectors in `src/adapters` | TypeScript | evidence *formats* |
| Obligations — assert over those facts | norm packs | declarative | *domains* |

This is the shape the comparable engines converged on. Conftest supports roughly twenty input
formats as parsers in code and ships **zero** bundled policies — every rule is authored by the user.
dbt ships exactly four built-in generic tests and expects parameterized, reusable rules to dominate
real usage, treating one-off bespoke assertions as a smell.

Under this split, a new domain needs new adapters only when it introduces a genuinely new evidence
*format*. Adding rules over formats that already parse is authoring.

**Block 3 sharpened where the line falls.** Asking *what a file contains* turned out to be a
collection question rather than an assertion question. A file-set entry declares `contains`, a
literal substring, and the collector narrows the set before any obligation sees it; the obligation
receives a path list it can count, quantify over, or join. The alternative — a content-matching term
in the expression grammar — would have put file reading inside the rule language, which is precisely
what D9 exists to prevent. The rule of thumb the block produced: **if answering it requires opening a
file, it belongs in the manifest.**

## What must become expressible

Derived from two concrete sources: the invariants this repository already enforces by regular
expression in `test/guard/` and `test/docs/`, and the domain norms recorded in `docs/research/`.

Per-item status after Block 3 is tabulated under [Migration](#what-block-3-delivered); the list below
is the requirement, not the state.

1. **Conditional applicability.** Replace the seven-literal enum with an expression over declared
   task and run facts.
2. **Predicates over evidence facts.** Presence, equality, pattern, numeric threshold, count.
3. **Collection quantifiers.** For-each over items in an evidence set: *every figure declares source
   columns and filters*; *every physical quantity declares a unit*.
4. **Cross-evidence relations.** Join between two evidence sets: *every core claim has a citation*;
   *every changed public interface has a corresponding contract change*.
5. **Ordering relations.** *A failing test exists before the fix.*
6. **Conditional coupling.** *If evidence A changed, evidence B must also have changed.*
7. **Profile composition.** A core profile plus a domain profile plus a task profile, layered, with
   deterministic conflict resolution.

Items 3 and 4 are now expressible. Items 5 and 6 remain out of reach for the same reason as each
other, which was not obvious before attempting them: both need a fact about *change over time*, and
the evidence manifest declares only what a workspace contains now. Item 7 is what `docs/research/`
assumed from the start and was never built.

### Additional requirements from architectural obligations

The obligation classes in [`product-line.md`](product-line.md) Block 4 add requirements the list above
does not cover, because they assert over a *graph* rather than over a flat evidence set:

8. **Reachability and direction over a dependency graph.** *No module in `runtime` may reach a module
   in `adapters`.* Requires transitive closure with a bound, and cycle detection. This is the class
   architecture fitness function tools already prove is decidable — ArchUnit over JVM bytecode,
   dependency-cruiser over JS/TS module graphs — so the risk here is expressiveness, not feasibility.
9. **Aggregate thresholds over a set.** *No directory exceeds its declared file ceiling.* Counting
   with a declared bound, which is the crude proxy for the r=0.94 volume relationship.
10. **Cohesion predicates over a group.** *Files in one module share referenced symbols above a
    threshold.* This is the **modular mirage** detector and the genuinely uncertain one — it needs a
    numeric cohesion measure computed by an adapter and asserted declaratively, and the measure itself
    is a research question rather than a known quantity.
11. **Existence of a corresponding artifact.** *A new durable mutation has replay, conflict, and
    uncertainty cases.* A join between a change set and a test inventory — item 4 generalized.

### Measured requirements from authoring this repository's norm pack

Block 1 authored `norm-packs/repository-engineering-v0` and judged this repository with it. The pack
runs and discriminates — a missing required file flips the verdict to `not_proven` and exit 2 — but
it reaches only the presence layer. What it could not express, established by attempting it rather
than by anticipating it:

| Repository rule, as enforced today by hand | Why the format could not carry it | Block 3 |
| --- | --- | --- |
| `test/guard`: no file under `src/runtime` imports from `src/adapters` | needs a predicate over the *contents* of a matched file set; evidence is one pointer, and a file-set pointer carries only the path listing | **expressible.** The manifest narrows the set by content; the obligation counts it |
| `STRUCTURE.md`: `src/core` holds at most 9 files | needs a count with a declared bound; there is no threshold predicate | **expressible.** `count(core_sources) <= 9` |
| `AGENTS.md`: new filenames must avoid the forbidden token list | needs a pattern predicate over each member of a set | **expressible.** `none` with a bounded glob |
| `AGENTS.md`: a durable mutation requires replay, conflict, and uncertainty coverage | needs a join between a change set and a test inventory | **expressible** as a shape; no pack asserts it, because no manifest declares a change set |
| `test/guard`: central Supervisor files must not import `node:fs` | needs a content predicate on a named file | **expressible.** Same content filter |

Two further constraints surfaced that were not in the list above, and both are format-level rather
than expressiveness-level:

16. **Severity is not a usable axis.** ~~`severity` validates to the single literal `blocking`.~~
    **Resolved in Block 2.** The tier is `blocking` or `advisory`; a run whose blocking obligations
    all hold but which carries open advisory obligations is `partial`, and `partial` does not block.
    The kernel already carried the `partial` branch, so the fix was the profile parser plus the two
    places that treated any non-proven status as blocking.
17. **`type` is decorative.** ~~Evaluation dispatches on `closureId` alone.~~ **Resolved in Block 2
    by removal.** `closureId` was already the sole dispatch key, and `type` had four owners while
    being read by none, so it advertised domain semantics that did not exist.

One requirement was attempted and withdrawn, which is worth recording because the reasoning is the
useful part:

18. **"A blocking obligation may not rest on A3 or A4 evidence" cannot be stated yet.** Drafted as a
    format rule in Block 2 and withdrawn: it breaks `software-completion-v0`, which blocks on A4 for
    `final_answer_exists`. That pack is right and the rule was wrong. `AGENTS.md` forbids A3/A4 from
    *replacing* A0/A1 for a blocking obligation, which is narrower than forbidding them, and README
    states an A4 claim can prove that a host answered while proving nothing about completion.
    Separating "the claim artifact exists" from "the work is done" is not expressible in this format,
    so the correct rule cannot be written. Stating it wrongly is worse than leaving it unstated.

19. **Authority is established by the collector, not the manifest.** The evidence collector reports
    `authorities` per fact, derived from the declared source kind (`file` and `file-set` both read
    deterministically and yield A0). A manifest cannot declare authority: that would let the party
    being judged raise the trust level of its own evidence.

    **Block 3 carried it through to evaluation.** An obligation may write
    `authority(x) <= "A1"`, comparison is by trust rank rather than lexically, and the collected
    authorities reach the evaluator through the CLI, `runSidecarCheck`, and `runCheckFlow`. There is
    no term that *sets* authority, so a pack can require a level and can never assert its own
    evidence into one.

    Two gaps remain. Pre-built pointers carry no authority at all — an obligation asserting over
    authority does not hold for them, rather than defaulting to something — which is correct but
    means the term is only usable on the collected path. And `buildCompiledEvidenceList` still infers
    an authority by evidence *name* for the verdict's evidence list, which is the legacy inference
    this requirement wanted replaced. The obligation path no longer consults it; the verdict summary
    still does.

The generic `evidence_presence_only` closure is what made the pack possible at all. It is the only
closure in the registry that is not bound to one domain's vocabulary, and it was the seed the
declarative form grew from — `{ "kind": "present" }` is that closure with the compiled branch removed.

### Additional requirements from the v1 salvage

Extracted from 707 assertion titles before the v1 subsystem was removed; derivation in
[`salvaged-obligations.md`](salvaged-obligations.md).

12. **Authority-class predicates.** An obligation must reference the authority level of the fact it
    reads, and a blocking obligation over A3/A4 evidence must be a **format error** rather than a
    convention. Listed above as a hard constraint; the salvage confirms it is load-bearing.
13. **Typed failure causes.** A read failure is a value with a distinguishable cause — missing,
    unreadable, denied, oversized, invalid, stale, unsupported — that an obligation can branch on. Not a boolean.
    **Delivered in Block 3** as the `failed` term, which optionally names the causes it accepts.
14. **Escalation on failure.** An obligation must be able to state that failed evidence requires
    *stronger* substitute evidence, not weaker.
15. **Independent audit recomputation.** An obligation result should be recomputable from its inputs by
    a separate path, so a verdict can be checked rather than trusted. This is the least covered by
    existing fitness-function prior art and the most distinctive.

## Hard constraints

These are not negotiable and are inherited from `AGENTS.md`:

- **Norm packs must not perform filesystem access or command execution.** All reading stays in the
  engine, through bounded, contained, authority-preserving readers. An obligation may state what
  must be true; it may never fetch.
- **Evaluation must terminate.** No unbounded recursion, no general loops. The language is a
  predicate language, not a programming language.
- **Strict closed validation.** Unknown fields rejected. No dynamic rule construction.
- **Failed reads stay attributable.** Missing, unreadable, denied, oversized, invalid, stale, or unsupported
  evidence becomes a proof gap and is never silently coerced.
- **Authority levels survive into the language.** An obligation declares the authority it requires,
  and the collector establishes what a fact actually carries. An obligation may require an authority
  level; it may never assert its own evidence into a higher one. The stronger rule — that A3/A4 may
  not carry blocking severity — is false as stated and is not enforced; see requirement 18.
- **Determinism and replay.** Same pack plus same evidence yields the same verdict, byte for byte.

## Open decision: own grammar, or embed an existing one

This decision is deliberately left open here rather than pre-empted, because it is load-bearing and
should be made against the requirements list produced by Block 1's self-application attempt, not
before it.

**Own closed grammar** — a fixed set of predicates and quantifiers defined in `src/contracts`.
Advantages: the no-I/O and termination constraints are structural rather than policed; authority
tagging flows through evaluation natively; validation stays strict and closed; no dependency.
Disadvantage: the project owns a language, including its errors, documentation, and evolution.

**Embed an existing policy language** — a non-Turing-complete expression language, or a policy
engine. Advantage, and the record supports it: Conftest did not build a new policy language, it
wrapped an existing engine in a better form factor, and the adoption value it added was packaging
rather than evaluator novelty. Disadvantage: the evidence-reading boundary is the invariant that
matters most here, and an embedded general language wants to reach for data itself, which is exactly
the boundary that must not be crossed casually. Authority tagging would have to be enforced outside
the language rather than by it.

**Decided in Block 3: own closed grammar.** Recorded as D9 in [`decisions.md`](decisions.md).

The requirements list settled it. Nothing in items 1–19 needs general computation; what they need is
a richer *predicate* set — quantifiers over a collected set, thresholds, joins between two sets, and
branching on a typed read failure. Every one of those is a bounded operation over facts the engine
already holds.

Three constraints an embedded engine would have made harder rather than easier:

- **No-I/O has to be structural.** A general policy language wants to reach for data. Making a rule
  unable to fetch is a property of the grammar here, not a sandbox to police.
- **Authority must flow through evaluation.** The collector establishes it; an obligation may require
  it and may never raise it. A general evaluator would need that enforced outside the language, which
  is exactly the "no adapter may gain proof authority indirectly" boundary in `AGENTS.md`.
- **Cost must be predictable.** Block 5's per-write gate has a wall-clock budget. A fixed predicate
  set has a cost you can reason about; a general evaluator does not.

The counter-evidence stands and is worth restating so this is not read as dismissal: Conftest gained
adoption by *packaging* an existing engine rather than inventing one. That lesson applies to the
delivery surface — the judge command, the hook, the CI step — and it has already been followed there.
It does not apply to the evaluator, where the binding constraint is a boundary the existing engines
do not enforce.

Reversal condition: a required obligation class that genuinely needs general computation rather than
a richer predicate. Record it against this decision if it appears.

## Migration

The old format is a strict subset of the target, so migration did not require a break.

- `requiredWhen`'s six structural literals are still accepted and translate mechanically to their
  expression form at the profile parse boundary. The seventh,
  `task.goal includes package.json scripts`, was **removed rather than translated**: it matched prose
  in the goal, so wording a task differently changed which norms applied. Its one obligation, its
  closure, its registry evidence entry, and its tests went with it.
- `closureId` remains valid and is the compatibility path for rules not yet expressible
  declaratively. A template declares `closureId` or `expression`, never both and never neither.
- New obligations are authored declaratively from the start.
- A compiled closure is removed only once an equivalent declarative form passes the same tests.

The retirement condition for this block is stated in [`product-line.md`](product-line.md): a rule
that previously required editing `src/engine/proof/norm-engine.ts` can be added by writing a norm
pack file, with the engine unchanged. **Met.** The five obligations added to
`repository-engineering-v0` in Block 3 — a file ceiling, two layer-direction rules, a filename
discipline rule, and an authority requirement — changed no engine file.

### What Block 3 delivered

| Requirement | Status |
| --- | --- |
| 1 — conditional applicability | **done.** An expression over declared task facts. The enum branch in `norm-engine.ts` is gone |
| 2 — predicates over evidence facts | **done.** Presence, equality, thresholds, counts |
| 3 — collection quantifiers | **done.** `every` and `none` over a set, with a bounded glob |
| 4 — cross-evidence relations | **done.** `everyHasCounterpart` joins two sets through a rename |
| 9 — aggregate thresholds | **done.** `count` with a declared bound |
| 12 — authority-class predicates | **done** as *requiring* an authority; the format-error half stays withdrawn per requirement 18 |
| 13 — typed failure causes | **done.** `failed` branches on missing, unreadable, denied, oversized, invalid, stale, unsupported |
| 5, 6 — ordering and conditional coupling | **not done.** Both need a fact the collector does not produce: a before/after ordering, and a change signal per evidence |
| 7 — profile composition | **not done.** Still one profile per run |
| 8 — reachability over a graph | **done in Block 4.** `noDependency` over a collected module graph, with `reachable` for transitive paths, and `acyclic` for cycles. Edges are declared, not resolved |
| 10 — cohesion predicates | **partly done.** The delegation half shipped 2026-08-23 as `groupSizeUnder` over a `module-functions` source: a per-module ceiling on declared function-like names. The two cohesion proxies D4 stages — instability and scattered functionality — are still not built, because the calibration could not measure their base rate at six or seven modules. See below and D4 |
| 11 — corresponding artifact | **expressible, unused.** `everyHasCounterpart` covers the shape; no pack asserts it yet |
| 14 — escalation on failure | **not done.** Expressible as `any` over a stronger substitute, but nothing declares substitutes |
| 15 — independent audit recomputation | **not done.** The most distinctive and least covered by prior art |
| 16 — record projection of a structured document | **done in Block 7.** `record-projection` source kind in evidence manifest projects declared fields into a canonical JSON array |
| 17 — a record's declared evidence references, resolved against the run | **done in Block 7.** `everyReferenceResolves` term over a record set, with explicit `onEmpty`, structural attribution, and cross-record joins |

### Requirement 17, and why the review domains are still compiled

This requirement was found by measurement rather than design, and it reframes what breadth costs.

Four domains exist in `norm-packs/`. Only `repository-engineering-v0` uses expressions; 32 of the 49
obligations across the six packs still name a `closureId`, and
`src/engine/proof/closures/paper-writing-review.ts` is 16.6 KB of engine TypeScript for seven
obligations. The obvious diagnosis — "the grammar cannot read a field" — is true and is **not** the
reason those rules are compiled. Requirement 16 above would fix field reading with a collector
projection and no new expression at all.

The actual obstacle is `bindClaimsToEvidence`. Nearly every record-level obligation in both review packs
decides a claim's status by taking the evidence identities *the claim itself declares* and asking whether
those are present in the run:

```
claim.requiredEvidenceIds  →  isEvidencePresent(inputs, id)  →  bindingStatus
```

That is a join between a record's contents and the run's evidence map, and the grammar has no term for
it. A collector projection cannot precompute it either: deciding which of a claim's references count as
support is the rule, and moving it into the collector is exactly the leak the format/rule split exists
to prevent.

**So it is one missing predicate, not thirteen unexpressible rules.** A term meaning "for every member
of this record set, the evidence identities it declares are present" would make most of the thirteen
expressible in one move, because they differ in *which* records they select — causal, novelty, major —
and agree on what they then require.

Two consequences follow, and they are the direction correction:

- Breadth is not gated on the grammar being richer in general. It is gated on this one term plus a
  record projection. Sizing the next block against those two is very different from sizing it against
  "make thirteen rules expressible".
- These obligations also emit **claim bindings** — per-record proof accounting that `ledger.json`,
  `context-bundle.json`, and `nextActionRequest.requestedClaimIds` all consume, and that per-case
  fixtures assert by claim identity. An expression returns `{ satisfied, consultedEvidenceIds, reason? }`
  and offending members are flattened into prose, capped at five. So the term above is necessary and not
  sufficient: a declarative obligation over a set must also be able to attribute its failure to the
  members that caused it, in structured form. Migrating a rule by dropping its attribution would trade a
  real proof artifact for a shorter pack, and the fixtures exist so that trade cannot be made quietly.


**The hypothesis held, with one qualification.** Every rule this repository enforces by hand that was
attempted proved expressible without granting norm packs I/O — but only because the *collector* gained
a content filter. A file-set entry may now declare `contains`, a literal substring, and the collector
narrows the set to matching files before the obligation ever sees it. The obligation still receives
only a path list.

That split is the load-bearing part and is worth stating plainly: **asking what a file contains is a
collection question, not an assertion question.** Putting it in the manifest keeps reading on the
adapter side of the boundary `AGENTS.md` draws, and keeps the no-I/O invariant structural rather than
policed. The alternative — a `contentMatches` term in the expression grammar — would have put file
reading inside the rule language, which is the one thing D9 exists to prevent.

The qualification is that a content filter is a substring test, not a parser. It answers "does this
file mention `adapters/`", not "does this file import from the adapters layer". For this repository
the two coincide exactly — zero false positives measured across `src/runtime` — but a pack in another
repository could get a comment or a string literal. Requirement 8's real form needs a parsed
dependency graph, which is Block 4's work.

### What Block 4 delivered

Requirement 8, in all three of its forms, over a new evidence source kind rather than a new way for
rules to read files.

A `module-graph` manifest entry collects the directed import graph of a matched module set; the
collected content is an edge list, one `from -> to` per line. Two terms assert over it:
`noDependency`, with an optional `reachable` flag for transitive paths, and `acyclic`. Five of
`STRUCTURE.md`'s eight declared layer rules are now obligations in
`norm-packs/repository-engineering-v0`, and the regular expression in `test/guard` that asserted the
same rule was retired rather than kept alongside them.

**Reachability is measurably more than the content filter.** On this repository's own graph, a direct
check finds one edge from `src/engine` into `src/legacy`; the reachable form finds two, the extra
being a real two-hop path through `src/engine/index.ts`. That difference is the whole reason the graph
exists — a substring search cannot follow a path.

The measurement is kept as recorded. Its subject is not: `src/legacy` was retired on 2026-08-16 and the
two obligations over it went with it, so the edge no longer exists to be counted.

**The graph found something this repository did not know.** Six dependency cycles, including
`claim-binding -> evidence-helpers -> proof/proof-inputs -> claim-binding` inside `src/core`. The
cycle obligation is advisory rather than blocking, which is what the Block 2 severity tier is for: a
finding that is real, that nobody had seen, and that should not stop a run on the day it is first
reported.

**Edges are declared, not resolved**, and this is the honest limit. The collector scans static
`import` and `export ... from` specifiers; a path alias or a dynamic import produces no edge. That is
sound for rules about the direction an author wrote — the direction an author can act on — and it
would leave holes in a workspace built on aliases. A resolver would be more faithful and would put a
module resolution algorithm inside the evidence path, where every fact must stay attributable and
reproducible; that trade is recorded rather than assumed, and reverses if an obligation needs
resolved edges.

**Type-only imports count as edges.** They vanish at runtime, so this reports cycles a
runtime-oriented tool would not. Under D1 the claim is change cost rather than runtime failure, and a
cycle among three type declarations still makes each expensive to change — so counting them is
deliberate, not an oversight.


### What Block 7 delivered

Requirements 16 and 17, and the complete migration of the two review norm packs off compiled TypeScript closures.

1. **Record projection (requirement 16):** A new `record-projection` manifest source kind reads a structured
   JSON document, navigates to a records array (or root array), and projects only declared fields into a
   canonical JSON array, strictly bounded by record count (1024) and file size, with typed failure causes
   (`missing`, `unreadable`, `invalid`, `oversized`, `denied`).

   **It is not the path the migrated obligations take, and that is worth stating plainly rather than
   leaving to be discovered.** A collector projection can only apply where evidence arrives through an
   evidence manifest. The review domains' evidence arrives as pointers — the benchmark and the sidecar
   input supply them directly — so there is no collector step to project in. Those obligations therefore
   read the document through the engine's bounded reader, which `AGENTS.md` sanctions: "All reading stays
   in the engine, through bounded, contained, authority-preserving readers."

   The two navigate through **one shared owner**, `navigateToRecords`, so a document cannot yield records
   on one path and a failure on the other. Before that they disagreed: the collector walked a dotted path
   and the expression read a single field. The manifest source kind is currently exercised by its tests and
   is available to a workspace that declares one; that it has no pack using it today is a fact about the
   review domains' evidence flow, not a claim that it is unnecessary.
2. **The record-evidence join (requirement 17):** One new term, `everyReferenceResolves`, asserts that every
   record in a record set has its declared evidence references present in the run.

   **Every domain name the term needs is declared by the pack, not known by the engine.** The first
   implementation held a domain's vocabulary inside `evaluate.ts`: it guessed the records location by trying
   `claims`, then `citations`, then `records`; it read `supportStatus` and fell back to `status`; it gated an
   alternative on `limitationRequired`; it named `source_snippets` as the evidence to request; and it wrote
   prose about "the claim map". The closure files were deleted while the rules they held moved one file
   over, which is not what the retirement condition asks for. `recordsPath`, `statusField`,
   `alternateWhenField`, `requestOnMissing` and `emitClaimBindings` are the declarations that replaced
   those guesses, and `allowedStatuses` without `statusField` is now rejected at parse time so the engine
   cannot be asked to guess again.
   - **Three semantics as decided:**
     - *Empty domain:* Declared explicitly per obligation via `onEmpty: "satisfied" | "unsatisfied"`; omitted `onEmpty` is rejected at parse time.
     - *Explicit domain:* The record set is addressed by evidence ID, and where the records sit inside that
       document is declared as `recordsPath`. Nothing is inferred from the expression's shape.
     - *Negation rejected:* `not` wrapping `everyReferenceResolves` is rejected at parse time with a message naming the rewrite.
   - **Attribution as the decision:** Offending records are identified directly during the join (anti-join). The result contract carries `offendingMembers` with record ID and missing references, preserved into `ledger.json` and `context-bundle.json`.
3. **Thirteen review obligations migrated:** Six in `data-analysis-review-v0` and seven in `paper-writing-review-v0`. The two closure files (`data-analysis-review.ts` and `paper-writing-review.ts`, ~23.4 KB) were deleted.
4. **Module graph soundness:** Unresolvable specifiers (dynamic imports, path aliases, missing/escaping relative paths) are recorded in `buildModuleGraph` and formatted into `source_module_graph`. An obligation `source_graph_has_no_unresolved_specifiers` in `repository-engineering-v0` asserts completeness.

### `groupSizeUnder`, and why a per-module ceiling needed a term of its own

Added 2026-08-23, after the calibration measured a non-zero base rate for responsibility centralisation: one
generated module reached 39 declared function-like names and then 61 as the codebase grew, against a ported
ceiling of twenty, while its file count never moved.

**An existing term could not express it.** `count` reads how many members a collected set has and `compare`
bounds that number, so together they bound a *set*. This rule bounds every *group inside* a set independently:
twenty per module, not twenty in total. Nothing in the grammar grouped members before counting them, and
adding a grouping argument to `count` would have made a value term carry a quantifier. So the requirement is
requirement 10's shape after all — a numeric measure — but the number is a group size the collector can hand
over rather than a metric the engine computes.

**The collector supplies the grouping, the term supplies the bound.** A `module-functions` source emits one
`module -> name` line per declared name, at authority A0 like every other collected fact. `groupSizeUnder`
splits each line at its last separator, counts the names per module, and reports every module over the
ceiling as a structured offending member. The engine never reads a file to do it.

Three properties are deliberate:

- **`ceiling` must be a positive integer**, rejected at parse time otherwise, so a pack cannot declare a
  ceiling of zero and turn the rule into "no module may declare anything".
- **`onEmpty` is required**, as D10 requires of every quantifier. The repository pack declares
  `"unsatisfied"`: an empty listing means no module was scanned, which is the vacuous pass `normproof init`
  already refuses to write.
- **The scan is masked.** Comment and string contents are blanked before names are counted, because a name
  written in a comment is not a declaration. The calibration instrument omitted that masking at first and read
  one contracts module as declaring 23 names where it declares 3 — an over-count invents a violation, which is
  the direction that matters for a rule that denies writes.

**What it does not do.** It counts declared names, not responsibilities. A module of twenty tiny accessors and
a module of twenty subsystems score the same, and a module that hides forty responsibilities behind nineteen
names scores clean. The obligation is advisory in the repository pack for a related reason: it names 13
modules here on the day it shipped, and a true finding discovered on day one should not block the run that
found it — the same tier decision the cycle rule received.


### `baseline`, and why an authored threshold cannot state a bound the repository chose

Added 2026-09-19, after three weeks of real-project use. The operator's report named the product's weakness
directly — obligations are "写死的标准（像是不能超过 20 个模块）" — and investigation confirmed it was a
language limit rather than a generator oversight.

**`groupSizeUnder.ceiling` was the only threshold position in the grammar, and it accepted a `number`
literal.** The five value terms could not read prior state, so no pack could state *no new cycle*, *not worse
than last time*, *no dependency that did not exist*, or *no more than you already have*. The literal twenty
was not a decision anyone defended; it was the only expressible answer.

**The term.** `{ kind: "baseline", evidenceId, field }` resolves by reading a declared evidence entry and
extracting one of a closed set of documented numeric fields. `groupSizeUnder.ceiling` accepts
`number | { kind: "baseline", evidenceId }`, so the bound a per-module ceiling compares against can be the
number accepted for that module path. New paths read the baseline's explicit seed (initially 20).

Four properties are deliberate, and each is a constraint the project already holds itself to:

- **Evidence-bound, never ambient.** The term names an `evidenceId`, so a pack cannot read state the manifest
  did not declare. The existing rule that an expression reads only its declared `requiredEvidence` covers it,
  and `evidenceSourceAuthority` maps the new source kind to A0 like every other collector output.
- **`field` is a closed lookup.** A pack names one of the documented fields, never a path or a query. An
  obligation can read a recorded quantity; it cannot compute one, which keeps evaluation total and bounded.
- **Absence is a typed failure, never a zero.** A workspace with no accepted baseline yields a pointer whose
  error cause is `missing`, and a `failed` expression branches on it. Reading absence as 0 would fail every
  module and reading it as a pass would make the obligation decorative; neither is what the pack asked for.
  This is the same discipline that forbids a failed read from becoming an empty set.
- **A recorded zero is an effective module ceiling.** A module accepted with zero names fails if it later
  declares a name. Literal ceilings remain positive integers, preserving existing pack validation.

**Why it stays deterministic, which is the part that had to be argued.** A baseline makes judgement stateful
across runs in the ordinary sense: the same code can pass today and fail tomorrow because someone accepted a
new baseline. That is admissible only because the state is an explicit, committed, reviewable file that forms
part of the declared evidence set. `AGENTS.md:149` requires the same pack over the same **evidence** to yield
the same verdict byte for byte; the baseline *is* evidence, so the requirement holds, and
`test/guard/baseline-determinism.test.ts` checks it over two runs and over two workspaces sharing no history.
Reading ambient `.normproof/out/` history instead would break exactly this, which is why that alternative is
recorded as rejected in D20.

**What it does not do.** It does not make a cycle binarisable: a cycle is not a quantity, and forcing it into
this vocabulary would fit the tool to the feature rather than the other way round. The generated pack states
that acycicity keeps its own form. It also does not replace a waiver list — "accept the current state" *is*
the waiver under this design, and it is a measurement rather than a suppression, so no second mechanism was
added.

The versioned artifact keeps numeric `values` separate from `moduleFunctionSeed` and the path-indexed
`moduleFunctionCeilings`. The numeric `declaredFunctionCount` remains the largest module count for ordinary
value terms. It no longer supplies every module's ceiling. See [the schema](../baseline.schema.json).
A flat numeric document yields the typed `{ kind: "baseline-migration", status: "stale" }` result and requires
explicit acceptance; this is neither an evidence-read `unsupported` cause nor an obligation status.
The evaluator reports the obligation as failed using that cause. Deleted paths are ignored during judgement.
Acceptance reports removed paths in `baselineMigration.staleBaselineEntries` in its versioned result;
renames are deletion plus a new path under the seed, without matching. All current paths, including modules
with zero declared names, are recorded. Acceptance may lower ceilings as well as raise them.

### Scattered functionality, and why name-equality is not an architectural term

Evaluated 2026-08-25, over 823 modules across four TypeScript repositories (NormProof, Hono, Zod, tRPC).

**The measurement was unequivocal: 100.0% false positives (86 of 86 triggers).** Name equality across
modules without semantic clustering does not detect the smell it was designed to detect (one responsibility
smeared across a system). In TypeScript, private helpers (`isObject`, `isStringArray`, `requireString`,
`fail`, `parseArgs`, HTTP verb methods) recur across modules by design to preserve module independence
without utility coupling.

**The class is retired as a pack candidate.** A grammar term asserting that function names do not recur across
modules will not be built without meeting one of two redesign preconditions:
1. AST semantic clustering over what the duplicated functions *do* rather than how they are named; or
2. A declared lexical exclusion grammar supported by positive and negative test evidence.

The copy-duplication it pointed at in this repository was addressed in the utility layer by consolidating
shared throwing validators into `src/utils/schema-validation.ts` and collecting validators into
`src/utils/collecting-validation.ts`.
## What not to build

- Not a general-purpose embedded programming language.
- Not a rule marketplace, registry service, or hosted index. Semgrep's registry is 82.8%
  vendor-written with five distinct third-party authors; Great Expectations accumulated five
  community domain packages in nine years; pre-commit abandoned its curated central index because
  maintaining it did not scale. Author ecosystems follow adoption; they do not create it.
- Not a natural-language-to-norm compiler. Norm packs are the durable asset precisely because they
  are exact.
