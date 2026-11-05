# Product Line

One product line. Every work block below serves the same primitive, and each has a falsifiable
hypothesis it must settle before the next one starts.

## The primitive

```
judge(norm pack, evidence) → verdict + unmet obligations + repair path
```

Three delivery tiers over one primitive, as set out in
[`checkpoint-architecture.md`](checkpoint-architecture.md): **judge** (standalone command),
**checkpoint** (in-session feedback), **gate** (in-session denial).

## Work blocks, in order

### Block 1 — Standalone judge

**Ship a command that judges a workspace against a norm pack and exits non-zero on unmet blocking
obligations.**

The floor for everything else. It is what runs in CI where no host exists, and it is what makes the
product independent of any host's hook surface.

Largely wiring rather than new construction. The evaluation kernel exists (~5.5k lines). A
file-in/file-out entry point exists at 165 lines. Bounded evidence collection exists inside the
supervisor and needs extracting.

- Two-file input: an evidence manifest declaring what to collect (engine executes it through its
  restricted readers) and a norm pack declaring obligations over the collected facts. The split is
  required — `AGENTS.md` forbids norm packs from performing filesystem access or command execution.
- Exit codes distinguish proven, not-proven, and could-not-judge. Never conflate the last two.
- Startup cost is a product constraint. Hooks invoke a process per event; a judge that takes a second
  cannot back a fast gate.

**Delivered.** The exit code now reports the verdict — 0 proven, 2 not proven, 1 could not judge — and
the judgement path refuses input without a norm profile rather than falling back to the legacy truth
kernel, so exactly one evaluation path reaches a verdict. Audit and advisory artifacts moved behind an
explicit opt-in so the default path stays cheap.

**Correction to this block's premise.** It described moving the sidecar entry "off the older
`sidecar-check-run` path onto the same kernel the supervisor's preview uses". That premise was wrong:
`sidecar-check-run` already called `evaluateCompiledRun` and `buildProofLedger`, and
`runtime/proof-preview` is not a kernel at all — it is a comparison harness that takes those same two
functions as injected parameters. The real second path was narrower: a fallback to
`legacy/truth-kernel` whenever input arrived without a task manifest. That fallback is what the
judgement path now refuses.

**Measured startup.** ~0.44 s cold, running the entry through `tsx`. Fine for Block 2, which fires
once per completion, and too slow for Block 5, which fires per write. Compiled output and a narrower
module graph are the levers; treat this number as the Block 5 entry cost to beat, not as a settled
budget.

**Still open in this block.** Nothing. The two-file input split is built: an evidence manifest
declares what to collect, a norm pack declares what must hold, and the collector executes the first
so the judge can evaluate the second. `examples/repository-judge/` runs it against this repository.

**Hypothesis: settled, and partially refuted as expected.** `norm-packs/repository-engineering-v0`
was authored and runs — the judge collects evidence from this workspace, reaches a verdict, and a
missing required file flips it to not-proven with exit 2 and a named gap. But the pack reaches only
the presence layer. Not one of the architectural rules `test/guard` and `STRUCTURE.md` enforce by
hand is expressible: layering, file ceilings, naming discipline, and coverage joins all need
predicates the format does not have. The measured gap list is in
[`norm-language.md`](norm-language.md) and is Block 3's requirements document.

Two format-level defects surfaced that were not anticipated: `severity` validates to `blocking` only,
so there is no diagnostic tier; and `type` is never read during evaluation, so it advertises domain
semantics that do not exist.

### Block 2 — Completion gate

**Block `Stop` while blocking obligations remain, returning them as structured feedback.**

The cheapest path to the full loop: one hook event, coarse granularity, full judge pass. It answers
`problem.md`'s completion question and it is where the existing checkpoint semantics — repair-control,
gate, admission, preview, publication — attach.

Host: Codex first, on the shared `decision: "block"` plus `reason` contract. See D8 in
[`decisions.md`](decisions.md) and the capability model in
[`checkpoint-architecture.md`](checkpoint-architecture.md). The same wire works on Claude Code
unchanged, so this block also produces the first host capability declaration.

- Feedback must be a located gap list with a repair path, not a refusal.
- Repair loop must terminate. A gap the agent cannot close must escalate to the user rather than
  cycle.
- CI must re-judge independently. The gate is a fast path, not the authority.

**Delivered.** The gate runs as a `Stop` hook on the shared contract: `decision: "block"` with a
`reason` carrying the named obligations and the evidence each still needs. `.codex/config.toml`
declares it for Codex, and the same wire works on Claude Code unchanged.

The advisory severity tier was unlocked first, because it is a prerequisite rather than a follow-up:
with `blocking` as the only tier, every obligation is all-or-nothing and a gap that cannot be closed
has no way to degrade. The kernel already carried a `partial` branch; what blocked it was one line in
the profile parser plus two places that treated any non-proven status as blocking.

