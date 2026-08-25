# GOAL — Retire the Unreachable Clusters and Make the Pack the Single Source

## Provenance of this file

Drafted by the Agent at the operator's instruction, then executed against. The operator holds the pen. Two
consequences bind: the Agent must not weaken a criterion to make its own work pass, and self-graded success is
not proof.

The previous contents pre-registered the decay calibration and the gated comparison. Both ran. Their results
stand in `docs/deep-research/12-three-arm-results.md` and `assurance.md` §1.10–§1.12: on a catalogue-shaped
task the control violated the delegation ceiling in every run, the pack rendered as prose violated it in none,
and the gated arm was indistinguishable from prose. `C ≈ B < A`, the second row of D5's table.

This file supersedes that one. The numbers it quotes were re-derived against the working tree at `8dd490f`
rather than copied from the direction documents, and where the two disagree the derivation is recorded here
with the command that produced it.

## Objective

**Discharge the retirement the direction reassessment authorised, and build the one delivery surface the
comparison proved works.**

Two deliverables, in this order, because the second is measured on a repository the first has cleaned:

1. **The unreachable capability clusters are removed** — owners, tests, documentation locks, and barrel
   exports together — and the repository's own judgement is the acceptance number, not a line count.
2. **The norm pack compiles to prose.** Arm B's prose was hand-written in a test fixture. The product cannot
   ship the finding that beat its own gate until the pack itself is the source of that text.

Everything else in the direction documents' action sequence is either downstream of these two, or waits on a
decision this file records rather than takes.

## What the comparison settled, and what it did not

**Settled.** Norm *content* changes architecture. The pack's own sentence — "split a module that would exceed
it rather than letting one module accumulate behaviour" — was executed as a design instruction: arm B built
34–42 modules where the control built 8–12, and crossed the twenty-name ceiling zero times in five runs
against four of four. Exact one-sided p = 0.0079.

**Settled.** The gate as delivered has two independent ceilings, and fixing one leaves the other. The write
gate never judged a single write, because this host's agent wraps every patch in a Bash command and
`parseWriteGateHookPayload` recognises named write tools. The completion gate did judge — ten blocks across
five runs — but `decideCompletionGate` stands down on `already_blocked_once`, so it blocks once per increment
and then yields. Every complete gated run's final Stop allowed, and four of those five terminal states still
carried a violation the gate had just named.

**Not settled, and not to be restated as settled.** Whether in-session enforcement helps when it actually
enforces. The comparison measured a treatment stronger than its own frozen declaration (the obligation
shipped `blocking` where the preregistration said `advisory`) and still found nothing over prose — but at a
sample size the corrected statistic says was too small: eight per arm buys 0.80 power for full suppression,
and the frozen design bought six. `assurance.md` §1.12 and the preregistration's §9 carry both facts.

**One observation runs the other way and is not to be lost.** On the cycle class the prose arm shipped a
dependency cycle into its terminal state and the gated arm did not, after that arm's completion gate blocked
once on acyclicity and the agent repaired it. One run, no statistical weight, and the only place in the
experiment where in-session enforcement visibly changed an outcome.

## The retirement, derived rather than asserted

The direction documents put the retirement at "53 modules / 14,300 source lines + 19,757 test lines". That
figure does not reproduce. Walking the import graph from the real entry points — the four in
`tsconfig.build.json` plus the sixteen `src/`- and `test/`-rooted entries named in `package.json` scripts,
with a scan that crosses multi-line import statements — gives:

| Set | Modules | Lines |
| --- | --- | --- |
| `src/` total | 305 | 70,491 |
| reachable from the four shipped entries | **88** | — |
| reachable from shipped entries plus every script entry | **113** | — |
| outside that set — test-only or dead | **201** | **51,034** |
| no caller anywhere, tests included | 7 | 98 |

The 88 is the check on the derivation: `dist/` holds exactly 88 emitted modules, so the walk agrees with the
compiler. The seven with no caller at all are six barrel `index.ts` files and
`src/adapters/cli-supervisor/np.ts`.

**Three corrections follow, and each changes what the work is.**

