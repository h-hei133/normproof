# Decisions

Settled decisions, with the reasoning that settled them. This file exists so a decision does not get
relitigated from scratch, and so a decision made on evidence is not later reversed on impression.

Format: what was decided, why, what would reverse it. A decision with no reversal condition is not a
decision — it is a preference.

---

## D1 — The product claim is change cost, not latent defects

**Decided.** The claim is: *this structure will cost more to change and will break more often.* The
project does **not** claim to detect defects that lie dormant before discovery.

**Why.** The literature establishes that smelly and design-smelly classes show higher
**fault-proneness and change-proneness**, strengthening when smells co-occur. It does not establish
defect *latency*. `innovation.md` framed the target as 隐形 bug; that framing is stronger than the
evidence supports.

**Binding on output.** Every user-facing message, obligation description, and repair instruction holds
to this line. An obligation may say *this import inverts the layer direction and will make this module
expensive to change*. It may not say *this will cause a bug later*.

**Reversal.** Direct evidence linking architectural smells to defect latency specifically, rather than
to fault-proneness.

---

## D2 — The supervisor is retained as a role, not as a process

**Decided.** The supervisor's decision-making is kept in full and invoked at checkpoints. Its session
ownership, terminal transport, and operator mediation are retired.

**Why.** Measured by subdomain, roughly 6,140 lines are checkpoint semantics — admission, completion
adjudication, repair control, gap projection, verdict sealing — and roughly 8,712 lines are transport
and operator mediation. The first group is the product. The second is how a human reached it in v2,
and the hook surface reaches it directly.

Statelessness is the reason the split is forced rather than merely tidy: hooks invoke a process per
event, so **a supervisor that owns a session cannot be a gate.** The two are structurally exclusive.

**What is deliberately lost.** A human's ability to intervene mid-session through NormProof.
`problem.md`'s user has no operator, and the moment needing interruption is between two tool calls.

**Reversal.** A use case requiring human mid-session intervention that cannot be served by blocking
and returning a question. See [`checkpoint-architecture.md`](checkpoint-architecture.md).

**Carried out in the package, Block 6.** Until that block the decision held in the direction documents
and not in what shipped: `np` was the only `bin`, so an installed consumer's one command was the retired
transport, and the compiled supervisor tree plus a native PTY dependency reached them with it. `np` has
left `bin`, the build compiles only the four invoked entries, and the package declares no runtime
dependencies.

Retirement here means the package surface and everything that locked it: the compiled entry, the chmod
target, the installed command and terminal and publication acceptance, the installed supervisor dogfood,
the shared support barrel, and the documentation that described `node_modules/.bin/np` as the installed
boundary. What it does **not** mean is deleting the subsystem — `np.ts` and
`test/adapters/cli-supervisor/**` are untouched, because this decision retires the transport and keeps
the role. Source execution still reaches the full Supervisor grammar.

**The line worth stating.** Retiring an installed surface must not remove a check, only change its
subject. The installed-workflow dogfood previously proved that a retired transport still attached; it now
proves the shipped binary and source execution reach the same verdict over this repository. Deleting it
would have been a smaller suite; changing its subject made it a stronger one.

---

## D3 — Differentiation is three layers of decreasing strength

**Decided.** State the differentiator in this order, and do not lead with the weakest.

| Layer | Claim | Depends on a host? |
| --- | --- | --- |
| **1 — what is checked** | architectural structure, which code-level analysis does not reach | **no** |
| **2 — how the norm is delivered** | a gate that can deny, not text a model reads | **no** |
| **3 — when it fires** | before the write lands, not after | **yes** |

**Why layer 1 holds.** A mining study of 302,579 AI-attributed commits found 89.3% of introduced
issues were code smells, and its authors state architectural debt and design erosion are outside their
tools' scope. Separate work establishes architectural and code smells correlate only rarely — distinct
signals, so architectural problems cannot be derived from code-smell detection.

**Why layer 2 holds.** A controlled study ran exactly this variable: four progressively more detailed
prompt-specification stages produced **no significant effect at any smell level (p>0.8)**, and few-shot
made the largest models worse. The mechanism the spec-driven ecosystem relies on was measured against
this project's target metric and did not move it.

**Why layer 3 is weakest.** It is the only one requiring a host hook surface the project does not
control. It is an addition, not the foundation.

**Amended by D8.** Layer 3 is less fragile than first assessed. The hook contract is shared across
vendors rather than owned by one, so the exposure is *an event being dropped or renamed* rather than
*a host being the wrong bet*. It remains the weakest of the three and is still not the foundation.

**Consequence.** The moat is layers 1 and 2. Prior art in architecture fitness functions (ArchUnit,
dependency-cruiser) occupies neither — those are expert-authored rules for expert readers, not norms
supplied to a user who cannot author them, delivered through a channel that does not depend on
attention.

---

## D4 — Cohesion detection: proxies first, published metrics in parallel

**Decided.** Three approaches, staged by risk rather than by ambition.

| | Approach | Risk | When |
| --- | --- | --- | --- |
| **A** | Structural proxies — fan-in/fan-out ratio of a new module, co-change coupling from git history, intra- versus inter-module symbol reference density | low, fully computable from static evidence plus history | Block 4, first |
| **C** | Volume ceilings — directory, file, and function limits | none | Block 4, first |
| **B** | Reproduce published metrics — Scattered Functionality and Unstable Dependencies, whose co-occurrence is the modular mirage evidence | medium, needs porting from the Python toolchain that produced the r=0.94 result | Block 4, parallel research |