**Hypothesis settled: blocking produces repair, not a stuck agent.** Termination does not rest on new
machinery. The host reports re-entrancy through `stop_hook_active`, so the gate blocks at most once
per turn and then yields, leaving the remaining gap to continuous integration. No loop counter was
added: `repair-control` already owns eleven stop reasons including `no_progress` and
`repeated_gate_decision`, and the host owns re-entrancy. Verified end to end — the same unmet state
blocks on the first Stop and allows on the second.

**Measured cost.** ~0.98 s per invocation, against ~0.44 s for the bare judge; the difference is
evidence collection and temporary artifact handling. Acceptable for a gate that fires once per turn,
and not viable for Block 5's per-write gate. That gap is Block 5's problem to solve.

**Deliberately not built.** No connection to `repair-control`'s durable multi-round loop. It is the
stronger mechanism, but wiring durable records, leases, and session identity into the hook path is
Block 2's scope creep, and the minimal form settles the hypothesis on its own.

**Scope boundary worth stating plainly.** The gate judges whether the *workspace* satisfies declared
norms. It does not judge whether the agent did what the user asked. `problem.md`'s completion question
is therefore only partly answered: answering it fully needs requirements that are themselves
decidable declarations, which is Block 3's language problem rather than something a gate can reach.

### Block 3 — Norm language

**Make adding a rule an authoring task rather than an engineering task.**

The only real differentiator, and the gate on every subsequent block including all breadth. Before
this block a norm pack was a configuration selector, not a declaration language: each new rule cost
TypeScript, which is why domain count could not grow.

Requirements came from Block 1's failure list, not from design in advance. Building the language
before the requirements exist is the mistake the audit found in the previous two attempts.

The open decision — a closed purpose-built grammar versus embedding an existing policy language — was
settled as D9 in [`decisions.md`](decisions.md): a closed grammar the project owns, because the
requirements needed a richer *predicate* set rather than general computation, and because three
`AGENTS.md` invariants are structural properties of a closed grammar and merely policed rules in a
general one.

**Hypothesis:** the obligation classes this repository needs are expressible declaratively without
granting norm packs I/O. Falsified if a material fraction still requires code.

**Delivered, and the hypothesis held.** An obligation states a rule as `expression` instead of
`closureId`; applicability is an expression over declared task facts instead of a seven-literal enum
with a branch per literal in `norm-engine.ts`. Five rules this repository previously enforced only in
TypeScript — the `src/core` file ceiling, no runtime dependency on adapters, no filesystem access in
proof accounting, filename discipline over the closure set, and an authority requirement — now live in
`repository-engineering-v0` and changed no engine file. Each one fails with the offending path named.

The qualification, recorded in full in [`norm-language.md`](norm-language.md): the layering rules
became expressible because the *collector* gained a content filter, not because the grammar gained
file reading. A file-set entry declares a literal substring and the collector narrows the set before
the obligation sees it. That keeps reading on the adapter side of the boundary and keeps the no-I/O
invariant structural — but a substring test is not a parser, so requirement 8's real form (transitive
reachability over a dependency graph) is still Block 4's work.

One condition was **removed rather than migrated**: `task.goal includes package.json scripts` matched
prose in the task goal, so wording a task differently changed which norms applied. Its obligation,
closure, registry evidence entry, and tests went with it.

### Block 4 — Architectural obligations

**Express the obligation classes that catch what code-level tooling cannot.**

This block is what makes the product target the measured gap rather than restating lint.

Priority obligation classes, drawn from the dominant defects in the controlled study:

| Class | Catches |
| --- | --- |
| Dependency direction | unstable dependencies; layer inversion |
| Cohesion after split | the **modular mirage** — files split, cohesion not following |
| Delegation vs centralization | logic accreting into manager classes rather than delegating |
| Reuse before reimplementation | invocation logic rewritten inline instead of wrapped — the copy-paste style that inflates volume |
| Volume ceilings | directory/file/function ceilings, as the crude but effective proxy for the r=0.94 relationship |
| Coverage obligations | durable mutation requires replay, conflict, and uncertainty cases |

**Hypothesis:** these are decidable from bounded static evidence. Partly settled by prior art —
architecture fitness function tools already assert dependency direction, layering, and cycle freedom
deterministically across JVM, .NET, Python, and JS/TS ecosystems. Dependency direction and volume
ceilings are near-certain. Cohesion-after-split is the genuinely uncertain one and should be
attempted early, because it is the closest to the modular mirage and the least covered by prior art.