**A directory is the wrong unit.** Eight directories hold both live and dead modules, so a
directory-level delete in any of them breaks the shipped build: `src/contracts/proof` (6 live, 2 dead),
`src/contracts/proof/evidence-admission` (2 live, 5 dead), `src/core` (8/1), `src/engine/gates` (1/1),
`src/manifest` (4/1), `src/policy` (5/1), `src/runtime/run-records` (1/3), `src/utils` (7/1). The named
clusters in the direction documents all happen to be fully dead, which is why the list is safe as far as it
goes — but it stops well short of the dead set, and the remainder cannot be taken by directory name. Retire by
module list, produced by the same walk, with the mixed directories handled file by file.

**"Test-only" is not "dead", and the difference is the whole altitude question.** Most of the 201 have tests;
deleting the module deletes the test. That is correct only where the owning capability has a recorded
retirement verdict — `14-origin-recheck.md` §4 for the supervisor clusters, and this file for nothing else. A
module is not retired here because a reachability tool could not find a caller. It is retired because a
capability was retired, and the tool only says where that capability's code is.

**The test-side cost is larger than recorded, and part of it is editing rather than deleting.** The union of
test files naming those clusters is **150 files / 52,959 lines**. Of those, **118 reference only retired code
and can go; 32 also reference live code and must be edited**. A plan that calls this "pure deletion" has
mis-scoped its largest component.

### The acceptance number is the repository's own verdict

`npm run judge:self` on the current tree is `partial` with **fourteen** proof gaps: one dependency cycle and
thirteen modules over the twenty-name ceiling. Classified against the dead set, **eleven of the fourteen sit
inside it** — the cycle is `agent-reconciliation/reconciliation-binding.ts → repair-result-store.ts →
repair-source-eligibility.ts → reconciliation-binding.ts`, and ten of the thirteen over-ceiling modules are
`cli-supervisor` (four), `operator-handoff/store.ts`, `proof-preview/index.ts`,
`proof-publication-store/store.ts`, `contracts/norm-sources/norm-source-contracts.ts`, and two under
`contracts/proof/`.

**Three survive, all shipped and all live**, and the retirement must not be reported as having fixed them:

| Module | Declared names | Ceiling |
| --- | --- | --- |
| `src/contracts/artifacts/artifact-contracts.ts` | 43 | 20 |
| `src/contracts/sidecar/sidecar-contracts.ts` | 27 | 20 |
| `src/contracts/base/interface-contracts.ts` | 25 | 20 |

So the criterion is exact and checkable: **fourteen gaps become three, `source_graph_is_acyclic` becomes
proven, and the three named survivors remain open.** The direction documents predicted the opposite — that the
ceiling failures would survive because "this repository has thirteen over-limit modules". Ten of the thirteen
are rent.

### The symbols to preserve

Three of the six symbols named for extraction do not exist under those names. Verified against the tree:

| Named for extraction | Actual |
| --- | --- |
| `deriveSubstantiveProgressFingerprint` | exists, `src/runtime/repair-control/identity.ts:153` |
| `deriveGateEquivalenceFingerprint` | exists, same file, line 149 |
| `publishSealedProofPublication` | exists, `src/runtime/proof-publication-store/production.ts:82` |
| `observeWorkspaceRevision` | **absent** — the workspace-revision owner exports `captureWorkspaceRevision` and `revisionsEqual` |
| `commitProofPublication` | **absent** — nearest are `validateCommitDurabilityRecord` and `confirmSealedCurrentPublicationDurability` |
| `inspectSealedProofPublication` | **absent** — nearest is `reconstructSealedPublicationExpectation` |

The two fingerprints are a clean extraction: `GateSemanticSnapshot` is declared in the same file and carries
five fields of primitives and string arrays, so the type travels with them and the extracted module imports
only `node:crypto`.

**They do not belong in `src/utils`.** AGENTS.md and STRUCTURE.md give that directory "narrow domain-neutral
helpers", and a fingerprint over obligation ids, missing and failed evidence ids, and failed verification
outcomes is proof semantics. `src/core` owns "host-agnostic proof state, evidence binding, proof gaps, verdict
derivation" — that is where an identity derived from a verdict's open gaps belongs.

