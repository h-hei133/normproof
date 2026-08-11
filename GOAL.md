# GOAL — Architectural Obligations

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

The previous contents of this file described the operator workflow productization task, whose product
line `docs/product-direction/scope-control.md` has since retired. Git history holds it.

## Objective

Make the architectural rules this repository already declares in prose **decidable**, and assert them
as norm obligations rather than as hand-written TypeScript.

`STRUCTURE.md` declares eight dependency-direction rules and eight directory volume ceilings. Every
one is enforced today by a bespoke regular expression in `test/guard/`, by `test/structure.test.ts`,
or by nothing at all. They are the product's own subject matter — architectural structure is the
signal `docs/product-direction/differentiation.md` identifies as the thing code-level analysis does
not reach — and they are currently outside the product.

This is the block that makes NormProof target the measured gap rather than restate lint.

## Scope

In scope:

- A module-graph evidence source: parse declared imports of collected TypeScript modules into a
  directed graph, in the collector.
- Obligation terms over that graph: direct dependency, transitive reachability, cycle freedom.
- Expressing this repository's own declared layer rules in `norm-packs/repository-engineering-v0`.
- Instrumentation of per-obligation firing counts, which decision D5 requires before the three-arm
  experiment can be read.

Out of scope, with reason:

- **Cohesion metrics (D4 approach B, requirement 10).** Deferred deliberately; see Direction Choice 4.
- **The fast per-write gate.** Block 5, and gated on this block.
- **A second domain.** D6's hold is lifted but breadth is not this block's subject.
- **A published-metric reimplementation.** D4 stages it as parallel research, not as this block's
  dependency.

## Direction choices

Each choice records the alternative and why it lost, so a later reader can reverse it on evidence
rather than on impression.

### Choice 1 — Build the import parser, do not adopt a dependency analyzer

`dependency-cruiser` solves this problem well and is the prior art
`docs/product-direction/product-line.md` cites. It is still the wrong dependency here.

The evidence boundary is why. `AGENTS.md` requires evidence to be collected through bounded,
contained, authority-preserving readers, and an obligation's verdict must be recomputable from its
inputs. A third-party analyzer resolves modules through `node_modules`, `tsconfig` path aliases, and
webpack config; its output would enter the proof chain as a fact this project cannot attribute or
reproduce. It would also be the project's first runtime dependency beyond the terminal binding.

What must be parsed is narrow and was measured, not assumed: 1,361 import statements across 295
modules, of which 852 are relative and 199 are bare; 429 are `import type`; six files use dynamic
import or require. A specifier scanner over static `import`/`export ... from` forms covers the graph
this repository has.

**The honest limit, stated before implementation:** a specifier scanner is not a module resolver. It
sees what a file *declares*, not what a bundler *resolves*. Path aliases and dynamic imports are
invisible to it. That is acceptable here because the rules are about declared direction, and a rule
that reads what the author wrote is the rule the author can act on — but a repository using aliases
would get a graph with holes, and the manifest must say so rather than imply completeness.

**Reversal.** A required obligation that depends on resolved rather than declared edges.

### Choice 2 — The graph is collected evidence, not an obligation term

Block 3 established the rule: if answering it requires opening a file, it belongs in the manifest.
Graph construction reads every module in a set, so it is collection. A new evidence source kind
emits the edge list; obligations assert over it.

This keeps the no-I/O invariant structural rather than policed, and it keeps the parser — the part
most likely to be wrong — inside the layer whose failures are already attributable as typed causes.

The alternative, a dependency term that walks the filesystem during evaluation, would put file
reading inside the rule language, which is the specific thing D9 exists to prevent.

### Choice 3 — Reachability is bounded and reports its bound

Transitive reachability over a 295-node graph is cheap, but the grammar must remain statically
costable per D9. Traversal is bounded by node count and by an explicit edge ceiling; hitting the
ceiling is an attributed failure, never a truncated answer that reads as "no path found".

This mirrors the Block 1 defect worth not repeating: a file-set walk that hit its cap returned zero
matches with no error, so a rule silently passed over evidence it never saw.

### Choice 4 — Cohesion is deferred, and this is a departure from D4

D4 stages cohesion proxies (approach A) as "Block 4, first". This plan defers them and ships
dependency direction obligations instead.

The reason is D5, not difficulty. D5 requires per-obligation firing counts before the three-arm
experiment can distinguish "the norms are wrong" (cheap, row 3) from "the thesis is wrong" (fatal,
row 4) — and it says the experiment should run early, after Block 2, because it decides what gets
built next. Cohesion proxies are the least certain obligation class and the most expensive to get
right; building them before the experiment can read them risks spending the block on a rule set the
experiment would then be unable to interpret.

Dependency direction is the class D4 itself calls near-certain. Volume ceilings, the other
near-certain class, already shipped in Block 3 as count obligations. Adding direction plus firing
counts makes the experiment runnable. Cohesion follows with the experiment able to report whether it
fires.

**This is recorded as a deviation from D4's ordering, not a silent reordering.** If the operator
prefers D4's order, cohesion moves into this block and the experiment waits.

## Success criteria

Every criterion names the command that decides it. A criterion is met only when that command says so.

1. **The declared layer rules are obligations.** At least four of `STRUCTURE.md`'s eight
   dependency-direction rules are stated in `norm-packs/repository-engineering-v0` as expressions over
   module-graph evidence, and `npm run judge:self` reports `proven` with them present.