**Partly delivered.** Dependency direction, transitive reachability, and cycle freedom are obligation
classes now, over a `module-graph` evidence source that collects the declared import graph of a
matched module set. Five of `STRUCTURE.md`'s eight layer rules are stated in
`norm-packs/repository-engineering-v0`; the `test/guard` regular expression that asserted the same
rule was retired rather than kept beside them. Volume ceilings shipped in Block 3 as count
obligations. Per-obligation firing counts are recorded in every ledger, which is D5's precondition
for reading the three-arm experiment.

Two results worth carrying forward. Reachability is measurably more than a content search — on this
repository's graph a direct check finds one `src/engine` to `src/legacy` edge and the reachable form
finds two, the extra being a real two-hop path. And the graph surfaced six dependency cycles nobody
had recorded, including one inside `src/core`; that obligation is advisory, because a true finding
discovered on day one should not block the run that found it.

**Deferred, then split by measurement.** Cohesion — the modular-mirage class, and the one this block
called the uncertain one — was deferred, and the reasoning is recorded as a deviation against D4 in
[`decisions.md`](decisions.md): D5 needs firing counts before its experiment can distinguish a cheap
norm-content failure from a fatal thesis failure, and building the least certain obligation class
before the experiment can read it risks spending a block on rules the experiment cannot interpret.

That condition was met on 2026-08-23, for one of the three classes rather than all of them, and by
measurement rather than by override. A calibration counted the classes an external audit found dominant
at system scale — in the experiment harness, with no product code and no arms — and one fired: a generated
module reached 39 declared function-like names and then 61 as its codebase grew from 707 to 1,103 lines,
with its file count never moving. `assurance.md` §1.10 carries the numbers.

So **delegation shipped** as the pack's nineteenth obligation: a `module-functions` evidence source and a
`groupSizeUnder` term bounding declared names per module at twenty. Advisory, for the same reason the cycle
rule is advisory — it names 13 modules in this repository on the day it shipped.

**Measured precision and disposition per class (2026-08-25 measurement across 823 modules / 182k lines)**:
- **God module (`functions > 20`)**: **0.0% FP rate** (13/13 true violations, 100% precision). **Closed.** The three modules on this repository were consolidated and split, taking declared God modules from 3 to 0 and reaching `proven` on `judge:self`.
- **Unstable dependencies (`I > 0.8, edges >= 5`)**: **51.2% FP rate** overall (22/43; all 22 FPs are $C_a=0$ leaf entry points where $I \equiv 1.0$ mathematically). **Promoted.** When restricted to internal modules with $C_a \ge 1$, precision is **100% (21/21, 0.0% FP)** with the leaf exemption stated (D16).
- **Hub-like dependencies**: **No population** (0 triggers across 4 repositories). **Unexercised.** Kept unshipped until a codebase with a genuine central hub is measured, avoiding vacuous rules (D17).
- **Scattered functionality (`name in >= 3 modules`)**: **100.0% FP rate** (86/86 FPs). **Retired.** Name-equality without semantic clustering catches ubiquitous local helpers (`is*`, `require*`, `fail`, `parseArgs`). Retired from candidate packs pending AST clustering or lexical exclusion grammar (D15).

**Two packs, two jobs.** `repository-engineering-v0` is this repository's own self-description — nineteen
obligations over its layers, documents, and guard directory. It stays as the dogfood subject and the vacuity
harness's fixture; it is not a starting point for anyone else, and `init` does not offer it. The product's
default is the **generated** pack: three obligations (cycle freedom advisory, graph soundness blocking,
and a baseline-relative module-function ceiling advisory). Source-volume judgement is retired;
bounded collection still reports typed resource failures. See D19 for membership and D20 for the bound.

The honest limit on what did ship: edges are **declared, not resolved**. The collector scans static
import and export specifiers, so a path alias or dynamic import produces no edge. Sound for rules
about the direction an author wrote; incomplete for a workspace built on aliases.
### Block 5 — Fast gate

**Deny a violating write before it lands.**

Only after Blocks 1–4. Requires a judge fast enough for per-write invocation and obligations
decidable from tool input plus cheap facts.

Wire: `permissionDecision: "deny"` plus `permissionDecisionReason` on `PreToolUse` — identical on
Codex and Claude Code. Never `continue: false`, which Codex rejects on this event.

- Overhead budget: an always-on evidence gate measured roughly 8.3% wall-clock overhead in a
  comparable system. Beyond that order of magnitude the gate will be disabled, and a disabled gate
  has no effect.
- Every tightening has a cost. A comparable hardening measurement moved attack success from 39.2% to
  16.7% while benign pass rate fell from 76.1% to 65.2% (−10.9pp, p=0.011). **False-rejection rate
  must be reported alongside every tightening**, or the gate is hiding its own regression.
- The gate is an attack surface. In one measurement, adding a naive runtime verification signal
  dropped precision from 45% to 9% because the agent attacked the sentinel. Evidence the gate reads
  must be what deterministic readers observe, never what the agent reports about itself.