**Why A and C ship first.** They make the architectural gate work without depending on a research
result. If B fails, the project still has a functioning gate rather than one stuck on an open question.

**Why C is not merely crude.** The r=0.94 correlation is between *total lines* and architectural
smells. Volume is the strongest single predictor available, so a volume ceiling presses directly on
the measured relationship.

**Why B still matters.** A and C are proxies and can miss genuine semantic incohesion. B is the direct
measure and is what would let the product claim modular-mirage detection specifically.

**Reversal.** If A's proxies show no relationship to the structural metrics in the D5 experiment, they
are not proxies for anything and B becomes load-bearing rather than parallel.

**Deviation, recorded rather than silent.** Block 4 shipped dependency direction, reachability, and
cycle freedom, and deferred the cohesion proxies this decision stages as "Block 4, first". Volume
ceilings (approach C) had already shipped in Block 3 as count obligations, so what moved is approach
A only.

The reason is D5's ordering, not the difficulty of cohesion. D5 requires per-obligation firing counts
before its experiment can separate a cheap norm-content failure from a fatal thesis failure, and it
says the experiment should run early because it decides what gets built next. Cohesion is the least
certain obligation class here; building it before the experiment can read whether it fires risks
spending a block on a rule set the experiment would then be unable to interpret. Firing counts now
exist in every ledger, so the experiment is runnable and cohesion follows with its firing behaviour
observable.

This does not weaken D4. Approach A remains the next obligation class and remains staged ahead of B.

**The deferral condition was met by measurement on 2026-08-21, and confirmed on 2026-08-22 when the
calibration closed.** D4 required that the experiment be able to read whether a cohesion rule fires before
one was built. Two clean experiments could not supply that, because they measured three classes these agents
do not violate at a volume where decay does not appear. The calibration against the classes an external audit
found dominant then produced a God Module that grew from 39 to 61 public functions across catalogue states
(707 → 1,103 lines) with file count pinned at six — the delegation-versus-centralization class has a
non-zero base rate, a growth trajectory, and a readable firing pattern. The two cohesion proxies this
decision names are still not promotable: at six to nine modules an instability threshold needing five
dependency edges on one module is close to structurally unreachable, so their zero is a fact about workspace
size rather than about the rule. Approach A therefore splits — delegation first, because it is measured;
cohesion when a workspace is large enough for its thresholds to be reachable. `assurance.md` §1.10 carries
the closed calibration; §1.9 carries the first firing and the false positive.

---

## D5 — The three-arm experiment has four outcomes, not two

**Decided.** The A/B/C experiment in [`evaluation-plan.md`](evaluation-plan.md) is read on four
outcomes. Only one is fatal.

| Outcome | Reading | Response |
| --- | --- | --- |
| C beats A and B | central claim holds | proceed to Blocks 5–7 |
| C ≈ B, both beat A | norms help; in-session enforcement adds nothing over prompting | drop the gate, ship norm packs as spec-driven input. Materially smaller project |
| C ≈ A, obligations rarely fired | the gate works, the **norms** are wrong — a Block 4 content failure | write better obligations, rerun. Cheap |
| C ≈ A, obligations fired often | violations prevented, architecture unchanged | **fatal to the thesis as stated** |

**Why this matters procedurally.** A two-outcome experiment is one nobody runs, because it can only
destroy the thing being tested. Four outcomes make it a decision instrument.

**Mandatory instrumentation.** Obligation firing counts, from the first run. Without them the third
row (cheap content failure) is indistinguishable from the fourth (fatal), and the project would
abandon a correct thesis over a bad rule set.

**The floor.** Even in the fatal case the judge tier stands — an architecture fitness function with an
evidence chain and a repair path, backed by prior art. The floor is a smaller product, not zero. It is
also a floor with existing occupants, which is why the experiment runs **before** Blocks 5–7.

**Run early.** A crude version is runnable after Block 2 — completion gating only, three or four
tasks, two or three obligations. Enough to separate row 2 from rows 3 and 4, which is the distinction
that determines what gets built next.

**2026-11-22 cross-file calibration.** At NormProof `16a9941`, the six-task screen found zero
final target violations in six scored trials without treatment and five scored trials with compiled
prose. The remaining prose trial had a provider failure. Counting that trial as a violation still
gives 1/6, below the 30% threshold for expanding the experiment. Keep product work focused on
cold judgement in the CLI and CI, prose compiled from the same norms, and accurate write-gate
feedback. The receipts in the experiment repository at `2db6bd8` (`benchmarks/evidence/calibration/`)
also record two abnormal runtime stops and incomplete billing data.

---

## D6 — Domain breadth waits for the norm language

**Decided.** Multi-domain norm engineering remains the destination. No second domain before Block 3.
Data analysis, despite being the most codified and the most researched in `docs/research/`, waits.

**Why.** Under the current format, `requiredWhen` is a seven-literal enumeration and `closureId` names
a compiled branch, so every genuinely new rule costs TypeScript. Adding a domain now multiplies
engineering cost without multiplying capability. External precedent agrees: a supply-chain framework's
first version spanned several domains in one ladder, identified that as an adoption obstacle, and cut
to a single domain for its stable release; the largest comparable rule ecosystem's 6,096 rules are all
one domain scaled across languages.

**Not a narrowing.** The structural signal generalizes — every domain has structure. The language is
the gate to breadth, not a substitute for it.

**Reversal.** Block 3 completing, or a domain whose obligations turn out to be expressible in the
current format.