2. **They discriminate.** For each new obligation class, introducing a real violation flips the
   verdict and the reason names the offending module and the offending edge. Demonstrated by a
   temporary planted violation, reverted before commit; the evidence is the recorded reason string,
   not an assertion that it works.

3. **Transitive reachability is proven distinct from direct dependency.** A test constructs a graph
   where A does not import C directly but reaches it through B, and shows a direct-dependency
   obligation passes while a reachability obligation fails. Without this, reachability is
   indistinguishable from the content filter Block 3 already shipped.

4. **Cycle detection reports the cycle.** A cycle obligation names the modules in the cycle, in order,
   bounded to a reportable length.

5. **Nothing silently passes.** A module set that cannot be fully parsed, or a traversal that hits its
   bound, produces an attributed failure — never an empty graph that satisfies a `count == 0`
   obligation. Tested directly.

6. **Firing counts exist.** Every judged run records per-obligation trigger counts in a durable
   artifact, satisfying D5's mandatory instrumentation. Verified by reading the artifact after
   `npm run judge:self`.

7. **No engine change is needed to add a rule of these classes.** Demonstrated as in Block 3: add an
   obligation of each new class by editing only a norm pack and an evidence manifest, and watch it
   compile and discriminate.

8. **The repository still passes everything.** `npm run typecheck`, `npm test`, `npm run build`,
   package and dogfood acceptance, both benchmarks, `npm run judge:self`, and a clean
   `git diff --exit-code` after CI's restore step.

9. **A guard that a norm now owns is retired, or its retention is justified in writing.** If a
   `test/guard/` regular expression and a norm obligation assert the same rule, keeping both is a
   duplicate semantic owner. `AGENTS.md` requires retirement of an owner that no longer serves a
   product line; if a guard is kept, this file records why.

## Code reuse plan

No new mechanism where an owner exists. Named owners this work extends rather than duplicates:

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Declaring what to collect | `src/contracts/sidecar/evidence-manifest-contracts.ts` | a new source kind beside `file` and `file-set`, validated by the same closed-key validator |
| Collecting and attributing failures | `src/adapters/sidecar-file/evidence-collector.ts` | the existing bounded walk, containment check, and typed-cause pointers |
| Path containment | `assertPhysicalPathContained` in `src/runtime/run-records/record-paths.ts` | unchanged; already the single owner, and already reused once in Block 1 |
| Glob matching | the collector's existing glob compiler | unchanged syntax; no second glob dialect |
| Expressing a rule | `src/contracts/proof/obligation-expression.ts` | new terms in the existing closed grammar, under the existing depth and operand bounds |
| Evaluating a rule | `src/engine/proof/expression/evaluate.ts` | new branches in the existing evaluator, returning the existing result shape |
| Set membership | the evaluator's set reader | the edge list is read as a member list, so a graph is a set with structure |
| Authority | `evidenceSourceAuthority` | the graph is read deterministically from the workspace, so A0, decided in one place |

Forbidden by this plan: a second glob dialect, a second containment implementation, a second
evaluator, a graph library, or a parallel architecture subsystem outside the norm pipeline.

## New tests

Each names what would break it, because a test that cannot fail is decoration.

| Test | Fails when |
| --- | --- |
| specifier parsing across declared forms | a type-only, side-effect, re-export, or multiline import form is missed |
| specifier parsing ignores strings and comments | a path inside a comment or string literal becomes an edge |
| relative specifier resolution to workspace paths | a parent-relative specifier resolves to the wrong node, or extension rewriting is wrong |
| bare specifiers are excluded from the internal graph | an external package appears as an internal node |
| unparseable module fails the set | a parse failure silently drops a module, making a zero-count rule pass on unseen code |
| edge ceiling is an attributed failure | a large graph truncates and reads as clean |
| direct dependency obligation | a forbidden direct edge is not reported, or the reason omits the edge |
| reachability distinct from direct | a two-hop path is missed, or reachability collapses into direct dependency |
| reachability bound | traversal does not terminate on a cyclic graph |
| cycle detection names the cycle | a cycle is detected but unreportable, or a non-cycle is reported |
| self-application: the real declared layer rules | the repository's real graph produces a false positive or false negative |
| firing counts recorded | a run completes without per-obligation counts |
| structure guard updated deliberately | a new directory appears without a declared owner |

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; software and cross-domain benchmarks; `npm run judge:self`;
documentation and structure guards; and `git diff --exit-code` after CI's restore step.

`rtk tsc` is not a substitute for `npm run typecheck` — it does not use the project tsconfig and
reports spurious errors.

## Documentation

Update only owners that the change touches: `STRUCTURE.md` if ownership or a ceiling changes,
`docs/product-direction/norm-language.md` for requirement status, `product-line.md` for what the
block delivered and did not, and `decisions.md` if a decision is refined or deviated from — including
Choice 4's departure from D4's ordering.

No dated planning documents, execution diaries, or acceptance reports.

## Completion report

State: obligation classes delivered; the honest limits of the parser; success criteria met and any
not met; owners reused; guards retired or retained with reason; deviations from the direction
documents; complete check results; and the commit identifier.

A criterion that was not met is reported as not met. Reporting a partial result accurately is
required; reporting it as complete is the failure mode this project exists to detect.