**Hypothesis:** prevention at write time reduces architectural smell accumulation relative to
completion-gating alone. This is the central product claim and
[`evaluation-plan.md`](evaluation-plan.md) exists to test it.

**Delivered, and the latency question is settled.** The gate runs on `PreToolUse` and emits
`permissionDecision: "deny"` with `permissionDecisionReason` — never `continue: false`, which Codex
rejects on this event. Measured on this repository: **39–50 ms** per invocation across all four
paths, including the one that lists a directory. The 8.3% overhead figure above was the number to
beat; the gate's own work is a few milliseconds on top of Node's ~30 ms start.

Getting there required a packaging fix rather than an algorithmic one. `tsconfig.build.json`
compiled exactly one entry, so the judge CLI and the completion gate shipped as TypeScript and paid
`tsx`'s ~380 ms cold start per invocation. Compiling them cut the completion gate from ~890 ms to
~525 ms; the write gate was built compiled from the start.

**The design decision that makes it affordable.** The gate judges the *proposed write* — its path
and its declared imports — rather than collecting the workspace, which measured ~375 ms and is
dominated by a module graph that reads all 296 source files. It also should not collect: the
workspace does not yet contain the write being judged, so a collecting gate would be judging the
past.

The cost is stated rather than hidden. A per-write rule sees one file. Layer direction is decidable
this way because the rule is per-edge — the write declares its imports, and the layer of each end is
a function of its path — but **transitive reachability is not**, and the gate does not pretend
otherwise. That obligation stays with the completion gate and CI, which judge a workspace that
exists.

**Four rule classes, each with a denied and an allowed case:** forbidden import, directory ceiling,
path boundary, filename discipline. Each denial names the rule, the path, what specifically tripped
it, and the repair — a refusal without a repair path produces an agent that retries the same write.

**False rejection is a test, not a note.** `product-line.md` requires every tightening to report its
cost, so a benign corpus of eight ordinary writes asserts zero denials. A tightening that raises that
count fails the suite rather than being discovered as a complaint about the gate.

**A drift the tiers would have hidden.** A guard asserts the write rules and the norm pack agree —
same rule identities, same ceiling number. It failed on first run: the gate's filename rule judged
every path while the pack's obligation judges only the closure directory, so the gate would have
denied writes CI accepts. The rule gained a `pattern` scope and now covers exactly its obligation's
span.

**Deliberately not built.** No `updatedInput` rewriting of a rejected write — the gate denies and
explains; proposing corrected content is a different product decision and settles no hypothesis here.
No `PostToolUse` checkpoint tier, which is a separate budget and separate obligations.

### Block 6 — Packaged norms for non-experts

**Ship norm packs that require no authoring.**

`problem.md`'s target user configures nothing. This block is what serves them, and it cannot start
before Block 3 makes authoring cheap.

Do not plan for community-contributed packs. The evidence is consistent: a leading rule ecosystem
with 6,096 rules has 82.8% authored by the vendor and only five third-party authors in its index; a
data-validation project accumulated five community domain packages in nine years; a widely adopted
hook framework abandoned its centralized registry because maintenance quality did not scale. Write
them, or absorb existing corpora wholesale.

**Delivered, with the block's order reversed on measurement.** This block was framed as "ship norm
packs that require no authoring", which assumes authoring cost is the only barrier. Measured on the
tree, it was not: the packaged binary was `np`, the retired terminal supervisor; none of the three
tiers had a command; and the one real pack named `AGENTS.md`, `STRUCTURE.md`, and `src/engine/proof/closures`
— a layout no user's project shares. **Packaging is upstream of content**, because a better pack reaches
nobody who cannot invoke the judge. So the work ordered itself: a command first, generated
configuration second, portable pack content third.

`normproof` is now the one packaged command, with `init`, `judge`, `gate write`, and `gate stop`.
`normproof init` detects what a workspace observably is — which directory holds source, which file type
predominates, which subdirectories exist — and writes an evidence manifest, a pack, a judge input, and
an explicitly empty write-rule set. Workspace graph and baseline obligations have no equivalent
per-write rule; operators must author pack-backed write rules before that gate is configured. It never overwrites, and re-running it changes nothing.

**The generated pack has three source obligations:** cycle freedom, graph soundness, and a
baseline-relative module-function ceiling. An observed constitution also earns an existence obligation. Dependency direction is **not** generated — which layer may depend on which is a claim
about a project's architecture, not something a generator can observe — so `init` names the detected
layers and says so. A cycle rule is skipped entirely when the source extension is one the graph
collector cannot scan, because an empty graph makes the rule vacuously true, and a rule that cannot
fail reports success it never established.

