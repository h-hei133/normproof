# GOAL — The Record Join

## Provenance of this file

Drafted by the Agent at the operator's instruction, then handed to a different agent to execute. The
operator holds the pen. Two consequences bind: the executing agent must not weaken a criterion to make its
own work pass, and self-graded success is not proof. The Agent that drafted this will review the result
against it.

The previous contents pre-registered the gated extension experiment. That experiment is **paused, not
abandoned** — six runs failed on upstream Codex connectivity (`exit 124`, mid-stream hangs, no quota
errors). Its six workspaces, prompts, runner and gate wrapper are staged under `/tmp/np-ext/` and its
pre-registration including Amendment 1 is preserved in `ca6d025`. Nothing in this block touches it.

## Objective

**Make an existing domain expressible declaratively, and prove it by deleting the code it replaces.**

`product-line.md` Block 7 measured the real gap and found it is not breadth. Four domains already exist in
`norm-packs/`. What does not exist is any of them stated declaratively:

| Measured now | Value |
| --- | --- |
| Obligations across six packs | 49 |
| Still naming a `closureId` | **38** |
| Using expressions | 11, all in `repository-engineering-v0` |
| Closure engine code | 1,404 lines |
| The two review packs' closures | `paper-writing-review.ts` 16,977 B + `data-analysis-review.ts` 6,981 B ≈ **23.4 KB** |

Block 7 measured that **one missing predicate**, not thirteen unexpressible rules, is what keeps the
review domains compiled. This block builds it and migrates those thirteen obligations.

The falsifiable form: **a rule that today requires engine TypeScript can be written as a norm pack file,
and the engine file it replaced is deleted.** If the migration cannot delete those two closure files
without losing a proof artifact, the block has failed and says so.

## What is in scope, and what is deliberately not

### In scope

1. **Requirement 16 — record projection.** A collector-side projection so a structured document's records
   become facts an obligation can assert over. No new expression; this is a collection question.
2. **Requirement 17 — the record-evidence join.** One new expression term meaning "for every member of
   this record set, the evidence identities it declares are present in the run."
3. **Structured member attribution.** An expression that fails over a set must name the members that
   caused it, structurally — not flattened into prose.
4. **Migrate the two review packs**, thirteen obligations, and delete the closures they replace.
5. **Close Block 4's recorded soundness gap** in the module graph: edges are *declared, not resolved*, so
   a path alias or dynamic import silently produces no edge.
6. **Characterise one uncharacterised test flake.**

### Not in scope, each for a stated reason