**Reversal condition met — Block 3 is complete.** A rule can be added by writing a norm pack file
with the engine unchanged, and applicability no longer costs an enum branch. The block on a second
domain is lifted.

Two qualifications carry forward rather than being discharged. First, a new domain still needs
adapter work whenever it introduces a genuinely new evidence *format* — the split in
[`norm-language.md`](norm-language.md) is between formats and rules, not between code and no code.
Second, requirements 5, 6, 8, and 10 remain unexpressible, so a domain whose norms rest on ordering,
change coupling, graph reachability, or cohesion will hit the same wall in a new place. Check a
candidate domain's obligations against that list before committing to it.

**Sharpened by measurement, Block 7.** The second qualification was right to exist and wrong about
where the wall is. Checked against the domains that already exist rather than against a hypothetical
one, the blocker is neither ordering nor cohesion: it is that **32 of the 49 obligations across the six
packs still name a `closureId`**, because the review domains assert over documents with records and the
grammar has no term for resolving a record's declared evidence references against the run
(`bindClaimsToEvidence`). Requirements 16 and 17 in [`norm-language.md`](norm-language.md) record it.

So the lift on breadth stands, and the reason to hold is now specific rather than general: **one
predicate plus a record projection**, not a richer grammar. The block on a domain is lifted; the block on
a domain being *cheap* is not, and the difference is measurable — a new domain in the compiled style
costs what `paper-writing-review.ts` cost, 16.6 KB of engine TypeScript for seven obligations.

The check this decision asks for is therefore restated. Before committing to a candidate domain, ask
whether its obligations are properties of path sets and graphs, or of records that name their own
evidence. The first are expressible today. The second are the cost this decision was written to avoid,
and they remain unpaid.

---

## D7 — Judge tier must stand alone

**Decided.** The judge — a plain command over a workspace, no host, no session — is built first and
must remain independently useful.

**Why.** Layer 3 of D3 depends on a hook surface the project does not control. Three tiers, each
independently useful: **gate** (blocking hooks), **checkpoint** (non-blocking hooks), **judge**
(nothing but a workspace). Hook payloads are adapter-collected A1/A2 evidence and never proof truth,
so a host interface change degrades coverage rather than corrupting verdicts.

**Reversal.** None. This is the survival constraint.

**Refined by Block 6: standing alone includes being invocable.** The decision was read as an
architectural constraint — one judgement path, no host required — and on that reading it held from Block
1. Measured against a user rather than against the architecture, it did not: all three tiers compiled
into `dist/` and shipped inside the archive, yet each was reachable only by an explicit `node <path>`.
A tier nobody can name is not independently useful.

So the constraint now has a delivery half. Each tier is a subcommand of one installed command, and the
mapping from a name to an owner is all the surface holds: no tier gained a second entry point, and the
judge subcommand calls the same `runSidecarCli` that continuous integration does. This also fixes the
ordering question the block arrived with — packaging is upstream of pack content, because a better norm
pack reaches nobody who cannot invoke the judge.

---

## D8 — Codex is the first host; the contract is the target

**Decided.** Build against the shared hook contract, not against a host. Codex is the first supported
host. Additional hosts are added as capability declarations.

**Why the contract rather than a host.** The hook wire format is a de facto cross-vendor standard.
Codex and Claude Code accept identical field names for the events this design needs:
`permissionDecision` of `allow`/`deny`/`ask` with `permissionDecisionReason` and `updatedInput` on
`PreToolUse`; `decision: "block"` with `reason` on `PostToolUse`, `Stop`, and `SubagentStop`. Codex's
own `stop.command.output.schema.json` documents the rule as *"Claude requires `reason` when
`decision` is `block`"*, and Codex ships an external-agent-migration module whose tests assert that
migrated hook configurations parse as supported.

This inverts the expected risk. Host dependence was recorded in D3 as the weakest of three
differentiation layers. A shared contract does not remove that dependence, but it changes the failure
mode from *this host was the wrong bet* to *this host dropped an event*, which the degradation tiers
already cover.

**Why Codex first.** Not capability — on event count Codex is the narrower of the two, lacking
`PostToolBatch` and `TaskCompleted`. Two reasons that outweigh it:

1. It is the host in daily use here, so the dogfood loop stays intact.
2. **Building against the narrower host makes the design portable upward by construction.** A design
   that runs on Codex runs on Claude Code; the reverse does not follow.

**Binding constraints.** These are portability rules derived from measured differences, not
anticipated ones:

- Deny with `permissionDecision: "deny"`, never with `continue: false` — Codex rejects the latter on
  `PreToolUse`.
- The checkpoint tier sits on `PostToolUse`, which fires per call rather than per batch. Batch-level
  events are enhancements; the tier must be correct without them.
- Dispatch on declared capability, never on an agent command name or product name.

**Reversal.** A host whose contract diverges materially, or a Codex change that removes `deny` on
`PreToolUse` or `block` on `Stop`. Either would push the gate tier back to the judge tier for that
host — which is what the degradation tiers exist for, not a reason to re-pick a host.

---

## D9 — The norm language is a closed grammar the project owns

**Decided.** Obligations are expressed in a fixed predicate grammar defined in `src/contracts`, not
in an embedded general-purpose policy language.

**Why the requirements settled it.** Requirements 1–19 in [`norm-language.md`](norm-language.md) ask
for a richer *predicate* set — quantifiers over a collected set, numeric thresholds, joins between
two evidence sets, branching on a typed read failure, reachability over a dependency graph. Not one
of them needs general computation. Each is a bounded operation over facts the engine already holds.

