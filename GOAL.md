# GOAL — Make the Generated Pack Say Something True About Somebody Else's Code

## Provenance of this file

Drafted by the Agent at the operator's instruction, then executed against. The operator holds the pen. Two
consequences bind: the Agent must not weaken a criterion to make its own work pass, and self-graded success is
not proof.

The previous contents took this repository to a proven self-verdict and authorised the protocol surface. Both
landed, in `a5a6ab0`, `233fc69`, `a1d89ab` and `8b1f443`. A user-path observation followed, archived at
`.wiki/raw/notes/user-path-observation-2026-08-26.md`. Three of its four findings reproduce and are the evidence
this goal is built on. The fourth does not, and is retired rather than scheduled.

## What the observation established, re-derived here

The observation ran `init`, `judge` and a prose render against three pinned external TypeScript repositories. I
re-ran the same path against a fresh workspace with a hand-made two-module cycle, and inspected the shipped and
generated packs directly.

**The generated pack has two obligations, and only one of them can ever fire.**

| Obligation | Severity | Expression | Fires on real code? |
| --- | --- | --- | --- |
| `source_volume_within_ceiling` | advisory | `compare` count against 400 | **No.** hono is 289 modules, zod 320 — both under the literal |
| `source_graph_is_acyclic` | **blocking** | `acyclic` | Yes, on all three |

So a stranger's first judgement is `failed` with exit 2 on cycle-freedom, and the only other obligation is a
ceiling their repository is nowhere near. That is the product's entire out-of-box statement about their code.

**All three real repositories have dependency cycles.** That is a fact about well-regarded TypeScript codebases,
not about the product, and it is the constraint everything below has to respect.

**The shipped pack is this repository's self-description.** Portability has to be judged on two things, and
checking only one of them gives the wrong number. Eight of the nineteen obligations read only generic evidence —
`source_module_graph` or `source_module_functions`. But five of those eight are layer-direction rules whose globs
are this repository's layout:

```
from=src/runtime/** to=src/adapters/**      from=src/core/**     to=src/runtime/**
from=src/engine/**  to=src/runtime/**       from=src/contracts/** to=src/runtime/**
from=src/policy/**  to=src/adapters/**
```

Generic evidence with a repository-specific expression is not portable. Filtering on both leaves exactly
**three**:

- `source_graph_is_acyclic` (advisory) — over `source_module_graph`
- `source_graph_has_no_unresolved_specifiers` (blocking) — over `source_module_graph`
- `declared_functions_within_module_ceiling` (advisory) — over `source_module_functions`

The remaining sixteen bind `AGENTS.md`, `STRUCTURE.md`, `docs/product-direction/INDEX.md`, `src/runtime`,
`src/adapters`, `src/core`, `src/engine/proof/closures`, `test/guard`, or those five layer globs. None of them
exist in the three repositories observed. The observation put the portable count at about four; the figure is
three, because the fourth it counted — the volume ceiling — lives in the generated pack rather than in the shipped
nineteen.

**Rendered prose is 184 bytes and five lines**, byte-identical across all three. `innovation.md`'s first
objection to prompt delivery was context pressure; at forty-odd tokens there is nothing to weigh. That objection
becomes measurable only when the pack is larger, which is what this goal makes it.

**The severity disagreement is the whole tier question, and it is already half-decided.** `source_graph_is_acyclic`
is **advisory** in the shipped pack and **blocking** in the generated one. The shipped pack made that choice
deliberately for a repository that had cycles at the time. So aligning the generated pack is not softening a
verdict to buy recall — the discipline every previous goal has repeated — it is removing an inconsistency between
two packs the same product ships, in the direction the older of the two already chose, with 3/3 observed repositories
supporting it.

## The finding that does not reproduce

The observation's headline extra — "a stranger's first run requires one flag the product does not advertise",
described as possibly its most valuable result — is not a defect in the product's user path.

`src/adapters/cli/normproof.ts:33` resolves `workspaceProfileRoot(cwd)` and passes `profileRootDir` before
delegating. Run as a stranger runs it:

