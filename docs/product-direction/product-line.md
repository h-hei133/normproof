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

**Not delivered, and deliberately so.** Cohesion — the modular-mirage class, and the one this block
called the uncertain one — is deferred. The reasoning is recorded as a deviation against D4 in
[`decisions.md`](decisions.md): D5 needs firing counts before its experiment can distinguish a cheap
norm-content failure from a fatal thesis failure, and building the least certain obligation class
before the experiment can read it risks spending a block on rules the experiment cannot interpret.
Delegation and reuse obligations are also unbuilt.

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
per-write rules against those paths only. It never overwrites, and re-running it changes nothing.

**The generated pack is deliberately smaller than the hand-authored one, and that is the result rather
than a shortfall.** Three obligations at most: a volume ceiling, cycle freedom, and filename
discipline. Dependency direction is **not** generated — which layer may depend on which is a claim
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

## Out of the line

| Not doing | Why |
| --- | --- |
| Terminal ownership, PTY, screen parsing | excluded by `AGENTS.md`; the hook surface makes it unnecessary |
| Resident daemon or long-lived server | hooks invoke per event; the judge must be startable, not resident |
| Operator handoff, attach, socket control | the transport the hook surface replaces |
| Model-based judging | deterministic evaluation measured highest precision (83.8% vs 69.8% best of twelve model judges) and resists injection |
| Hosted service | a comparable project's hosted layer shut down while its library survived |
| Editor plugin, TUI, dashboard | no verification tool in the reference set adopted these as its primary surface |