**Three constraints an embedded engine makes harder, not easier:**

1. **No-I/O must be structural.** `AGENTS.md` forbids a norm pack from performing filesystem access
   or command execution. In a closed grammar that is a property of what can be written. In a general
   language it becomes a sandbox to police, and the boundary that matters most becomes the one most
   easily crossed by accident.
2. **Authority must flow through evaluation.** The collector establishes authority; an obligation may
   require a level and may never raise its own. A general evaluator enforces that outside the
   language, which is the "no adapter may gain proof authority indirectly" boundary.
3. **Cost must be predictable.** Block 5's per-write gate has a wall-clock budget measured in
   milliseconds. A fixed predicate set has a cost that can be reasoned about statically.

**The counter-evidence, restated rather than dismissed.** Conftest gained adoption by packaging an
existing engine rather than inventing one, and its own framing is that form is the adoption lever and
the evaluator is not. That lesson applies to the delivery surface, and it has already been followed
there: the judge is a plain command, the gate is a hook, the CI step is one line. It does not apply
to the evaluator, because the binding constraint here is a boundary the existing engines do not
enforce.

**Reversal.** A required obligation class that genuinely needs general computation rather than a
richer predicate. Record it against this decision if one appears.

**Refined by implementation.** Building it surfaced a boundary the decision did not anticipate:
asking *what a file contains* is a collection question, not an assertion question. It is answered by
a `contains` literal on a file-set manifest entry, so the collector narrows the set and the obligation
still receives only a path list. The tempting alternative — a content-matching term in the grammar —
would have put file reading inside the rule language, which is the specific thing reason 1 above
exists to prevent. The rule of thumb: **if answering it requires opening a file, it belongs in the
manifest.**

---

## D10 — Quantifier semantics: explicit domain, declared empty-domain policy, no negation

**Decided.** Every quantifier in the closed grammar must declare its domain explicitly, must declare its `onEmpty` policy as `"satisfied"` or `"unsatisfied"` (omission rejected at parse time), and cannot be wrapped in `not` (rejected at parse time).

**Why.** Prior art in declarative policy languages (Rego, CUE) documented severe failure modes:
1. *Empty domain:* Defaulting to vacuous truth (`true` on empty set) allows rules over missing or empty artifacts to pass silently — the exact vacuous-pass failure `normproof init` refuses. Defaulting to failure rejects legitimate rules like "all causal claims are supported" on documents with no causal claims. Declaring `onEmpty` explicitly moves the decision to authoring time, where context exists.
2. *Explicit domain:* Inferring the domain creates ambiguity with multiple incompatible interpretations. Naming the evidence ID resolves the domain deterministically.
3. *Negation forbidden:* "Not all references resolve" produces no coherent offending-member set and is almost never what authors mean. Negating a quantifier is rejected with a message naming the direct condition.
4. *Attribution as the decision (anti-join):* Computing the offending set during the join derives both the verdict and the attribution in one operation, avoiding CUE's lazy-evaluation attribution bugs.

**Reversal.** An obligation class where negation over a quantifier has a well-defined offending-member semantics and cannot be expressed as a direct condition.

**A fifth point, added when the first implementation was reviewed.** Every field name a quantifier reads
is declared by the pack. The first implementation read `supportStatus` with a fallback to `status`, guessed
a records location by trying `claims` then `citations` then `records`, gated an alternative on
`limitationRequired`, and named `source_snippets` as the evidence to request — one domain's vocabulary
inside the engine, which moves a rule from a closure file into the evaluator rather than into a pack. A
quantifier that needs a field must be told which field, and `allowedStatuses` without `statusField` is
rejected at parse time so the requirement cannot be forgotten. The rule this protects is `AGENTS.md`'s: a
rule that requires new engine code is a signal the declaration language is missing an expression, not a
reason to compile the rule into the engine.

---

## D11 — A declared import edge includes a dynamic one

**Decided.** The module graph records `import(...)` specifiers as edges, alongside static `import` and
`export ... from`. Specifiers it cannot resolve — a path alias, a bare package, a relative path that
escapes the collected set — are recorded as unresolved and attributed to the importing module, and an
obligation asserts that set is empty.

**Why.** Block 4 shipped dependency direction, reachability and cycle freedom over a graph of *declared*
edges, and recorded the limit: a path alias or dynamic import produced no edge. That made a silent unsound
pass possible, because `noDependency` finding no edge could mean "there is no dependency" or "there is one
I could not see", and those must not read alike. `AGENTS.md` is explicit that a failed read must never be
hidden as empty content.

**What it changes, stated because it changes a verdict.** Counting dynamic imports means a pair of modules
that import each other dynamically is a cycle. That is the correct reading: deferring an import to runtime
defers *when* the cycle is traversed, not whether the design has one. The repository's own graph went from
4 visible cycles to 15 the moment the scan widened — 13 in `adapters/cli-supervisor` and 2 in
`runtime/agent-reconciliation`. Neither directory appears in `dist/`, which holds 88 of 305 modules, so
both sit in the unreachable set whose retirement Block 9 owns; `source_graph_is_acyclic` stays advisory for
that reason rather than because the finding is soft.

**Reversal.** A dynamic import used deliberately as a lazy-loading boundary, where the deferral is the
design rather than a way around a cycle, would need a declared exemption. None is granted by default: the
two pairs found here defer imports precisely because a static pair would not compile.

## D12 — Four delivery surfaces over one judgement, and the gate is one of them