- **Cohesion, delegation and reuse obligations (Block 4's remaining classes).** D4's deviation deferred
  cohesion because D5's experiment must be able to read whether the rule fires — "building it before the
  experiment can read whether it fires risks spending a block on a rule set the experiment would then be
  unable to interpret." That experiment is paused on infrastructure, so **the condition D4 named is still
  unmet**. Item 5 above is the Block 4 work that is genuinely ready: it makes the architectural
  obligations that already ship trustworthy, rather than adding an untrustworthy new one.
- **The four remaining dependency cycles**, all inside `adapters/cli-supervisor`. They are genuine
  value-import cycles among `session.ts`, `operator-handoff/`, `session-lifecycle/` and
  `proof-publication/`, in code unreachable from every shipped entry, in a subtree whose retirement is
  Block 9's decision and depends on the paused experiment. `judge:self` therefore stays `partial`, and
  that is an accepted, recorded cost rather than an oversight. **Do not fix them, and do not weaken
  `source_graph_is_acyclic` to make the repository pass.**
- **A fifth domain.** Block 7 calls it the cheap confirmation *after* migration. It confirms nothing until
  the migration lands.
- **The other 25 compiled obligations** in `software-completion-v0` and the two non-review packs.
  `mutation.ts` and `verification.ts` may need terms beyond requirements 16 and 17; discovering a third
  missing predicate mid-block would make this block unsizable. If the migration reveals they are already
  expressible, record that as a finding rather than acting on it.

## Design decisions, settled here because a closed grammar cannot leave them implicit

Block 7 named three semantics that must be decided in writing before any code, each with a documented
wrong answer in a shipped system. They are decided here.

### 1. Empty domain — declared per obligation, with no default

Rego makes universal quantification over an empty set vacuously true. The obvious correction is to fail
closed always, and **that is also wrong**: "every *causal* claim is supported" over a document with no
causal claims is legitimately satisfied, while "every claim declares its evidence" over a claim map with
no claims is a vacuous pass and exactly what `normproof init` already refuses to create.

Since neither answer is right for all obligations, neither is the default. **The expression declares
`onEmpty` explicitly, as `"satisfied"` or `"unsatisfied"`, and a template that omits it is rejected at
profile-parse time** with a message naming the choice. Fail-closed moves from evaluation time to authoring
time, where the author has the context to decide, and no pack can pass by forgetting.

### 2. Explicit domain — the record set is named, never inferred

The record set is addressed by evidence id, resolving to a projection declared in the evidence manifest.
Nothing is inferred from the expression's shape. Rego mandates this because a bare domain admits several
incompatible readings; its maintainer enumerated three for one expression.

### 3. Negation over the quantifier — rejected at parse time

`not` wrapping the new term is **rejected by the validator**, with a message naming the rewrite. Rego
forbids it outright. Two reasons apply here specifically: "it is not the case that every record's evidence
is present" is a statement authors almost never mean, and the offending-member set — the whole point of
the term — has no meaning under negation. A closed grammar must say what it does not admit.

### 4. Attribution is the same operation as the decision

Compiling declarative constraints to SQL renders this shape as an **anti-join**: satisfaction is the query
returning the empty set, and the same query projects the identifiers of the violating records. CUE treats
precise attribution of a quantifier failure as infeasible and recommends degrading to a vague message; a
real defect there reported "incompatible list lengths (1 and 1)", and its second attempted fix passed
every unit test while still reporting "4 and 4" for a six-element expansion.

So the implementation **must compute the offending set and derive both the verdict and the attribution
from it**, never compute a boolean and reconstruct the members afterwards. That is what makes CUE's
failure mode unreachable by construction rather than by care.

## The work

### 1. Record projection (requirement 16)

A new evidence source kind in the manifest, alongside `file`, `file-set` and `module-graph`. It reads one
structured document and projects a named set of records with named fields, so the obligation receives
records and never the document.

Constraints that are not negotiable:

- **The pack performs no I/O and names no path.** Reading stays in the collector, which is where
  `AGENTS.md` puts it and how the `contains` filter on `file-set` already works.
- **Bounded.** A declared ceiling on record count and on projected byte size, refused rather than
  truncated when exceeded — `file-set` already refuses past its path ceiling and this must match.
- **Typed failure.** A malformed document, an absent records location, or an absent field is a typed read
  failure carrying its cause, not an empty record set. Never hide a failed read as empty content.
- **Authority is established by the collector**, as it is for every other source kind. The projection may
  not claim its own.

### 2. The record-evidence join (requirement 17)

One new boolean term. The name should sit in the existing family (`everyHasCounterpart`, `noDependency`,
`acyclic`); `everyReferenceResolves` is the drafting suggestion and the executing agent may choose better,
provided the chosen name is used consistently in grammar, validator, tests and documentation.

It takes the record set by evidence id, the field naming the declared references, and `onEmpty`. It
computes the set of records for which at least one declared reference is not present in the run's evidence
map, and is satisfied exactly when that set is empty.

What it must **not** do: decide which of a record's references count as support. That decision is the
rule, and moving it into the collector is precisely the leak the format/rule split exists to prevent.

### 3. Structured attribution

`ObligationExpressionResult` is today `{ satisfied, consultedEvidenceIds, reason? }`, and offending
members are flattened into prose capped at five. These obligations emit **claim bindings** — per-record
proof accounting that `ledger.json`, `context-bundle.json` and `nextActionRequest.requestedClaimIds` all
consume, and that per-case fixtures assert by claim identity.

The result contract gains a structured member list carrying each offending record's identity and what was
missing, and the ledger path preserves it end to end. **Migrating a rule by dropping its attribution would
trade a real proof artifact for a shorter pack**, and the fixtures exist so that trade cannot be made
quietly. The prose reason stays bounded and stays a projection of the structured list, never a substitute
for it.

This is less new machinery than it sounds. `every` and `none` in `evaluate.ts` **already compute an
offenders list** and already discard its structure — `describeOffenders` renders `offenders.slice(0, 5)`
into prose and the rest is lost. So the change is to surface a computation that exists rather than to
invent one, and the new term should reach the same structured surface rather than a parallel one. Whether
`every` and `none` are also moved onto it is the executing agent's call; if they are not, record why, so
that two ways of reporting the same thing is a decision rather than a drift.

### 4. Migrate thirteen obligations and delete what they replace

Six in `data-analysis-review-v0`, seven in `paper-writing-review-v0`.

`src/core/claim-binding.ts` owns `bindClaimsToEvidence` and is the semantics being replaced. Read it
before writing the term: `missingEvidenceForClaim` treats a required id that is *declared but not
provided* as missing, and `bindingStatusFor` distinguishes `unsupported_causal` from `unsupported`. Any
obligation whose status depends on those distinctions and cannot express them is a **finding to record,
not a rule to approximate**.

Migration discipline, from `norm-language.md`: a compiled closure is removed only once an equivalent
declarative form passes the same tests. A template declares `closureId` or `expression`, never both and
never neither.

**Partial migration of these two packs is a failure, not a partial success.** Leaving them mixed lands a
record projection that nothing uses and keeps both closure files alive, which is the outcome Block 7
explicitly refused. If some of the thirteen prove inexpressible, stop and report which, with the term that
would be needed — do not migrate the expressible ones and leave the rest.

### 5. Close the module-graph soundness gap

Block 4 recorded the limit plainly: edges are **declared, not resolved**. `resolveSpecifier` returns null
for anything not starting with `.`, so a path alias resolves to no edge, and a dynamic import may not scan
at all. A `noDependency` rule that finds no edge cannot currently distinguish "there is no dependency"
from "there is a dependency I could not resolve" — which is a silent unsound pass in a shipped obligation
class, and the failure mode `AGENTS.md` names when it says a failed read must never be hidden as empty
content.

The fix is **not** to write a module resolver. The graph records the specifiers it could not resolve,
attributed to the importing module, and that set becomes assertable. Two consequences:

- an obligation in `repository-engineering-v0` asserts the set is empty, so this repository's own graph is
  known-complete rather than assumed complete. Prefer expressing it with existing grammar terms; a new
  expression here would mean the projection design in item 1 is wrong;
- a `noDependency` or `acyclic` result computed over a graph with unresolved specifiers says so in its
  reason. An answer from an incomplete graph must not read like an answer from a complete one.

### 6. Characterise the flake

One full-suite run failed once during this session's validation; the output was lost before the failing
test was identified, and four subsequent full runs passed. An uncharacterised flake in a proof-critical
suite is a defect until it has a name. Reproduce it under load, identify it, fix it or record why it is
benign. If it cannot be reproduced, say that plainly and state how many runs were attempted — do not
report it as fixed.

## Success criteria

1. **The two review closure files are deleted**, and `src/engine/proof/closures/` no longer contains
   `paper-writing-review.ts` or `data-analysis-review.ts`. This is the block's retirement condition; the
   engine code count drops by roughly 23.4 KB.
2. **All thirteen obligations declare `expression`**, none declares `closureId`, and the packs parse under
   strict closed validation.
3. **Benchmark equivalence.** `npm run benchmark:run` and `npm run benchmark:cross-domain` produce the
   same verdict, the same open-obligation count, the same requested evidence ids and the same requested
   claim ids per case as before the migration. Any difference is a regression to fix or a defect in the
   old path to report — never a baseline to regenerate silently.
4. **Claim bindings survive.** `ledger.json`, `context-bundle.json` and `nextActionRequest.requestedClaimIds`
   carry the same per-claim records, and the per-case fixtures asserting claim identity pass unchanged.
5. **The empty-domain choice is unforgeable.** A template omitting `onEmpty` is rejected at parse time,
   with a test proving it.
6. **Negation is rejected** with a test proving it, and the message names the rewrite.
7. **Attribution is structural.** A test asserts the offending-member list is derived from the same
   computation as the verdict, and that a failing obligation over N offenders reports all N structurally
   even where prose is capped.
8. **An unresolvable specifier is visible**, asserted by an obligation over this repository's own graph,
   with a test using a fixture that contains one.
9. **No obligation becomes vacuous, and the check that says so actually covers what was added.**
   Two parts, because one measurement does not reach both.
   - `npm run measure:vacuity` reports **0 vacuous**. This harness copies a *workspace* and mutates files,
     and it is bound to `repository-engineering-v0`, so it covers the new module-graph obligation from item
     5 — which therefore needs a declared counter-example in `test/norm-vacuity/counter-examples.ts`, and
     an existing test already fails if one is missing.
   - It does **not** reach the thirteen migrated obligations, which assert over documents rather than a
     workspace. Reporting "0 vacuous" after the migration would say nothing about them, which is the
     vacuity problem one level up. Their negative control already exists: the cross-domain benchmark holds
     **eight cases for `data-analysis-review-v0` and nine for `paper-writing-review-v0`**, each pack with a
     `sufficient-*` positive case and targeted negatives — `missing-claim-map`, `citation-unbound`,
     `unsupported-major-claim`, `missing-limitations`, `unsupported-causal-claim` and the rest — that are
     document states which should make a specific obligation fail. **Record the mapping explicitly: each of
     the thirteen, and the case in which it is observed failing.** An obligation that no case makes fail is
     either vacuous or untested, and both are results to report. Do not build a second vacuity harness for
     this; the fixtures are the control.
10. **`npm run judge:self` reports no new failing obligation.** It stays `partial` because of the four
    `cli-supervisor` cycles, and that is the only permitted open obligation.
11. **The repository still passes everything**: typecheck, suite, build, package archive and import
    verification, installed package acceptance, installed workflow dogfood, both benchmarks, documentation
    and structure guards, and `git diff --exit-code` after CI's restore.
12. **Every finding is recorded, including the ones that stop work.** An obligation that proves
    inexpressible, a `bindClaimsToEvidence` distinction the grammar cannot carry, or a flake that will not
    reproduce are all results.

## Code reuse plan

Do not rebuild an existing owner. Extend it.

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Evidence collection, containment, ceilings | `src/adapters/sidecar-file/evidence-collector.ts` | the projection is a new source kind beside `file-set` and `module-graph`, using the same walker, containment owner and refusal behaviour |
| Manifest shape and strict validation | `src/contracts/sidecar/evidence-manifest-contracts.ts` | new source kind declared here; unknown fields stay rejected |
| Expression grammar and closed validation | `src/contracts/proof/obligation-expression.ts` | new term added to the closed set; `not` rejection lives with the validator |
| Expression evaluation | `src/engine/proof/expression/evaluate.ts` | new term evaluated here; result contract extended, not replaced |
| The semantics being migrated | `src/core/claim-binding.ts` | read as the specification; it is what the term must reproduce |
| Claim binding records in artifacts | `ledger.json` / `context-bundle.json` contracts | consumers unchanged; the producer changes |
| Module graph | `src/adapters/sidecar-file/module-graph.ts` | `resolveSpecifier` gains a recorded-unresolved outcome; the scanner is not rewritten |
| Glob matching | `src/utils/glob-pattern.ts` | the one owner, per Block 10 |
| Ordering and canonical form | `compareUnicodeCodeUnits` in `src/utils/canonical-json.ts` | the one comparator; do not add another |
| Vacuity measurement | `test/norm-vacuity/` | new obligations get counter-examples here |
| Benchmark equivalence | `test/benchmark/` | the existing runners and fixtures are the proof; do not write a second harness |

**Forbidden:** a second evaluation path, a second comparator, a module resolver, a new benchmark harness,
a `contentMatches`-style term that puts document reading in the expression grammar, and any obligation
weakened to obtain a passing verdict.

## New tests

Every proof behaviour requires positive and negative coverage; every trust boundary requires a failure
case. These are proof-critical surfaces, so the coverage is not optional.

- **Projection:** well-formed document projects the declared records; malformed document, absent records
  location and absent field each produce a typed failure with its cause; a document over the record
  ceiling is refused, not truncated; a path escaping the workspace is denied; authority comes from the
  collector.
- **The join term:** every record resolves; one record with one absent reference fails and names that
  record; a record declaring a reference it does not provide fails, matching `missingEvidenceForClaim`;
  empty domain with `onEmpty: "satisfied"` and with `onEmpty: "unsatisfied"`; omitted `onEmpty` rejected at
  parse time; `not` over the term rejected at parse time.
- **Attribution:** N offenders produce N structured members; prose stays bounded while the structure does
  not; claim identity survives into ledger, context bundle and next-action request.
- **Migration equivalence:** for each of the thirteen, the declarative form and the closure produce the
  same status, reason class and claim bindings on the existing fixtures. This test may be deleted with the
  closures once it has served, and the benchmark equivalence in criterion 3 is what remains.
- **Negative control per migrated obligation:** each of the thirteen is observed failing in at least one
  benchmark case, and the obligation-to-case mapping is written down. This is what the workspace-mutating
  vacuity harness cannot provide for document-based obligations; see criterion 9.
- **Module graph:** a fixture with an alias import and one with a dynamic import each record an unresolved
  specifier attributed to the importing module; a `noDependency` result over such a graph says the graph
  was incomplete; the new obligation fires on that fixture and passes on this repository.

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; both benchmarks; `npm run judge:self`; `npm run measure:vacuity`;
documentation and structure guards; `git diff --exit-code` after CI's restore step.

Note the known artifact quirk: running the suite rewrites `generatedAt` timestamps in `test/fixtures/`,
and running the benchmarks rewrites `test/benchmark/`. Restore timestamp-only churn rather than committing
it, and inspect any benchmark diff that is **not** timestamps — criterion 3 depends on that distinction.

## Documentation

- `norm-language.md` — requirements 16 and 17 move from *not done* to done, with the three semantics as
  decided and the grammar's new term documented;
- `product-line.md` — Block 7's status, and whether its measured premise held;
- `decisions.md` — the three semantics as a decision with its reasoning, since they constrain every future
  quantifier; and the module-graph completeness change if it alters what an architectural obligation
  means;
- `assurance.md` — what the migration established, and any obligation found inexpressible;
- `STRUCTURE.md` — only if directory ownership changes;
- `AGENTS.md` — only if a long-term repository-wide invariant changes. Expect not.

## Completion report

State: Done, Partial or Blocked; the actual commit identifier; which of the thirteen migrated and which
did not, with the reason for each that did not; whether the two closure files were deleted; benchmark
equivalence evidence; the three semantics as implemented; the flake's identity or the number of
reproduction attempts; validation commands and results; criteria met and not met; transient failures and
their investigation; push and remote CI status separately; and remaining concrete risks.

A criterion that failed is reported as failed. Do not claim Done when required work or checks are
incomplete.