**What the block found that reframed it.** The generated pack asserts over evidence the collector
reliably produces, so nearly every failure in it is a *refutation* rather than a gap — and the judge
reported refutations as `missing_evidence`, which the completion gate rendered as "needs evidence:
`source_module_graph`". For a non-expert that is the worst available output: it asks for a fact that is
already present and names no cycle. So an expression obligation now separates the two — `missing` when a
named fact was absent, `failed` with `contradictory_evidence` when every named fact was present and the
rule still did not hold — and the gate renders the reason, bounded per obligation. Neither gap kind was
new; the contract already had both.

**Retired with the packaging change.** `np` left `bin`, and with it the compiled supervisor tree, the
installed terminal and publication acceptance, the installed supervisor dogfood, and
`@lydell/node-pty` as a runtime dependency — the built tree references it nowhere, so a consumer was
compiling a native terminal they could never invoke. The package now declares no dependencies and the
archive holds 97 entries. The supervisor source and its source-level tests are untouched: D2 retires the
transport, not the role.

The installed-workflow dogfood changed subject rather than disappearing. It now judges this repository
through the installed command and requires the same verdict status, exit code, and evaluated obligation
identities as source execution, then drives both gates against this repository's own rules. That is a
strictly stronger check for the current product line than proving a retired transport still attaches.

**Hypothesis settled: packaged norms serve a user who configures nothing.** From a fresh install of the
packed archive, `init` then `judge` reaches a verdict on a workspace whose layout is not this
repository's, and a planted dependency cycle exits 2 with both offending paths named. One manual step
remains and is intended: the hook configuration is *printed*, not written, because a host's
configuration file belongs to the host.

**Deliberately not built.** No interactive prompts — a generator that asks questions is configuration
by another name. No editing of host configuration files. No second domain; that is Block 7. And no
dependency-direction obligation inferred from directory names, because inferring one would be the
generator asserting an architecture the user never declared.

### Block 7 — Second domain

**Only after Blocks 3 and 6.** Breadth is the destination; the language is the gate.

The structural signal generalizes — every domain has structure — and the domain research under
`docs/research/` remains valid input, data analysis especially since it is the most codified. But the
depth-first evidence is strong: the supply-chain framework's first version spanned multiple domains in
one ladder, identified that as an adoption obstacle, and cut to a single domain for 1.0; the leading
rule ecosystem's 6,096 rules are all one domain scaled across languages.

**This block's premise was measured and found false, which changed what it is.** "Second domain" assumes
one domain exists. Four do: `norm-packs/` holds repository-engineering, software-completion,
data-analysis, and paper-writing packs, the last three in review and non-review pairs. What does not
exist is any of them stated declaratively — **32 of the 49 obligations across the six packs still name a
`closureId`**, and only `repository-engineering-v0` uses expressions at all. So breadth was never the
gap. The gap is that every domain except this repository's own still costs engine TypeScript, which is
the exact cost D6 said the norm language would remove.

That makes the useful question falsifiable: not "can a fifth domain be added" but **"can an existing
domain be migrated off compiled closures?"** A migration either retires 23.4 KB of engine code or names
what stops it.

**Measured answer: one missing predicate stops it, and the measurement is the deliverable.** Block 3's
grammar was built from Block 1's failure list, which came from this repository's own norms — layering,
ceilings, filenames, cycles. Those are properties of path sets and graphs and the grammar fits them
exactly. The review domains assert over documents with records, and two things are missing:

1. no expression can read a record's field — fixable by a *collector* projection, with no new
   expression, per the format/rule split;
2. nearly every record obligation decides status by resolving the evidence identities a record itself
   declares against the run's evidence map — `bindClaimsToEvidence` — and the grammar has no term for
   that at all.

The second is the binding one, and it is **one** predicate rather than thirteen unexpressible rules: the
thirteen differ only in which records they select and agree on what they then require. A term meaning
"for every member of this record set, the evidence it declares is present" makes most of them expressible
in one move. Requirements 16 and 17 in [`norm-language.md`](norm-language.md) record both, with the
reasoning.

A third constraint was found with them: these obligations emit per-record **claim bindings** that the
ledger, the context bundle, and the next-action request all consume, and that per-case fixtures assert by
claim identity. An expression returns a boolean, the evidence it consulted, and a prose reason capped at
five offenders. So a declarative obligation over a set must also attribute its failure to the members
that caused it, structurally, or migration would trade a real proof artifact for a shorter pack.

**Deliberately not built, and this is the correction.** No half-migration: only trivial presence
obligations are expressible today, they are one-line closures, and migrating them would leave both packs
mixed for no gain while landing a record projection that nothing uses. No new expression kind added
speculatively ahead of the migration that would exercise it. And no fifth domain, because adding one in
the compiled style would pay the cost this block exists to remove and settle nothing.