**Decision.** The product claims four ways to consume one norm pack: prose compiled into the rule file a host
already reads, the command-line judgement, a continuous-integration step over the same judgement, and the write
and completion gates where a host supports them. The gate is a surface, not the differentiator.

**Why now.** The three-arm comparison (§1.11–§1.12 of `assurance.md`) measured the pack's prose against the
pack's gate on the one task family known to decay. Prose beat the control decisively — exact one-sided
p = 0.0079, zero violations in five runs against four of four — and the gate was indistinguishable from prose.
The claim being retired is "in-session enforcement beats prompt delivery", which `evaluation-plan.md` carried as
the central causal hypothesis. The claim being promoted is one nobody had written down: that the pack's own
sentences change how an agent decomposes a system.

**What follows.** The pack is the single source and must compile rather than be transcribed — hand-written
prose beside a machine-read profile is a tear waiting to open, and `src/engine/norm-prose-compiler.ts` closes it
by construction. The gate tier keeps its two known ceilings recorded rather than repaired: this host's agent
wraps writes in shell commands the payload parser does not recognise, and the completion gate stands down after
one block. Neither is a bug to fix quietly; both are conditions under which the gate is a fast path and not an
authority.

**What this does not decide.** Whether enforcement helps when it actually enforces. The comparison ran a
treatment stronger than its own frozen declaration and still found nothing, but at a sample size the corrected
statistic sizes at eight per arm against the six that were budgeted. "Not supported at this budget" is the
honest reading, and it is not "refuted".

**Amendment (2026-11-21).** The gate freeze above is superseded by the `0.2.0` cross-file write gate (`noNewCycle`,
`noReachableDependency`, `moduleFunctionBaseline`, `breakingExportImpact` via `allow_with_advisory`, multi-file
`prepared_writes`), the host-managed `gate write --stdio` worker, and D13's three-round converging Stop gate.
The single-source norm pack remains the product core; the gate tier now enforces cross-file invariants that
single-file `0.1.0` rules could not express.

## D13 — Re-entrancy ownership stays with the host, and the alternative is costed before it is built

**Decision.** `decideCompletionGate` continues to yield on `already_blocked_once`. Moving the round count into
NormProof is **open, not settled**, and will not be implemented as an incidental change.

**Why this is a decision and not a detail.** The proposed repair stores round state under `.normproof/out/` so
the gate can block a bounded number of times. That moves re-entrancy detection from the host into NormProof
durable state, against the reason the current code gives for holding no counter — the host owns re-entrancy —
and against "NormProof is invoked, not resident. A judgement must be reachable from a single stateless
invocation over a workspace, with no session to attach to and no process to keep alive." Durable state that
changes a blocking decision is proof-adjacent, so under the criticality tiers it owes replay, conflict, and
uncertainty coverage. Estimated at thirty to fifty lines, it is none of those things.

**The cheaper shape to cost first.** `src/core/progress-fingerprint.ts`, preserved out of the retired
repair-control cluster for exactly this reason, derives an identity from a verdict's open obligations and its
missing and failed evidence. It distinguishes "the same gaps as last time" from "gaps converging" without
storing a counter, because the previous fingerprint is recomputable from the last published summary. If a
bounded loop is wanted, that is the version to price against the durable-state version — and the comparison
belongs in a decision, not in a commit.

**Recorded consequence.** Any future gated experiment inherits the one-block ceiling. Repairing the payload
parser alone would leave it, and a rerun that fixed only the parser would re-measure the ceiling it did not fix.

**Amendment (2026-11-20).** The host still reports re-entry. A stable, bounded session identity
opts into a repair loop, capped at three blocks per chain. Each continuation uses a fresh judge
and requires a strict subset of the preceding blocking gap identities under the same judgement
configuration. Stalled, expired or uncorrelated chains yield to the independent judge. Feedback
lists three blockers, their available locations and one repair action each.

The earlier alternative of recomputing from a published summary would depend on shared judgement
history and lose the full gap set when the summary truncates. Carrying the previous fingerprint
in the hook payload would require every host to store and return that state. The selected design
keeps a short-lived, session-scoped receipt under `.normproof/cache/` with only the configuration
and gap digests. Each continuation claims one slot atomically, with no lock left behind after a
process exits. Hosts without identity retain the earlier yield. Judgement and continuous
integration read their current evidence cold, independently of these receipts.

---

## D14 — Matcher divergence is preserved and guarded, not unified silently

**Decision.** `src/utils/glob-pattern.ts` remains the architectural, evaluation, and gate matcher. `src/utils/wildcard-matcher.ts` is retained exclusively for the mutation closure's task-manifest `includePatterns`/`excludePatterns` checks. Both implementations are kept separate and their divergence on the two measured inputs is pinned by `test/guard/matcher-divergence.test.ts`.

**Why.** The two matchers differ on two measured inputs:
1. `src/**` against bare `src`: `glob-pattern` matches `true` (whole-segment `**` matches empty directory prefix); `wildcard-matcher` evaluates `false` (requires slash or trailing characters).
2. `a**b` against `axx/yyb`: `glob-pattern` evaluates `false` (intra-segment `**` is two segment-local wildcards and never crosses `/`); `wildcard-matcher` evaluates `true` (regex `.*` crosses `/` mid-segment).

Unifying them into `glob-pattern` would alter the semantics of `mutation.ts` (a proof-critical boundary evaluating git change allowlists) without an independent evidence pass. Unifying them into `wildcard-matcher` would allow path-escaping vulnerabilities in write-gate boundaries and collector filters. Keeping them separate with a dedicated guard test ensures neither is modified or accidentally unified without explicit evidence.

