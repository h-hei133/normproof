# GOAL — Packaged Norms for Non-Experts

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

The previous contents planned Block 5, delivered in commit `f318a9d`. Git history holds it, and
`docs/product-direction/product-line.md` records what that block did and did not deliver.

## Objective

**Make NormProof usable by someone who configures nothing.**

`product-thesis.md` names two user tiers over one mechanism: the expert supplies their own norm pack,
and the non-expert uses packaged norms with *zero configuration*. This repository has been the expert
tier since Block 1. Nothing yet serves the other one.

## What the prerequisite measurement found

Block 5's closing measurement reshaped this block, and the reshaping is recorded rather than absorbed.
`product-line.md` frames Block 6 as "ship norm packs that require no authoring", which assumes
authoring cost is the only barrier. It is not. Measured on the current tree:

| Barrier | Evidence |
| --- | --- |
| The packaged binary is the retired one | `package.json` declares one `bin`, `np`, the terminal supervisor D2 retired. `test/package/package-acceptance.ts:280` asserts that shape, and asserts its help advertises `np attach` / `np control` |
| The three product tiers have no command | judge, completion gate, and write gate compile to `dist/` and ship inside `files[]`, but are reachable only by path with an explicit `node` |
| Configuration is hand-written | `.normproof/` holds three files — `evidence-manifest.json` (11 entries), `judge-input.json`, `write-rules.json` — all authored by hand here |
| Nothing generates them | no module writes any of the three; both gates only read them |
| The one real pack is repository-specific | `repository-engineering-v0` names `AGENTS.md`, `STRUCTURE.md`, `src/runtime`, `src/engine/proof/closures` — a layout a user's project will not share |

**Packaging is upstream of content.** A better norm pack reaches nobody who cannot invoke the judge.
So this block orders the work: a command first, generated configuration second, portable pack content
third.

## Scope

In scope:

- A `bin` entry exposing the three tiers, replacing `np` as the packaged command.
- An `init` that generates `.normproof/` and the host hook configuration for a workspace.
- A software pack that does not assume this repository's layout.
- Retirement of the `np` surface from the package, with its acceptance tests.

Out of scope, with reason:

- **A second domain.** Block 7, and gated on this one.
- **Community-contributed packs.** `product-line.md` rules them out on evidence: 82.8% vendor-authored
  in the largest comparable ecosystem, five community packages in nine years in another, and a third
  abandoned its registry. Write them, or absorb a corpus wholesale.
- **Interactive prompts in `init`.** A generator that asks questions is configuration by another name.
- **Removing the supervisor source.** Retiring it from the *package* is this block; deleting the
  subsystem is a separate decision with its own evidence.

## Direction choices

### Choice 1 — One command with subcommands, not three binaries

Three binaries would mean three names to learn and three entries to wire into a host configuration.
One command with `judge`, `gate`, and `init` subcommands is the shape the hook configuration already
implies, and it leaves room for a fourth tier without another package-level change.

The name is `normproof`. `np` is kept as an alias only if the supervisor retirement leaves it free;
otherwise it goes, because a name that means the retired transport to existing users is worse than no
alias.

**Reversal.** A host that cannot invoke a subcommand.

### Choice 2 — `init` writes files and prints the hook configuration; it does not edit host config

Writing `.normproof/` into the user's workspace is unambiguous: those files are NormProof's own, and
the user asked for them. A host's configuration file is not — it belongs to the host, may be shared
across projects, and silently editing it is the kind of action `AGENTS.md` requires confirmation for.

So `init` generates what it owns and *prints* what the user must paste. That is one manual step, and
it is the honest boundary.

**Reversal.** A host that publishes a supported programmatic registration path.

### Choice 3 — The generated manifest is derived from the workspace, not copied

Copying this repository's manifest into a user's project produces a manifest naming files that do not
exist, which the collector reports as missing evidence — a judge that fails for reasons the user
cannot act on.

`init` therefore *detects*: which source directories exist, whether a test directory exists, which
layer names are present. What it cannot detect it omits rather than guesses. An obligation that
cannot be grounded in the workspace is not written into the generated configuration at all.

**The consequence, stated plainly:** the generated pack will be smaller than the hand-authored one.
That is correct. A pack with five obligations that hold is worth more than seventeen where eight name
paths the project does not have.

### Choice 4 — The packaged pack targets structure that generalizes

`repository-engineering-v0` stays as this repository's own pack — it is the expert-tier example and
the dogfood subject. The packaged pack is separate, and covers only what is true of software projects
generally: volume ceilings, dependency direction between detected top-level source directories, cycle
freedom, and filename discipline.

Not included: anything requiring a document this project happens to keep (`AGENTS.md`,
`STRUCTURE.md`), or a layer vocabulary a user has not declared.