Preserving the publication symbols is a separate judgement from preserving the fingerprints, and it is not
settled here: `publishSealedProofPublication` sits in a ten-module cluster whose other members are dead, and
whether the sealed-publication capability is retained is a capability decision. Where it is retained, retain
the whole minimal owner rather than lifting one function out of a durable-write path.

## The pack compiles to prose

No function in `src/` renders a profile as prose. Arm B's text is `calibrationNormProse()`, hand-written in
`test/experiment/tasks.ts`, and the render-equivalence test that was supposed to hold it to the pack was
vacuous once already — it asserted `toContain("function")`, which matched the words "must still function" in
the task body while the prose stated no ceiling at all. The compiler exists to remove the hand.

Placement is `src/engine`, which AGENTS.md gives "obligation evaluation, norm execution, gates, and
proof-related compilation". It reads a parsed profile and returns text. It performs no filesystem access, and
the existing engine-independence guards must still pass.

**The requirement that is easy to miss: the compiler must be total over the expression grammar.** An
expression kind it cannot render is a failure, not an omission — a renderer that silently drops a clause
reproduces exactly the prose-versus-pack tear it was built to prevent, and this project has already shipped one
consistency assertion that certified the gap it was written to catch. Unknown kind, unknown severity, or a
threshold the sentence template has no slot for must fail closed and name the obligation.

Rendering covers the grammar the packs actually use: `acyclic`, `groupSizeUnder`, `noDependency`, `none`,
`every`, `present`, `failed`, `compare`, `everyHasCounterpart`, `everyReferenceResolves`, and the `all`/`any`/
`not` combinators. `severity: advisory` renders as guidance and `blocking` as a requirement, because the
comparison's own defect was a document describing a severity its code did not implement.

Delivery is text on standard output and, on request, one file the operator names. It does not rewrite a host
configuration file, and that constraint is already stated by the owner: `src/adapters/cli/init.ts` records that
"a host's configuration belongs to the host — it may be shared across projects, and silently rewriting it is
precisely the class of action `AGENTS.md` requires confirmation for. So the hook wiring is printed for the user
to paste." The rendered prose is printed on the same terms. `src/adapters/cli` stands at six files against a
documented ceiling of eight, and STRUCTURE.md says what that tier is for: "a subcommand and its owner, not a
place for norm semantics".

## Spec-kit detection, with the paths corrected

The direction documents place `constitution.md`, `spec.md`, and `plan.md` under `.specify/`. That is not the
layout the tool creates. Verified against the project's own maintainer-answered discussion:

- `.specify/memory/constitution.md` — the project principles;
- `.specify/templates/`, `.specify/scripts/`, `.specify/extensions/`, `.specify/presets/` — the tool's own
  configuration and command infrastructure, **rewritten when the tool is upgraded**;
- `specs/<feature>/spec.md`, `plan.md`, `tasks.md` — the feature artifacts.

So `.specify/` is the detection signal and almost none of the evidence. Evidence entries point at
`.specify/memory/constitution.md` and `specs/**/spec.md`; nothing NormProof generates may be written under
`.specify/`, because an upgrade of that tool would silently delete it. The generated obligation is a presence
obligation over the constitution — that a project declaring principles has them where its own tool puts them —
and nothing more. Extracting structured constraints out of a plan document is a later question and needs no
new evidence source kind when it arrives.

## Continuous-integration output

The judgement already emits `open-obligations-summary.json`. Add one static-analysis-results format so a
pipeline renders gaps natively instead of parsing a private shape. It is a JSON schema, so it adds no runtime
dependency, and it belongs with the other artifact builders rather than in a new home. A flag on the sidecar
command selects it; the existing artifact stays byte-identical when the flag is absent.

## Conditional: the protocol surface

**This is specified but not authorised. It proceeds only on the operator's answer to the decision below.**

Serving the judgement over a protocol endpoint is the one delivery surface that reaches hosts with no hook
layer at all, and AGENTS.md already anticipates it: "Delivery surfaces — command line, hook, continuous
integration step, or protocol endpoint — are thin adapters over that one judgement path." Two facts decide how
it is built, and both were checked rather than assumed.