---

## D15 — Scattered functionality is retired as an architectural obligation

**Decision.** The scattered-functionality class is retired from pack candidate obligations. Its measurement across four repositories (823 modules / 182k lines) produced **100.0% false positives (86 of 86 triggers)**.

**Why.** Name equality without semantic clustering does not name the smell it claims to name. In TypeScript, ubiquitous private helpers (`is*`, `require*`, `fail`, `parseArgs`, HTTP verbs, builder methods) recur across modules by design to prevent tight utility coupling. A rule flagging these as "scattered functionality" penalizes good isolation as an architectural defect.

**Redesign precondition.** Any future scattered-functionality obligation requires either:
1. AST semantic clustering over what the duplicated functions *do* rather than what they are named; or
2. A declared lexical exclusion grammar with its own evidence and positive/negative test coverage.

Its top signal (`fail` in 8 modules, `isObject` in 6) was pointing at real copy-duplication of validation helpers; that was resolved by consolidating throwing primitives into `src/utils/schema-validation.ts` and collecting primitives into `src/utils/collecting-validation.ts`.

---

## D16 — Unstable dependencies is promoted with a leaf entry point exemption

**Decision.** The unstable-dependencies class (`I > 0.8, edges >= 5`) is promoted with an explicit exemption for leaf entry points ($C_a = 0$, modules with no incoming edges).

**Why.** Across 823 modules, the raw class measured a 51.2% false-positive rate (22/43). However, all 22 false positives are leaf entry points (CLI subcommands, HTTP adapters, standalone scripts) whose instability is mathematically $I = C_e / (0 + C_e) \equiv 1.0$ regardless of architectural design. For internal modules with at least one dependent ($C_a \ge 1$), the class measured **0.0% false positives (21 of 21 true violations)**.

---

## D17 — Hub-like dependencies is left unexercised (no population)

**Decision.** Hub-like dependencies (`connected > 0.5 * N`) is neither promoted nor retired; it remains unexercised and unshipped in packs until a codebase with a genuine hub-like centralization is measured.

**Why.** Zero triggers occurred across 823 modules in four repositories. That is **no population**, which is not the same as zero false positives. An obligation that cannot fail does not belong in a pack, as shipping it would produce vacuous truth.

---

## D18 — Protocol endpoint authorised as stateless wire surface; Gate triad declined

> **Amended 2026-11-05.** Point 1's parenthetical is no longer true: `package.json` dependencies is
> `{ "typescript": "5.9.3" }`, not `{}`. The parser was made a pinned runtime dependency when the
> function counter moved from regex to AST (N1, recorded in the phase-1 decisions document). What
> survives from this decision is the property the parenthetical was protecting — the endpoint adds
> no dependency of its own and stays a thin stateless adapter. The zero-dependency promise is now
> "one pinned parser, nothing else", and README and the user guide say that.

> **Amended 2026-11-23.** Workspace discovery added `"yaml": "2.8.3"` alongside `"typescript": "5.9.3"` in `package.json` `dependencies` for strict, alias-free parsing of `pnpm-workspace.yaml`. The endpoint itself still adds no runtime dependency of its own.

**Decision.**
1. The protocol endpoint (serving judgement and single-file checks over newline-delimited JSON-RPC stdio) is authorised as a thin stateless adapter under revision `2026-07-28`, adding no dependency of its own (`package.json` dependencies carry only the pinned `typescript` and `yaml` parsers).
2. The gate triad (shell-wrapped patch parsing, completion gate multi-round durable state, 8-run/arm re-measurement) is declined based on three-arm evidence ($C \approx B < A$) and the invariant that NormProof is invoked, not resident.

> **Amended 2026-11-21.** Point 2's decline of multi-round completion gating is superseded by D13's 2026-11-20 amendment (bounded 3-round strictly improving continuation receipts under `.normproof/cache/`) and the `0.2.0` cross-file write gate (`gate write --stdio` + `prepared_writes` batch evaluation). Cold `normproof judge` remains strictly stateless and independent of operational caches and workers.

---

## D19 — The generated default pack is its own pack, not a trimmed copy of this repository's

**Current decision.** `init` generates `software-structure-v0` with three obligations: cycle freedom
(advisory), graph soundness over unresolved specifiers (blocking), and the baseline-relative
module-function ceiling (advisory, as updated by D20). The generated source-volume obligation is retired;
resource limits remain independent typed acquisition failures. The historical derivations below describe
the earlier pack and do not authorize regenerating that obligation. `repository-engineering-v0`
is documented as this repository's own self-description: it stays as the dogfood subject and the vacuity
harness's fixture, and `init` does not offer it.

**Why.** The 2026-08-26 user-path observation found a stranger's first judgement was `failed` on every
one of three pinned repositories, on one blocking obligation whose tier the shipped pack had already
chosen differently, plus a volume ceiling that could not fire. Portability judged on both evidence and
expression leaves three of nineteen shipped obligations portable; the generated pack now carries those
three plus a derived ceiling at that time; the volume obligation has since been retired.

**The ceiling decisions, with their derivations.**
- *Volume (historical, retired):* derived as `max(20, 2 × detected file count)`, so the bound constrains growth from where
  the codebase actually is. The 2026-08-26 user-path observation measured 289 files on hono (derived
  578), 320 on zod (derived 640), and 100 on trpc-server (derived 200). A literal of 400 was measured
  inert against 289- and 320-module repositories — an obligation that cannot fail on its target
  population is vacuity in a new place. Floor of 20 keeps a genuinely small workspace meaningfully
  bounded; detection scan truncation declines derivation and notes why.
