# Norm Language

This is the technical constraint that decides whether the project's name is true. Everything else in
the product line is wiring or subtraction; this is the one place real design is required.

## The current ceiling

A norm pack today is not a declaration language. It is a configuration file that selects among
closure rules compiled into TypeScript.

An obligation template has exactly seven fields:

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

- `closureId` names a rule that exists only as a compiled branch.
- `requiredEvidence` is a presence list.
- `requiredWhen` is a fixed enumeration of seven literals matched in
  `src/engine/proof/norm-engine.ts` — including `task.goal includes package.json scripts`, a single
  software scenario compiled into the evaluation core.

The consequence measured in [`current-state-audit.md`](current-state-audit.md): the two non-software
packs contain no domain semantics, because none is expressible. Every genuinely new rule costs a
TypeScript change, a new enum branch, and new tests. Domain count therefore multiplies engineering
cost linearly, which is exactly the stall the project has been worried about.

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

## What must become expressible

Derived from two concrete sources: the invariants this repository already enforces by regular
expression in `test/guard/` and `test/docs/`, and the domain norms recorded in `docs/research/`.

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

Items 3 through 6 are what the current format cannot approximate at all, and they are where domain
value lives. Item 7 is what `docs/research/` assumed from the start and was never built.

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

| Repository rule, as enforced today by hand | Why the format cannot carry it |
| --- | --- |
| `test/guard`: no file under `src/runtime` imports from `src/adapters` | needs a predicate over the *contents* of a matched file set; evidence is one pointer, and a file-set pointer carries only the path listing |
| `STRUCTURE.md`: `src/core` holds at most 9 files | needs a count with a declared bound; there is no threshold predicate |
| `AGENTS.md`: new filenames must avoid the forbidden token list | needs a pattern predicate over each member of a set |
| `AGENTS.md`: a durable mutation requires replay, conflict, and uncertainty coverage | needs a join between a change set and a test inventory |
| `test/guard`: central Supervisor files must not import `node:fs` | needs a content predicate on a named file |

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

19. **Authority is established by the collector, not the manifest.** The evidence collector now
    reports `authorities` per fact, derived from the declared source kind (`file` and `file-set` both
    read deterministically and yield A0). A manifest cannot declare authority: that would let the
    party being judged raise the trust level of its own evidence. The pointer shape itself still
    carries no authority — the engine derives it separately in `buildCompiledEvidenceList` by
    evidence name, which is the legacy inference an expression language must be able to replace. An
    obligation asserting over authority needs the language to reference the collected fact's
    authority, and the collection layer to hand it through the verdict.

The generic `evidence_presence_only` closure is what made the pack possible at all. It is the only
closure in the registry that is not bound to one domain's vocabulary, and it is the seed the
declarative form should grow from.

### Additional requirements from the v1 salvage

Extracted from 707 assertion titles before the v1 subsystem was removed; derivation in
[`salvaged-obligations.md`](salvaged-obligations.md).

12. **Authority-class predicates.** An obligation must reference the authority level of the fact it
    reads, and a blocking obligation over A3/A4 evidence must be a **format error** rather than a
    convention. Listed above as a hard constraint; the salvage confirms it is load-bearing.
13. **Typed failure causes.** A read failure is a value with a distinguishable cause — missing,
    unreadable, denied, oversized, invalid, stale — that an obligation can branch on. Not a boolean,
    and not expressible in the current seven-literal `requiredWhen`.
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
- **Failed reads stay attributable.** Missing, unreadable, denied, oversized, invalid, or stale
  evidence becomes a proof gap and is never silently coerced.
- **Authority levels survive into the language.** An obligation asserting over A3 or A4 facts may
  not carry blocking severity. This is a validation rule of the format itself, not a convention.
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

**Current lean.** Own closed grammar, because the binding constraint is not expressive power — it is
keeping evidence authority and I/O ownership inside the engine while rules stay declarative. There is
also a constraint the gate design adds: obligations must be evaluable inside a per-write hook budget,
which favours a fixed predicate set with predictable cost over a general evaluator. Revisit if Block
1's requirements list turns out to need general computation rather than richer predicates. Record the
decision and its reasoning wherever it lands; do not let it be made implicitly by an implementation.

## Migration

The current format is a strict subset of the target, so migration does not require a break.

- `requiredWhen: "always"` becomes an always-true condition; the other six literals become
  expressions over declared task facts and can be emitted mechanically.
- `type` and `closureId` remain valid as named compiled closures during migration, and are the
  compatibility path for rules not yet expressible declaratively.
- New obligations are authored declaratively from the start.
- A compiled closure is removed only once an equivalent declarative form passes the same tests.

The retirement condition for this block is stated in [`product-line.md`](product-line.md): a rule
that today requires editing `src/engine/proof/norm-engine.ts` can be added by writing a norm pack
file, with the engine unchanged.

## What not to build

- Not a general-purpose embedded programming language.
- Not a rule marketplace, registry service, or hosted index. Semgrep's registry is 82.8%
  vendor-written with five distinct third-party authors; Great Expectations accumulated five
  community domain packages in nine years; pre-commit abandoned its curated central index because
  maintaining it did not scale. Author ecosystems follow adoption; they do not create it.
- Not a natural-language-to-norm compiler. Norm packs are the durable asset precisely because they
  are exact.