**The zero-dependency boundary is a pinned executable contract.**
`test/package/package-boundary.test.ts:38` asserts `expect(metadata.dependencies).toEqual({})`, and the
installed-boundary runbook states the archive "declares no runtime dependencies, so installing it compiles
nothing". Taking the reference software development kit as a runtime dependency fails that test, and AGENTS.md
forbids weakening a test to obtain a pass. So either the endpoint is written against the wire directly and the
boundary holds, or the operator authorises a project-level architecture change that relaxes it.

**The protocol revision in the direction documents no longer exists.** The current revision is `2026-07-28`,
and it removed the `initialize` and `notifications/initialized` handshake along with protocol-level sessions;
it makes `server/discover` mandatory for every server; it requires a `resultType` field on every result; and it
requires freshness and cache-scope fields on every list result. The sketch in the plan — request-schema
handlers, and an acceptance test that sends `initialize` before listing tools — describes a protocol that was
superseded. The reference TypeScript packages are mid-split into a beta line for this revision, which is a poor
thing to pin.

**The revision is also what makes the surface admissible, and without it the surface would be refused.**
`scope-control.md`'s "Not doing" table excludes a "resident daemon or long-lived server", and AGENTS.md says
"NormProof is invoked, not resident. A judgement must be reachable from a single stateless invocation over a
workspace, with no session to attach to and no process to keep alive." A protocol endpoint that held a session
would be that excluded thing wearing a different name. The revision that deleted the handshake and the session
leaves nothing for a session to hold. Each request carries its own version and capabilities; the endpoint answers from the
workspace and keeps nothing. Under the previous revision this surface would have had to argue with that
sentence. Under this one it does not.

**Recommendation, for the operator to accept or refuse:** write the endpoint against the wire — newline-framed
JSON-RPC over standard input and output, `server/discover`, `tools/list`, `tools/call`, the declared revision as
one constant — and keep the dependency set empty. Two tools are thin wrappers over paths that already exist: a
workspace judgement, and a single-file check that reuses the write-gate rule logic the host's tool vocabulary
kept it from reaching. A third, rendering the pack as prose, is downstream of the compiler above, which is why
this surface follows it rather than running beside it.

## Out of scope, each for a reason

- **The completion gate's multi-round loop.** It is described as a bounded counter plus a stored round state
  under `.normproof/out/`. That is not a small change: it moves re-entrancy ownership from the host into
  NormProof durable state, against the reason the current code gives for holding no counter — "the host owns
  re-entrancy detection, which is why the gate keeps no loop counter" — and against "invoked, not resident".
  Durable state that changes a blocking decision is proof-adjacent, so under the criticality tiers it would owe
  replay, conflict, and uncertainty coverage. **There is a cheaper shape worth costing first:** the progress
  fingerprint being preserved above distinguishes "the same gaps as last time" from "gaps converging" without
  storing a counter, if the prior fingerprint is recomputed from the last published summary rather than kept.
  Either way it is an operator decision, not an implementation detail.
- **Bash-wrapped patch parsing in the write gate.** Bounded and legitimate, and it is the only thing that would
  make the gate a gate on this host. It is excluded here because it is worth doing only together with a decision
  about the gate tier, and because the retirement changes the tree it would be tested against.
- **Re-running the gated arm.** Reusable arm A and arm B data make it a small experiment, but the corrected
  statistic sizes it at **eight per arm, not six**, and it is worth spending only after both gate ceilings are
  addressed. Fixing one and re-running would re-measure the other.
- **The false-positive rate over external repositories.** It needs the clean baseline this file produces, so it
  is next rather than now. When it runs it reports per class and names the exemption assumptions it inherits —
  the instrument's own first suspected false positive came from a Python-idiomatic exemption list, and a single
  aggregate rate would hide that.
- **The three surviving over-ceiling contract modules.** Splitting a live contract module to satisfy the
  repository's own advisory obligation is a structure change with no product driver, and this file will not
  create one. They are reported open.