- *Module functions (historical, superseded by D20):* fixed at **twenty for everyone**, not derived. Both packs make one claim about
  what "too many names" means; deriving it per workspace would make the same word assert different
  numbers. Twenty is the number this class earned by measurement — zero false positives over thirteen
  triggers across four repositories.

**The cycle tier moves once, toward what the product already ships.** Generated blocking → advisory,
matching repository-engineering-v0. This is an inconsistency removal between two packs of the same
product, supported by 3/3 observed repositories carrying cycles — not a softening to buy recall.

**Settled by design, recorded so it stays settled:** generation detects source layers and deliberately
declines to emit dependency-direction rules. Which layer may depend on which is an architecture decision
a generator cannot observe; the observation confirmed rather than overturned that refusal.

**Reversal.** A population measured where cycle-freedom holds out of the box would reopen the cycle
tier with that number beside it.

---

## D20 — The generated ceiling is the workspace's accepted baseline, not a number the pack states

> **Amended by D21.** The baseline mechanism below stands, including the `baseline` value term, the
> committed artifact and the rejection of ambient run history. What changed is the bound's shape:
> this decision describes comparing against *the largest per-module count the workspace accepted*,
> and D21 replaces that single aggregate number with a per-module accepted map plus an explicit seed.
> Read "largest per-module count" below as the v1 form of the bound, not as current behavior.

**Decided.** The expression language gains a `baseline` value term, and `groupSizeUnder.ceiling`
accepts a reference to it. The generated default pack's module-function ceiling uses that form: it
compares against the largest per-module count the workspace accepted, recorded in a committed
`.normproof/baseline.json` written by `normproof baseline accept`. `MODULE_FUNCTION_CEILING = 20`
remains as the calibration corpus's measured value and is no longer the universal claim the generated
pack makes about somebody else's code.

**Why.** The operator reported the product's core weakness in their own words: obligations are
"很多都是写死的标准（像是不能超过 20 个模块）". Investigation confirmed this is structural rather than
stylistic. `groupSizeUnder.ceiling` was the only threshold position in the entire grammar, and it
accepted a JavaScript `number` literal only — the five value terms (`literal`, `count`, `byteSize`,
`authority`, `task`) cannot read prior state, and `task` facts never reach an obligation body. So a
pack could not state any of: "no new cycle", "not worse than last time", "no dependency that did not
exist", "no more than you already have". The literal 20 was the only expressible answer.

Three measurements decided the shape rather than the intent:

- **All 64 dispositions in the three-week real deployment were on this one obligation**, and none on
  the two obligations that never carried a number. The number is not the obstacle; its permanence is.
- **`defer` is permanent by design**, so the gap count moved 36 → 28 and could not reach zero. The
  2026-09-18 batch consists of entries whose own text says the finding was already resolved by
  unrelated later work — a hand-maintained ledger, not a ratchet.
- **The repository already produced the facts and never read them.** `evidence/run-trace.jsonl` is
  written every run and never read back; `summary.obligationFirings` is a 0/1 per-run flag despite a
  comment saying "sum across runs", and nothing aggregates it.

**Why this does not weaken `AGENTS.md`.** Two invariants are touched, and both survive — this is the
argument, not an assumption:

- `AGENTS.md:245` — "reachable from a single **stateless invocation** over a workspace". A baseline is
  not a session, daemon, or process. It is an input to a stateless invocation: a declared evidence
  entry, resolved by path, contained, size-bounded. Its absence is a typed read failure, which the
  pack branches on with `failed`.
- `AGENTS.md:149` — "the same pack over the same evidence yields the same verdict, **byte for byte**".
  The baseline file *is part of the evidence*, so this holds exactly. Verified over two runs and over
  two separate workspaces with no shared history
  (`test/guard/baseline-determinism.test.ts`).

**The rejected alternative, recorded so it is not rediscovered.** Deriving the baseline from
accumulated `.normproof/out/` history. It would make the same commit judge differently on a CI runner
(no history) and a developer's tree (history) — the failure mode the three-week deployment already
exhibited when 24 green CI runs covered a workspace stuck at `failed` for twelve days. It breaks
"same evidence", because the evidence set would depend on which machine happened to run.

**Authority unchanged.** A committed baseline is A0: a file with a path, hash, and byte size, read
through the same contained reader as every other collector output. It supplies a *comparison operand*,
never a verdict, and cannot close an obligation. `normproof baseline accept` maps facts to a file and
decides nothing — it produces no verdict and is not reachable from `judge`, because a value a
judgement writes as a side effect is a value nobody reviewed.

**Authority is still the collector's.** The term is evidence-bound: a pack names an `evidenceId`, so it
cannot read state the manifest never declared, and the existing rule that an expression may read only
its declared `requiredEvidence` covers it. `evidenceSourceAuthority` maps the new source kind to A0
alongside the others.

**Reversal.** A demonstration that a per-module ceiling has a defensible value derivable from observed
structure alone — in which case the baseline is unnecessary for this class — or a measurement showing
baseline-relative bounds are ignored in real use where a literal was acted on.

## D21 — The accepted ceiling is per module, not one aggregate number

**Decided.** The accepted baseline is a versioned explicit workspace input. Version 2 separates the
existing numeric `values` from `moduleFunctionSeed` and `moduleFunctionCeilings`. A module's
normalized workspace-relative POSIX path is its identity. Existing paths use their own accepted
count; new paths use the recorded seed, initially 20. Removed identities are ignored by judgement
and reported by explicit acceptance. Renames receive no inferred identity continuity. Zero is an
effective accepted ceiling; acceptance records current counts and can lower a ceiling. Seed or
ceiling policy changes require frozen evidence, explicit operator acceptance and a reviewable
baseline diff.