```
$ normproof init      # writes .normproof/ with a generated software-structure-v0 pack
$ normproof judge     # exit 2, verdictStatus "failed", errors []
```

The judgement resolves the generated pack, reaches a verdict, and reports no errors. `profileRootDir` is a
parameter of `runSidecarCli`, the library entry the observation called directly; the command line already supplies
it. The observation's own method note records passing it by hand, which is what hid the difference.

**Nothing is to be built for this.** What is worth keeping is the reason it was believable: no test exercises the
installed command's first-run sequence on a workspace it has never seen. That gap is real even though the defect
was not, and closing it is in scope below.

## Objective

**Make `init` generate a default pack that is non-vacuous and honestly tiered on code it has never seen, and stop
shipping this repository's self-description as if it were that pack.**

Three deliverables:

1. **The generated pack gains the two portable obligations it is currently missing** — graph soundness and the
   module-function ceiling — and its cycle tier is aligned with the shipped pack's.
2. **The nineteen-obligation pack is named and documented as what it is**: this repository's own norms, kept as
   the dogfood subject and as the vacuity harness's fixture, not offered as a starting point for anyone else.
3. **The first-run sequence is a test**, run against a workspace the product has never seen, so the next claim
   about out-of-box behaviour is checked rather than believed.

## The work

### 1. Add the two portable obligations to generation

`generate-config.ts` already writes a `module-graph` evidence entry for the detected source pattern. Two
obligations over generic evidence are missing from what it generates, and both already exist, validated and
vacuity-tested, in the shipped pack:

- **`source_graph_has_no_unresolved_specifiers`, blocking.** This is graph soundness rather than architecture: it
  says the evidence the other graph obligations rest on is complete. hono's graph reported eight unresolved
  specifiers, so on real code it fires and it should — a cycle verdict over a graph with holes is a weaker claim
  than it looks, and D11 records that only declared edges are visible.
- **`declared_functions_within_module_ceiling`, advisory.** The one class with a measured false-positive rate of
  **zero**, over thirteen triggers across four repositories, verified by hand. It is the only obligation in the
  catalogue that has earned a tier by measurement rather than by argument, and the generated pack does not include
  it.

The ceiling number is a decision, not a copy. Twenty came from a Python detector's class threshold and was
confirmed against this repository and three others. Whether generation emits twenty for everyone or derives a
number the way the volume ceiling derives one is an open question this goal must answer in writing, with the
observed distribution beside it.

### 2. Align the cycle tier, and record why

Generation emits `source_graph_is_acyclic` as blocking; the shipped pack declares it advisory. Make them agree at
advisory, and record the reasoning where the next reader will look: three of three observed repositories fail it,
a blocking first verdict on every unfamiliar codebase is not a finding but a wall, and the older of the two packs
had already made this choice. **This is the one place in this goal where a severity moves, and it moves toward the
tier the product already shipped.** If a future measurement shows cycle-freedom is achievable out of the box in
some population, the tier is reconsidered with that number.

### 3. Fix the volume ceiling or drop it

At 400 files it did not fire on a 289-module or a 320-module repository, and it is one of only two obligations a
stranger receives. An obligation that cannot fail on its own target population is the vacuity problem in a new
place, and §1.5's discipline applies to a generated pack exactly as it applies to a shipped one. Either derive the
ceiling from the detected volume so it constrains growth from where the repository actually is, or drop it and say
so. **Do not leave it at a literal that the observation showed inert.**

### 4. Name the nineteen-obligation pack for what it is

`repository-engineering-v0` describes this repository: its layers, its documents, its guard directory, its closure
filenames. Three of nineteen obligations survive contact with another codebase. It stays — it is the dogfood
subject, the vacuity harness's fixture, and the thing that makes the proven self-verdict mean something — but the
documentation must stop implying it is a starting point, and `init` must not offer it.

Renaming carries risk that the measurement work does not: the identifier appears in the manifest, the vacuity
harness, the benchmark fixtures, and the pinned public surface. **Prefer documenting the distinction over renaming
the identifier**, and if a rename is chosen, it is a separate change with its own verification rather than a
by-product of this one.