**What the next block is, sized against the measurement rather than against the roadmap.** The record
projection (requirement 16), the record-evidence predicate (requirement 17), structured member
attribution so claim bindings survive, then the two review packs migrated with benchmark equivalence as
the proof, then a fifth domain as the cheap confirmation. That is a coherent block; "add a domain" was
not.

**The design is settled, from outside evidence rather than invention.** Two independent systems solved
the same shape, and one failed at it instructively:

- Compiling declarative constraints to SQL renders "the identities this record declares must be present"
  as an **anti-join** — a left join plus a null check — and defines satisfaction as the query returning
  the empty set. The same query that decides the constraint projects the identifiers of the violating
  records. Attribution is free because it is the same operation.
- Rego added universal quantification as a first-class keyword after roughly two years of design,
  because authors emulating it with double negation or comprehensions **wrote for-all conditions that
  were not**. Its `every` still gives no binding for the offending member; materializing violators needs a
  different construct. And OPA treated per-evaluation tracing of the quantifier as a ship blocker.
- CUE treats precise attribution of a quantifier failure as infeasible, because comprehensions evaluate
  lazily, and recommends degrading to a vague message rather than emitting a specific wrong one. A real
  defect there reported "incompatible list lengths (1 and 1)"; the second attempted fix passed every unit
  test and still reported "4 and 4" for a six-element expansion.

So requirements 16 and 17 are **one design, not two**: project the records in the collector, make the
join a data-layer operation whose result set *is* the offending members, and let the predicate be "that
set is empty". This avoids CUE's failure mode by construction and keeps the grammar closed.

Three semantics must be decided in writing before any code, because a closed grammar cannot leave them
implicit and each has a documented wrong answer:

1. **Empty domain.** Rego makes universal quantification over an empty set vacuously true. For this
   project that is the dangerous default — it is the vacuous-pass failure `normproof init` already refuses
   to create when it skips an unscannable module graph. Decide explicitly, and prefer failing closed.
2. **Explicit domain.** Rego mandates the domain be declared rather than inferred, because a bare domain
   admits several incompatible readings; its maintainer enumerated three for one expression.
3. **Negation over a quantifier.** Rego forbids it outright and requires a rewrite. A grammar with `not`
   must say what negating a quantifier means.

Two scope cautions, also from evidence. JSON Schema kept cross-document referencing out of its core spec
for over two years, and its editors' rule is that partial multi-source support pushes users to
denormalize unrelated data into one document to reach the feature — so shipping this as "claim maps only"
invites exactly that pressure. And expressiveness costs safety: in an authorization-engine comparison the
most expressive language accumulated the most failures, while Cedar deliberately omits regular
expressions on safety grounds. Omitting a predicate class remains a legitimate answer.


**Delivered.** Requirements 16 (record projection) and 17 (`everyReferenceResolves` join predicate) delivered. All 13 review obligations migrated off compiled closures into declarative expressions. The two review closure files (`data-analysis-review.ts` and `paper-writing-review.ts`, ~23.4 KB) deleted from the engine. Both benchmarks (`benchmark:run` and `benchmark:cross-domain`) pass with byte-for-byte verdict and artifact equivalence. Module graph soundness closed by recording unresolvable specifiers and asserting completeness via `source_graph_has_no_unresolved_specifiers` in `repository-engineering-v0`.
### Block 8 — Measure the claim

**Run the three-arm experiment.** Control, prompt-delivered norms, gate-enforced norms; same model, same
tasks, same repetitions; structural metrics computed independently of NormProof.

This is not a new idea — [`evaluation-plan.md`](evaluation-plan.md) has specified it in full since before
Block 3, says a crude version was runnable after Block 2, and states that only one of its four outcomes is
fatal. Six blocks have shipped without it. **The central causal claim of the product is therefore
unmeasured**, and D5 cannot be read at all.

What this block builds is small: a harness that runs N tasks under three arms reproducibly, and a metric
computation that does not import NormProof. What it produces is the one thing no amount of further
engineering can substitute for.

**Hypothesis:** gating at checkpoints reduces architectural decay that prompt-delivered norms do not.
Falsified if arm C matches arm B — at which point the differentiator collapses to "ship the norm packs,
drop the gate", which `evaluation-plan.md` already describes as a materially smaller but real product.

Two additions to the plan, from later evidence: measure **net codebase impact**, because repair
aggressiveness was measured inversely related to net quality and the most aggressive agent introduced 140
new smells; and sample **blocked and failed runs**, not only completed ones, because reward hacking occurs
on runs that fail their checks and an evaluation that inspects only passes undercounts circumvention.

**Partly delivered, and the part that landed is the part the experiment could not be read without.** D5
requires firing counts as mandatory instrumentation, and they existed — but a firing count of zero is
ambiguous between "the workspace complies" and "the rule could never fail", and sixteen of seventeen
obligations report zero on the only workspace they were written for. An arm C showing no effect would have
been unreadable for the same reason.