## Further thinking, measured on the tree

The plan above was drafted before the tree was measured against it. Five things it did not anticipate
are recorded here rather than absorbed silently, because two of them change the block's size.

### The block was left mid-flight, and five checks are red

`npm run typecheck` fails and four test files fail. None is a defect in the plan; all are the plan's
own consequences reaching surfaces it did not name.

| Red | Cause |
| --- | --- |
| `typecheck`, twice | `OpenBlockingObligationSummary` gained a required `reason`; two fixtures in `test/runtime/completion-gate.test.ts` predate it |
| `test/manifest/fixture-regeneration.test.ts` | the same field changes serialized fixture bytes |
| `test/guard/repository-boundaries.test.ts` | `src/adapters/cli/normproof.ts` writes `import(` at the start of a line, and the static-import guard matches a line-leading `import` |
| `test/package/package-boundary.test.ts` and `test/docs/internal-supervisor.test.ts` | both lock `bin` to `{ np }` |

The guard is **not** weakened. Its subject is *static* imports before executable declarations, and a
dynamic `import()` is an expression rather than a hoisted declaration — but instead of teaching the
regular expression that distinction, the entry is restructured so no `import(` begins a line. A guard
that needs an exception carved for new code is a guard its next reader will not trust.

A fifth file, `test/adapters/cli-supervisor/local-control-client.test.ts`, failed once under the full
concurrent suite with `current Supervisor process identity is unavailable` and passes in isolation.
Recorded now so the final run is read against it rather than surprised by it.

### `reason` and `contradictory_evidence` belong to this block, and the scope should have said so

Neither appears in the scope above, and both were added. The justification is criterion 4, not
convenience.

The generated pack's cycle obligation asserts over evidence the collector *does* produce. So when a
cycle exists the rule was **refuted**, not undecidable — yet the judge reported `missing_evidence`,
which the completion gate renders as "needs evidence: `source_module_graph`". For a non-expert that is
the worst available output: it asks for a fact that is already present and names no cycle. Criterion 4
requires a failure naming a real path, and a verdict that cannot separate *refuted* from *undecidable*
cannot produce one.

The split is therefore a Block 6 requirement discovered by Block 6: `missing` when a named fact was
absent, `failed` with `contradictory_evidence` when every named fact was present and the rule still did
not hold. Both gap kinds and `requiredEvidenceIds` already exist in
`src/contracts/artifacts/artifact-contracts.ts`; the contract gained nothing.

### Criterion 6 is much larger than deleting a `bin` entry

Measured, the `np` package surface has eleven locks rather than one:

| Lock | Where |
| --- | --- |
| `bin` | `package.json`, asserted in two tests |
| compiled entry | `tsconfig.build.json` include, asserted in `package-boundary.test.ts` |
| chmod target | `scripts/prepare-executable.mjs` |
| installed command acceptance | `verifyInstalledCommands`, `test/package/package-acceptance.ts` |
| installed terminal acceptance | `verifyInstalledTerminal`, same file, plus its declared PTY runtime archives |
| installed publication acceptance | `verifyInstalledPublication`, same file |
| installed workflow dogfood | `test/dogfood/` — three files, ~49 KB |
| shared support barrel | `test/package/installed-package-support.ts` and its test |
| documentation | `README.md`, `docs/runbooks/internal-supervisor.md`, `docs/dogfood/installed-workflow.md` |
| continuous integration | the `test:dogfood` step and its ordering — locked, with the docs above, by `test/package/package-docs-ci.test.ts` |
| runtime dependency | `@lydell/node-pty` in `dependencies`, reachable only from the supervisor |

`AGENTS.md` is unambiguous that a retirement leaving any of these behind is incomplete, so the
criterion is kept and the work is done. What it does **not** license is deleting the supervisor source
or its source-level tests: `np.ts` and `test/adapters/cli-supervisor/**` stay, because D2 retires the
supervisor's *transport* and the scope note above already draws that line.

### The dogfood check changes subject; it is not removed

This is the one place criteria 6 and 7 pull against each other. Criterion 7 requires dogfood acceptance
to pass; criterion 6 removes the command that harness drives. Deleting a check to make a suite green is
exactly what `AGENTS.md` forbids.

The resolution: `npm run test:dogfood` keeps existing and changes what it dogfoods — from the installed
supervisor workflow (leases, descendant reaping, publication recovery, PTY bytes; all retired
transport) to the installed `normproof` workflow. Install the packed archive into a fresh consumer, run
`init` on a workspace whose layout is not this repository's, run `judge`, and assert the verdict exit
code and the generated files.

That is a strictly stronger check for the current product line, and it is where criteria 1, 2 and 4 ask
to be verified — at the installed level rather than by a unit test. The retired harness proved a
capability the product line does not claim; its replacement proves the one it does.