### 5. Make the first-run sequence a test

Against a temporary workspace the product has never seen: `init`, then `judge`, asserting the verdict is reached,
the errors list is empty, and the generated pack resolves without any argument the command line does not supply
itself. This is what would have caught the finding above being about a library call rather than about the product,
and what will catch the first-run path actually breaking.

It runs the **installed** boundary where the existing acceptance harness already runs one, rather than importing
`runSidecarCli` — the whole point is to exercise what a stranger types.

## Scope

### Out of scope, each for a reason

- **Generating dependency-direction obligations from detected layers.** `generate-config.ts` already detects
  `sourceLayers` and deliberately declines, with the reason in its own note: which layer may depend on which is a
  decision about an architecture, not something a generator can observe. The observation supports that decision
  rather than overturning it. Record it as settled; do not build it.
- **The gate triad.** D18 closed it on evidence. What would reopen it is a task family where prose fails and a
  gate could not have, and this observation did not produce one.
- **Splitting the four near-ceiling modules.** `context-bundle.ts` sits at exactly twenty and three others within
  two, which the architectural-regression guard now names on failure. No product driver, and splitting because a
  counter is close is the inversion the measurement round existed to prevent.
- **More protocol tools.** Four exist. Which of them anyone uses is unknown, and that is the argument against a
  fifth.
- **Recomputing the false-positive rates.** Their denominators include test files, recorded in `assurance.md` as a
  stated limit. Correcting it belongs to a measurement round that reports both numbers.
- **Any threshold moved after seeing a count**, unless both numbers are reported and the change is labelled a
  hypothesis. The observed distribution is input to a decision here, not licence to fit a number to it.

## Success criteria

1. **The generated pack contains at least one obligation that fires on real code and at least one that does not
   fire on clean code**, demonstrated against the three pinned commits in the observation note. A pack whose every
   obligation fires everywhere is a wall; a pack whose obligations fire nowhere is decoration.
2. **Graph soundness and the module ceiling are generated**, with the ceiling decision written down and the
   observed distribution beside it.
3. **The cycle tier agrees between the generated and shipped packs**, and the reasoning is recorded as a decision
   rather than as a code comment.
4. **The volume ceiling either constrains growth from the detected volume or is gone.** If it stays at a literal,
   the criterion is not met.
5. **A first-run test exists and exercises the installed command**, asserting a reached verdict and an empty error
   list on a workspace created for the test.
6. **`init` offers no obligation whose evidence names a path this repository happens to have.** Asserted by test
   over the generated profile, not by reading it.
7. **This repository's own verdict is unchanged**: `judge:self` stays `proven` with zero gaps and nineteen
   obligations. This goal changes what strangers receive, not what this repository asserts about itself. If the
   two cannot both hold, that is a finding and it is reported.
8. **The near-ceiling guard still passes**, or its expectation is updated with the new counts and the reason. Any
   new module in `src/adapters/cli` respects the documented eight-file ceiling — it stands at six.
9. **The repository still passes everything**: type check, suite, build, package archive and import verification,
   installed package acceptance, installed workflow dogfood, both benchmarks, `measure:vacuity` at zero vacuous,
   documentation and structure guards, `git diff --check`.
10. **Every finding that stops work is recorded**, including an obligation that cannot be generated without
    evidence the collector does not produce, and any place where this file's derived numbers fail to reproduce.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Workspace detection | `src/adapters/cli/detect-workspace.ts` | unchanged; it already reports source root, layers, extension and the spec-kit signal |
| Pack generation | `src/adapters/cli/generate-config.ts` | extended with two obligation templates and a ceiling decision; it already writes the graph evidence entry both need |
| The two obligation templates | `norm-packs/repository-engineering-v0/profile.json` | copied in shape from the shipped pack, where both are already validated and vacuity-tested |
| Ceiling provenance | the ported detector's threshold, cited in `measure.ts` | the number's source stays cited; if generation derives one instead, the derivation is recorded |
| First-run exercise | `test/package/package-acceptance.ts` | the installed-boundary harness already builds a workspace and runs the installed command; the first-run sequence is one more scenario there |
| Prose volume | `src/engine/norm-prose-compiler.ts` | the same compiler renders the enlarged pack; its total-over-the-grammar guarantee is what makes a new obligation safe to add |
| Class measurement | `test/experiment/measure.ts` | produces the fires/does-not-fire evidence for criterion 1; independence from `src/` preserved |
| Vacuity | `test/norm-vacuity/` | a generated obligation earns a counter-example the same way a shipped one does |