- **Narrowing any obligation so the repository passes.** Unchanged from the previous goal and worth repeating.

## Success criteria

1. **The retirement is complete in the AGENTS.md sense**: for every retired capability, the owner, its tests,
   its STRUCTURE.md entry and file-count ceiling, and its barrel exports are gone together. No export and no
   documentation lock points at a removed module.
2. **Nothing shipped changed.** `dist/` is rebuilt and the four entry points still resolve; the package archive,
   import verification, installed package acceptance, and installed workflow dogfood all pass; both benchmarks
   report unchanged totals, and any benchmark diff that is not a timestamp is investigated before it is
   committed.
3. **`judge:self` reports exactly three gaps** — the three named live contract modules — and
   `source_graph_is_acyclic` is proven. If a fourth appears, it is reported, not absorbed.
4. **The retired set is stated as a module list with the derivation that produced it**, so the number can be
   re-checked rather than believed, and the mixed directories are named with the files taken from each.
5. **The prose compiler renders every expression kind the shipped packs use**, each with a positive test, and
   **fails closed on an unknown kind, an unknown severity, and a threshold it has no slot for** — each with its
   own negative test.
6. **The rendered text agrees with the pack it came from, by test**: every threshold, token list, and path
   pattern in the output is asserted equal to the profile's value. This is the check whose vacuous ancestor
   certified the gap it existed to catch, so it asserts values, never the presence of a word.
7. **The pack, not a fixture, is the source of the experiment's prose.** `calibrationNormProse()` either becomes
   a call into the compiler or is asserted equal to the compiler's output for the same three obligations. The
   comparison's arm B text and the product's rendered text must not be able to drift apart again.
8. **Spec-kit detection points at the real paths**, generates nothing under `.specify/`, and is proved by a
   fixture workspace with `.specify/memory/constitution.md` and `specs/<feature>/spec.md` present, plus one
   where `.specify/` is absent and detection stays silent.
9. **The static-analysis output validates against its published schema**, and the existing summary artifact is
   byte-identical when the flag is absent.
10. **The zero-dependency boundary is intact**: `package.json` declares no runtime dependency and
    `test/package/package-boundary.test.ts` passes unmodified. If the protocol surface is built, it is built
    without adding one, or the operator's authorisation to relax this is quoted in the completion report.
11. **If the protocol surface is built**, it declares the revision it implements as one constant, implements
    `server/discover`, and its acceptance test drives the wire it actually targets — no handshake that the
    declared revision removed.
12. **Every finding that stops work is recorded**, including a capability whose retirement turns out to have a
    live caller, an expression kind with no defensible sentence, and any place where this file's derived numbers
    fail to reproduce.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Reachability derivation | the walk recorded in this file | rerun to produce the module list; it agrees with `dist/` at 88 and that agreement is the check |
| Profile parsing and validation | `src/manifest` norm profile loading | the compiler consumes a parsed profile; it does not re-parse |
| Expression kind vocabulary | `src/contracts` obligation expression contracts | the compiler switches over the declared union so a new kind is a type error, not a silent omission |
| Single-file rule judgement | `src/runtime/write-gate/decision.ts` and `src/adapters/write-gate/facts.ts` | the protocol surface's file check calls them; it does not restate a threshold |
| Workspace judgement | the one judgement path behind the sidecar command | every delivery surface is a thin adapter over it |
| Gap summary shape | the existing open-obligations summary builder | the static-analysis format is a projection of it, not a second evaluation |
| Workspace detection | `src/adapters/cli/detect-workspace.ts` | extended with one signal, inside the eight-file ceiling |
| Progress identity | `deriveSubstantiveProgressFingerprint`, `deriveGateEquivalenceFingerprint` | moved intact with their snapshot type; not reimplemented |
| Experiment prose | `test/experiment/tasks.ts` `calibrationNormProse` | becomes a caller of the compiler or an assertion against it |

**Forbidden:** a second judgement path behind any delivery surface; a threshold restated in the compiler
instead of read from the pack; norm semantics placed in an adapter; a runtime dependency added without quoted
authorisation; `src/utils` used as the home for proof semantics; and any obligation narrowed to make this
repository pass its own judgement.