**Why.** D20 gave the ceiling a baseline rather than a literal, but implemented it as one number —
the largest per-module count the workspace contained. That is not a no-regression bound. With a
24-function module and a 3-function module in the same workspace, accepting the tree raised the
small module's ceiling to 24 as well, so 21 new functions could be added to it without the
obligation firing. The measurement that exposed this is the deployment's own: the obligation had
102 dispositions against it, and re-measuring showed the counter reported modules as over the line
that the AST placed under it (see `P1-C10` and `P1-F4` in
`.wiki/features/phase-1-decisions.md`). A bound that permits a 3-function module to grow eightfold
is an aggregate statistic, not an accepted state.

Per-module identity also settles three cases D20 left open. A deleted module must not fail the
obligation — deletion is not growth — so its entry is reported by acceptance and ignored by
judgement. A renamed module must not inherit the old path's ceiling, because guessing that a rename
is a rename makes the verdict depend on an inference rather than on a declared identity. A new
module must not be unbounded, so it takes the seed.

**Reversal.** A demonstration that per-module accepted counts are unusable in practice — for
example, that ordinary refactors which move code between modules produce so many seed-bound
failures that operators stop accepting baselines — would argue for a coarser bound. The
corresponding observation would be a workspace whose accepted baseline churns on every refactor
without any module actually growing.

**Carried with it, and recorded here because each changes a verdict.**

- **Legacy documents fail loudly.** A flat pre-v2 baseline returns a typed baseline-migration
  `stale` result. It is not an evidence-read `unsupported` error, and migration is not a new
  obligation status; the failed baseline expression keeps its own cause. The versioned command
  result carries `baselineMigration.staleBaselineEntries`, source snapshot and baseline hashes.
  The command records acceptance and has no authority to close an obligation.
- **Acceptance is a proof-critical durable mutation.** Exclusive ownership, expected bytes and file
  identity, complete temporary bytes, atomic installation, replay, conflict refusal and retained
  uncertain ownership are part of its contract. `baseline accept` maps facts to a file and decides
  nothing.
- **Resolved edges come from structured collection.** Unresolved specifiers remain graph holes and
  do not increment `moduleEdgeCount`. Counting them as edges — which the previous implementation
  did by counting lines in a display listing — made a workspace with broken imports look larger
  than it was.
- **The invocation stays stateless.** All comparison state is declared evidence; identical packs
  and identical evidence remain deterministic with no ambient run history. Existing literal grammar
  and severities are unchanged, and no grammar kind was added.

The frozen acceptance cases and their actual checks are recorded in
[the execution record](../baseline-execution.md).

**Amendment (2026-11-21) — Seed floor for under-seed existing modules.** When `moduleFunctionBaseline`
promoted per-module ceilings from an advisory `judge` check to a blocking `PreToolUse` write gate, freezing
existing modules below `moduleFunctionSeed` at their exact snapshot count (e.g., `0` or `1`) blocked ordinary
additions to small files while permitting new files up to `20`. `moduleFunctionCeiling(baseline, modulePath)`
now returns `Math.max(baseline.moduleFunctionSeed, baseline.moduleFunctionCeilings[modulePath])` for recorded
paths and `baseline.moduleFunctionSeed` for unrecorded paths: legacy modules over the seed remain ratcheted at
their accepted count (and shrink as they are refactored and re-accepted), while healthy modules below the seed
may grow freely up to `moduleFunctionSeed` without triggering spurious write denials. `baseline accept` still
records exact observed counts in `moduleFunctionCeilings` for provenance and stale-path reporting.

### D22 - Bound graph acquisition and evaluation together

The manifest can declare a resource acceptance per graph, with a source snapshot digest, accepted
measurements, and optional growth. Each effective bound is `min(accepted + growth, safety)`.
The implementation rejects acceptance measurements above safety and records overflow as `oversized`.
Source quality baselines continue to set per-module function ceilings. Graph collection and graph
evaluation independently enforce their applicable dimensions through the same admitted budget.

The graph and function collectors enumerate contained directories incrementally and retain facts
from one source parse at a time. The write gate can reuse its workspace index. A cold judgement
collects directly from the workspace and can explicitly enable export-reference checking with
`checkExports` on the graph source. The `acyclic` obligation and `noNewCycle` write rule use the
value-edge subgraph. A cycle containing a type-only edge satisfies the runtime cycle check. All
type targets remain visible to completeness, dependency direction, and export-reference checks.

The Linux capacity probe uses 3,500 source files and a 256 MiB V8 old-space ceiling. With Node
24.15.0, 30,000 edges completed in 6.39 s at 159 MiB peak RSS and 50,000 in 6.43 s at 166 MiB.
For both sizes, a replay with a corrupt derived index produced identical verdict and ledger bytes
with a fixed invocation timestamp. Reducing the exact edge allowance by one produced `not_proven`
and an `oversized` capture. Run `node --import tsx test/benchmark/runners/capacity.ts` after building.
The probe covers these shapes and the configured memory ceiling. Large dense source syntax and
workspaces over the implementation envelope require separate measurement.

The operational index checks directory identity and change stamps again before it returns a module
inventory or publishes a derived cache update. If a captured directory changed during acquisition,
the write gate reports stale evidence and preserves the previous cache. A retry scans the new state.