**Forbidden:** a second generator; an obligation template written from scratch when the shipped pack already
declares it; a threshold fitted to the observed counts without both numbers reported; norm semantics placed in the
CLI tier; and a rename of `repository-engineering-v0` folded into this change.

## New tests

- **First run on an unseen workspace**, through the installed command: `init` then `judge`, verdict reached, error
  list empty, no argument supplied that the command line does not supply itself.
- **Generated-profile portability**, asserted over the generated JSON: no evidence entry names a path outside the
  detected source root, and no obligation id references a document this repository happens to carry.
- **Fires and does not fire**: a fixture workspace with a cycle and an over-ceiling module is reported on both; one
  with neither is clean on both. This is criterion 1 in executable form.
- **The tier agreement**: the generated profile's cycle severity equals the shipped pack's, asserted by reading
  both rather than by restating a constant.
- **A counter-example per newly generated obligation** in the vacuity harness, so the generated pack is held to the
  same has-teeth standard as the shipped one.
- **Prose volume recorded**, not capped: the rendered size of the enlarged default pack, asserted to be reported so
  the context-pressure question has a number when it next matters.

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package acceptance;
installed workflow dogfood; both benchmarks; `npm run judge:self`; `npm run measure:vacuity`; documentation and
structure guards; `git diff --check`.

Known artifact quirk, unchanged: the suite rewrites `generatedAt` under `test/fixtures/` and the benchmarks rewrite
`test/benchmark/`. Restore timestamp-only churn rather than committing it, and inspect any benchmark diff that is
**not** a timestamp.

Specific to this goal, and both recorded before and after: `judge:self`, expected to stay `proven` with zero gaps;
and an `init`-then-`judge` pass over each of the three pinned commits in the observation note, with the verdict,
obligation count and gap count for each. The type check is not optional — the suite transpiles without checking
types, and a delivery two rounds ago passed 864 tests while carrying a type error.

## Documentation

- `docs/product-direction/decisions.md` — the cycle tier as a decision with the 3/3 observation behind it; the
  default pack's membership and the ceiling decision; the dependency-direction generation question recorded as
  settled-by-design rather than open.
- `docs/product-direction/assurance.md` — the observation's three reproducing findings with the numbers re-derived,
  the retired fourth finding stated as retired and why it was believable, and the before-and-after first-verdict
  distribution over the three pinned commits.
- `docs/product-direction/product-line.md` — the distinction between this repository's nineteen-obligation pack and
  the product's generated default, which the line currently does not draw.
- `docs/product-direction/orientation.md` — the next-step list, whose first item this is.
- `STRUCTURE.md` — any new owner, before it has a sibling; the CLI tier's eight-file ceiling respected.
- `docs/architecture/current-implementation-system-map.md` — only if an implemented boundary changes; adding
  obligations to generation changes what `init` produces, so the map's `init` sentence is expected to move.
- `docs/product-direction/norm-language.md` — only if a grammar term is added. Expect not: both new obligations use
  expressions the grammar already has.
- `AGENTS.md` — only if a long-term repository-wide invariant changes. Expect not.

## Completion report

State: Done, Partial or Blocked; the actual commit identifier; the generated pack's obligations with their tiers and
the ceiling decision with its derivation; the first-verdict distribution over the three pinned commits before and
after; which obligations fired and which stayed silent on each; the rendered prose size of the enlarged pack;
`judge:self` before and after; whether the nineteen-obligation pack was renamed or only documented, and why;
validation commands and results; criteria met and not met; transient failures and their investigation; push and
remote continuous-integration status separately; and every remaining open decision named as a decision rather than
as a risk.