### Two criteria added, none weakened

Criteria 1–7 below stand exactly as written. Two are added:

8. **The consumer install requires no native build.** `@lydell/node-pty` leaves `dependencies` if and
   only if the built `dist/` contains no reference to it — decided by searching the built tree after
   `npm run build`, not assumed. A non-expert whose install fails while compiling a terminal they never
   invoke is a non-expert this block did not serve.

9. **The judge separates refuted from undecidable.** An obligation whose named evidence is entirely
   present and whose rule does not hold reports `failed` with `contradictory_evidence` and a reason
   naming what tripped it, never `missing_evidence`. Positive and negative coverage both required.

Tests these two add, beyond the table further below:

| Test | Fails when |
| --- | --- |
| refuted versus undecidable | a refutation over present evidence reports `missing_evidence` |
| a reason reaches the gate | the completion gate's feedback omits why an obligation did not hold |
| the built tree declares its own needs | `dist/` references a package the manifest no longer ships |
| installed `init` then `judge` | the installed command cannot configure and judge a foreign workspace |

## Success criteria

Each names the command that decides it.

1. **An installed user can judge a workspace with one command.** From a fresh `npm install` of the
   packed tarball, `normproof judge` runs and exits with the verdict code. Verified by the installed
   package acceptance harness, not by a unit test.

2. **`normproof init` produces a working configuration.** In a workspace with no `.normproof/`, it
   writes the three files, and `normproof judge` immediately afterward reaches a verdict rather than
   an error.

3. **The generated configuration names nothing that does not exist.** Every `file` source in the
   generated manifest resolves; every `file-set` pattern has a matching directory. Asserted against a
   fixture workspace whose layout differs from this repository's.

4. **The packaged pack holds on a foreign layout.** A fixture project — different directory names, no
   `AGENTS.md` — is judged, and every obligation either holds or fails for a reason naming a real
   path in that fixture.

5. **`init` is idempotent and never overwrites silently.** Running it twice leaves the configuration
   unchanged; running it over an existing file refuses rather than replacing, unless told otherwise.

6. **The retired surface is gone from the package.** `np` no longer appears in `bin`, and the
   acceptance test asserting `np attach` / `np control` is retired with it rather than left asserting
   a command the package does not ship.

7. **The repository still passes everything.** Typecheck, full suite, build, package and dogfood
   acceptance, both benchmarks, `judge:self`, and a clean `git diff --exit-code` after CI's restore.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Judging a workspace | `src/adapters/sidecar-file/cli.ts` | the subcommand calls `runSidecarCli`; no second judge path |
| Gate entries | `src/adapters/{write-gate,completion-gate}/hook.ts` | invoked as subcommands, unchanged |
| Manifest shape | `src/contracts/sidecar/evidence-manifest-contracts.ts` | the generator emits what this validates, and validates before writing |
| Rule shape | `src/contracts/hooks/write-rule-contracts.ts` | same |
| Config location | `WRITE_GATE_CONFIG_DIR` and the completion gate's constants | one `.normproof/` convention, already shared by both gates |
| Packaging assertions | `test/package/package-acceptance.ts` | extended for the new `bin`, not duplicated |

Forbidden: a second judge entry point, a second manifest schema, an interactive prompt library, or a
generated file the existing validators would reject.

## New tests

| Test | Fails when |
| --- | --- |
| `init` writes a valid manifest | the generated file fails `validateEvidenceManifest` |
| `init` writes valid write rules | the generated file fails `validateWriteRuleSet` |
| `init` omits undetectable obligations | a generated manifest names a path the fixture lacks |
| `init` is idempotent | a second run changes the files |
| `init` refuses to overwrite | an existing configuration is silently replaced |
| subcommand dispatch | `judge`, `gate`, `init` stop resolving, or an unknown subcommand exits 0 |
| foreign-layout judgement | the packaged pack errors rather than judging a differently-shaped project |
| installed command runs | the packed tarball exposes no working `normproof` |

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; both benchmarks; `npm run judge:self`; documentation and
structure guards; `git diff --exit-code` after CI's restore step.

`rtk tsc` is not a substitute for `npm run typecheck`.

## Documentation

Update only the owners this change touches: `README.md` for the installed command, `STRUCTURE.md` for
new ownership, `product-line.md` for what the block delivered and did not, and `decisions.md` if a
decision is refined or deviated from — including this block's reordering of packaging ahead of pack
content.

No dated planning documents, execution diaries, or acceptance reports.

## Completion report

State: what a non-expert can now do and what still requires a human step; which obligations the
generated configuration covers and which it omits by design; success criteria met and any not met;
owners reused; the retired surface; deviations from the direction documents; complete check results;
and the commit identifier.

A criterion that was not met is reported as not met.