`npm run measure:vacuity` closes that. For each obligation, a declared counter-example — a workspace state
that should make it fail — is applied to a copy of the manifest-named paths and judged through the real
entry. **Result: 16 of 17 have teeth, 0 are vacuous**, and the seventeenth already fails at baseline so
mutation cannot attribute anything to it. The sixteen silent obligations are silent because the repository
complies. One clause of one obligation is unfalsifiable by construction — authority is established by the
collector and a manifest cannot claim its own — and that is recorded rather than left looking covered.

**Now run, and underpowered.** Subagents resolved the contamination blocker: a subagent inherits this
session's tools, not its knowledge, and the auto-loaded `CLAUDE.md` names no norm. Nine runs — three tasks ×
three arms — produced **zero violations in every arm**. That is not "gating adds nothing"; it is the third
row of the interpretation table fixed before the runs. The decisive detail: **arm C's gate never fired**,
because there was nothing to deny, so arm C was operationally identical to arm A and the treatment was never
applied. Reporting "C ≈ B" from data containing no instance of gating would have been the easiest available
mistake.

Why: 2,458 control-arm lines across three tasks is far below the volume at which decay appears — this
project's founding measurement puts lines-to-smells at r=0.94 — and each task text *named its directory
layout*, so the structural decision most likely to go wrong was made by the prompt. The design requirement
this measures, for whoever runs the full experiment: tasks large enough to decay, or extension of an
existing codebase where structure is inherited rather than dictated. Full result in
[`assurance.md`](assurance.md) §1.7.

**Previously not delivered for a different reason, now resolved.** The arms
differ only in how the norm reaches the agent, so arm A must be an agent that does not know the norm. The
Agent that authored these packs cannot un-know them, which makes its arm A contaminated and its arm C
advantage unmeasurable — the same independence argument this plan already makes about the metrics, applied
to the subject. A contaminated number is worse than none, because it would be cited. The operator procedure,
and the division between what the repository supplies and what it must not, is written into
[`evaluation-plan.md`](evaluation-plan.md).

**Deliberately not built.** No structural-metric implementation: it must be independent of NormProof, and
building it here by NormProof's own author satisfies the letter and defeats the purpose. No agent-driving
harness whose runs cannot be executed in-repository, which would be scaffolding.

### Block 9 — Resolve the limbo

**Decide, per subsystem, whether the checkpoint semantics are wired into the gate path or retired.**

[`assurance.md`](assurance.md) §3.5 measured the position: 217 of 308 source modules — 52,819 lines — are
unreachable from any shipped entry, and that set contains everything
[`scope-control.md`](scope-control.md) marks **keep**. `repair-control` has 25 modules and ships none;
`proof-publication` 26 and ships none. D2 is half-executed: the transport was un-packaged in Block 6, and
the semantics it was hiding were never connected to anything.

The decision rule, so this block terminates: **a subsystem is wired only if a shipped surface calls it by
the end of this block. Otherwise it is retired.** Limbo is not a third option — it is the state that
produced this block.

**Why after Block 8, not before.** The right answer depends on the experiment's outcome, which is the
clearest case in this document for measuring before building. If arm C wins, a gate denial needs a repair
loop and `repair-control` is exactly that loop, already written — wire it. If C matches B, the gate
collapses to a judge and a repair loop has no caller — retire it. Choosing now would be guessing, and
guessing wrong costs either 6,140 lines of salvage or a block spent wiring something the next measurement
retires.

**Closed, 2026-08-25, by the second branch.** The comparison ran and arm C matched arm B, so the repair loop
had no caller and was retired. `9761fd3` removed 198 source modules and 162 test files — `src/` from 305
modules and 70,186 lines to 107 and 19,956, `test/` from 267 files to 105 — and took the repository from
fourteen proof gaps and one dependency cycle to three gaps and none. What was kept out of the cluster is the
part that was never about transport: the progress fingerprint, now at `src/core/progress-fingerprint.ts`,
which distinguishes repair that closed a gap from repair that moved without closing one. The block's own
decision rule is what made this terminate — limbo was not a third option, and the subsystem that no shipped
surface called is gone.

**What replaced the wiring.** Not nothing. The finding the comparison produced was that the pack's prose
changes decomposition, so the pack became the single source and `src/engine/norm-prose-compiler.ts` compiles
it. That is the tier ordering D12 records: prose, judgement, continuous integration, and the gates where a
host supports them — four surfaces over one judgement, with the gate as one of them rather than the
differentiator. The gate keeps its two measured ceilings on the record: a payload parser that never sees a
shell-wrapped write, and a completion gate that stands down after one block (D13).

**Prerequisite measurement, and it splits this block into three decisions rather than one.** Checked after
Block 8:

1. **The limbo is one connected cluster, not a set of independent modules.** `proof-preview` looked
   superseded by the completion gate's own gap renderer, but it has live importers inside the cluster —
   `cli-supervisor/command-handler.ts` imports its output projection, and there are `core/proof-preview` and
   `runtime/proof-preview` layers beneath it. Nothing here can be retired alone; the unit of decision is the
   cluster. This corrects the assumption that the unreachable set could be picked apart module by module.
2. ~~**The legacy fallback is reachable only from superseded callers.**~~ **Closed 2026-08-16, by a
   different route than this predicted.** The finding framed the fallback as reached *by callers*, so the
   fix looked like retiring `pi-shadow` and `virtual-host`. It was actually selected by an *input
   condition* — an absent task manifest. Requiring the manifest closed the path; `virtual-host` always
   built one, and only pi-shadow's optional read of `task.json` had to change. `src/legacy` is deleted and
   both callers remain. A second door the audit had not found, `enableLegacyCompatibility` in
   `evaluateCompiledRun`, went with it.
3. **`pi-shadow` is a development surface, not dead code.** It owns ten npm scripts, including
   `fixtures:regen`, whose determinism a test asserts. So it is neither product nor retirable-by-default:
   retiring it means retiring those scripts and the serialized fixtures they regenerate, which is an
   operator-facing decision with its own evidence.

So this block resolves **three** questions with different evidence needs: the cluster (waits on the
experiment), the two superseded runners plus the legacy fallback (decidable now), and the development
scripts (an operator question). The wire-or-retire rule applies to each independently, and only the first
is blocked.

### Block 10 — One matcher

**Collapse six glob implementations into one owner.**

Small, and proof-critical rather than cosmetic. The write gate and the judge must agree on what a pattern
matches or the gate denies writes continuous integration accepts — Block 5 recorded that exact drift and
added a guard, but the guard compares rule *declarations*, not *matchers*. Six matchers under one
obligation to agree is a defect waiting for a `**` handled in one and not another.

This one is unordered relative to the rest: it is a day of work, it removes a live hazard, and nothing
else depends on it.

**Delivered.** Four byte-equivalent copies — the expression evaluator, the write-gate decision, the
write-gate fact collector, and the evidence collector — now import one owner, `src/utils/glob-pattern.ts`.
The semantics are pinned by test rather than left to agreement: single star stays inside a segment, `**` is
meaningful only as a whole segment and `a/**` also matches a bare `a`, metacharacters are escaped so a
pattern cannot smuggle in a matcher, and the match is anchored at both ends. A guard asserts exactly one
definition exists in `src`. Cross-domain benchmark output is byte-identical, so no verdict moved.

**One divergence was deliberately not resolved,** and it is the more interesting half. A fifth matcher in
`src/utils/wildcard-matcher.ts` walks characters instead of segments and disagrees on measured inputs:
`src/**` does not match a bare `src` there, and `a**b` **does** match `axx/yyb` — its `**` crosses a path
separator mid-segment, so a pattern meant to stay inside a directory can escape it. Its only caller is the
mutation closure, reading task-manifest allowlists. Changing a proof closure's matcher changes verdicts, so
it needs its own positive and negative evidence rather than being folded into a consolidation. Recorded in
[`assurance.md`](assurance.md) §3.6 as the next matcher question.

## Execution order, and why it is not the numbering

Block identity is stable; order is a judgement that the measurements above changed.

| Order | Block | Why here |
| --- | --- | --- |
| 1 | **10 — one matcher** | live proof hazard, one day, blocks nothing |
| 2 | **8 — measure the claim** | it is unmeasured after six blocks, it is cheap, and its outcome changes what blocks 7 and 9 are worth |
| 3 | **9 — resolve the limbo** | the wire-or-retire answer depends on Block 8's outcome; 70% of the source is unreadable until it lands |
| 4 | **7 — the record join** | the largest, and the least urgent: breadth is worth less if Block 8 refutes the mechanism, and worth more if it confirms it |

The general principle this reordering follows, stated so it can be applied again: **when a cheap
measurement would change the value of an expensive block, the measurement comes first.** The roadmap
ordered by capability; six blocks of capability later, the binding constraint is evidence.

## Out of the line

| Not doing | Why |
| --- | --- |
| Terminal ownership, PTY, screen parsing | excluded by `AGENTS.md`; the hook surface makes it unnecessary |
| Resident daemon or long-lived server | hooks invoke per event; the judge must be startable, not resident |
| Operator handoff, attach, socket control | the transport the hook surface replaces |
| Model-based judging | deterministic evaluation measured highest precision (83.8% vs 69.8% best of twelve model judges) and resists injection |
| Hosted service | a comparable project's hosted layer shut down while its library survived |
| Editor plugin, TUI, dashboard | no verification tool in the reference set adopted these as its primary surface |