## New tests

- **Per rendered expression kind, one positive assertion on values** — the threshold, the token list, the path
  pattern — and not on the presence of a word.
- **Three negative cases for the compiler**: an unknown expression kind, an unknown severity, and a profile
  whose threshold has no slot in the sentence template. Each must fail closed and name the obligation.
- **Prose-versus-pack agreement over every shipped pack**, so a pack edited without the compiler being taught
  the change is caught by the suite rather than by a reader.
- **The experiment's arm B text tied to the compiler**, closing the drift the render-equivalence test was
  written to close and once did not.
- **Spec-kit detection, present and absent**, with the absent case asserting silence rather than a default.
- **The static-analysis artifact validated against its published schema**, and the existing summary asserted
  byte-identical with the flag absent.
- **The retirement's own guards updated, not deleted**: the dependency-direction guard, the structure test's
  directory shape, and the public-surface guard must all still constrain the tree that remains. A guard that
  passes because its subject is gone is only correct if its subject was retired; a guard weakened to pass is
  not.
- **If the protocol surface is built**: discovery, listing, and calling each with a valid and an invalid
  request; the declared revision asserted in the discovery result; and the file check measured against its
  stated latency budget on a representative file.

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package acceptance;
installed workflow dogfood; both benchmarks; `npm run judge:self`; `npm run measure:vacuity`; documentation and
structure guards; `git diff --check`; `git diff --exit-code` after the restore step.

Known artifact quirk, unchanged: the suite rewrites `generatedAt` under `test/fixtures/` and the benchmarks
rewrite `test/benchmark/`. Restore timestamp-only churn rather than committing it, and inspect any benchmark
diff that is **not** a timestamp — a previous delivery reported equivalence while four gap counts and a gap
kind had moved.

One check is specific to this task and must be run before and after: `npm run judge:self`, with the gap count
and the failing obligation ids recorded both times. Fourteen before, three after, and the cycle obligation
flipping to proven is criterion 3.

## Documentation

- `STRUCTURE.md` — the retired directories and their file-count ceilings removed; the compiler's owner and the
  detection signal placed; any new delivery surface given an owner and a ceiling before its second file exists.
- `docs/product-direction/assurance.md` — the retirement's derived numbers against the direction documents'
  numbers, the `judge:self` before-and-after, and the corrections this file records: the three absent symbols,
  the mixed directories, the test-side cost, and the superseded protocol revision.
- `docs/product-direction/decisions.md` — a decision for the delivery-surface set, since it changes which
  surfaces the product claims; a decision for the zero-dependency boundary if the operator relaxes it; and the
  completion gate's re-entrancy ownership recorded as open rather than as settled.
- `docs/product-direction/product-line.md` — the pack's status as the single source, and the gate tier's
  demotion to an optional surface, both already argued in the direction documents and not yet in the product
  line.
- `docs/product-direction/orientation.md` — the next-step list, which currently ends before any of this.
- `docs/deep-research/13-direction-reassessment.md` and `14-origin-recheck.md` — corrected where this file's
  derivation contradicts them, by appending rather than editing, keeping their record of what was believed.
- `docs/product-direction/norm-language.md` — only if the compiler reveals an expression the grammar cannot
  state in prose without one, which would be a grammar finding rather than a compiler bug.
- `AGENTS.md` — only if a long-term repository-wide invariant changes. The delivery-surface sentence already
  covers a protocol endpoint, so expect not.

## Completion report

State: Done, Partial or Blocked; the actual commit identifier; the retired module list with the derivation that
produced it and the mixed directories handled file by file; the test files deleted and the test files edited,
counted separately; the `judge:self` gap count and failing obligation ids before and after; which expression
kinds the compiler renders and which it refuses; whether the experiment's arm B prose is now compiler-sourced;
whether the protocol surface was built and under which authorisation and revision; validation commands and
results; criteria met and not met; transient failures and their investigation; push and remote continuous
integration status separately; and every remaining open decision named as a decision rather than as a risk.
