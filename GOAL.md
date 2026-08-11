# GOAL — Fast Gate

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

The previous contents of this file planned Block 4, delivered in commit `3328a7f`. Git history holds
it, and `docs/product-direction/product-line.md` records what that block did and did not deliver.

## Objective

**Deny a violating write before it lands**, on `PreToolUse`, fast enough that the gate stays enabled.

This is Block 5 of [`product-line.md`](../docs/product-direction/product-line.md), and
[`checkpoint-architecture.md`](../docs/product-direction/checkpoint-architecture.md) calls it *the
intervention the entire thesis rests on*: the architectural smell that correlates with volume at
r=0.94 is prevented at the moment of the write rather than reported afterward.

Blocks 1 through 4 built everything this stands on — a judge, a completion gate, a norm language, and
architectural obligations. What this block adds is a decision that fits in the time between an agent
deciding to write and the write happening.

## Prerequisite work, and why it comes first

The operator's instruction is to prepare the next block before starting it. Measurement made the
preparation concrete rather than speculative, and it changed what this block is mostly about.

Measured on this repository, per gate invocation:

| Path | Cost |
| --- | --- |
| Completion gate through `tsx` (what `.codex/config.toml` runs today) | ~890 ms |
| The same gate compiled, run under `node` | ~500 ms |
| Node process start | ~30 ms |
| Loading every module the judge CLI reaches | ~31 ms |
| Evidence collection | ~375 ms |
| — of which the Block 4 module graph alone | **~307 ms** |

Two findings, both load-bearing:

1. **The judge kernel is not the cost.** Module load is 31 ms. The gate is slow because of process
   startup and evidence collection, not evaluation. `tsconfig.build.json` compiles exactly one entry
   — `src/adapters/cli-supervisor/np.ts` — so the judge CLI and the completion gate ship only as
   TypeScript and pay `tsx`'s ~380 ms cold start on every invocation.
2. **Block 4's module graph is 82% of collection.** Walk 15 ms, read 113 ms, parse 104 ms, plus
   per-file containment checks. It reads all 296 source files to answer a question a per-write gate
   asks about *one* file.

So the prerequisite is not "make the judge faster". It is: **compile the entries, and give the fast
gate a collection path that does not read the workspace.** Both are in scope below.

## Scope

In scope:

- Compiled entry points for the judge CLI and both gates, and the hook configuration pointed at them.
- A `PreToolUse` gate adapter on the shared wire: `permissionDecision` of `allow`/`deny` plus
  `permissionDecisionReason`. Never `continue: false`, which Codex rejects on this event.
- A projection from a tool call to the facts a rule needs, so a write can be judged without
  collecting the workspace.
- The four obligation classes `checkpoint-architecture.md` names as fast-gate decidable: forbidden
  layer import, directory file ceiling, mutation boundary, filename discipline.
- False-rejection reporting, which `product-line.md` makes non-optional for this block.

Out of scope, with reason:

- **The `PostToolUse` checkpoint judge.** A separate tier in the same document, with a different
  budget and different obligations.
- **Cohesion obligations.** Still deferred; the deviation is recorded against D4.
- **Durable repair-control integration.** Block 2 recorded the same boundary and it still holds.
- **Rewriting a rejected write via `updatedInput`.** The gate denies and explains; proposing the
  corrected content is a different product decision and is not needed to settle the hypothesis.

## Direction choices

### Choice 1 — The gate judges the *proposed* write, not the workspace

A per-write gate cannot collect the workspace: that is 375 ms measured, and the budget is a fraction
of it. It also should not, for a reason that outlives the performance argument — the workspace does
not yet contain the write being judged. A gate that collected it would be judging the past.

So the fast gate takes a different input shape: the tool call's own fields — target path, and content
when the host supplies it — projected into the same fact vocabulary the norm language already reads.
A rule sees "this path, these declared imports" instead of "these 296 modules".

**What this costs.** A rule that genuinely needs the whole graph cannot run here. Forbidden-layer
import is decidable per write only because the *rule* is per-edge: the write declares its imports, and
the layer of both ends is a function of their paths. Transitive reachability is not decidable this
way, and this block does not pretend otherwise — it stays a completion-gate and CI obligation.

**Reversal.** A fast-gate obligation class that needs cross-file facts and matters more than the
latency it costs.

### Choice 2 — Compile the entries rather than optimize the module graph

Two levers were measured. `tsx` costs ~380 ms per invocation and disappears entirely by compiling the
entries that hooks invoke. The module graph costs ~307 ms and would take real work to reduce — caching
by file mtime, or incremental reparse.

Compiling is the better lever and the honest one: it is a packaging defect, not an algorithmic one.
The build already produces compiled output for the supervisor entry; the judge and gate entries were
simply never added to `tsconfig.build.json`.

The module graph is left alone in this block. The fast gate does not use it (Choice 1), so its cost
falls on the completion gate and CI, where a few hundred milliseconds once per turn is affordable.
Optimizing it now would be work with no measured consumer.

**Reversal.** If completion-gate latency becomes a complaint, the graph is the next target and mtime
caching is the first thing to try.

### Choice 3 — Deny closed, fail open

Two failure directions, and they are not symmetric.

An obligation that *fires* denies the write with a located reason: that is the block's purpose. But a
gate that cannot reach a decision — malformed payload, unreadable configuration, internal error —
**allows**, exactly as the completion gate already does. A broken gate must not become an agent that
cannot write.

This is deliberate asymmetry and it is the same one `AGENTS.md` draws between proof-critical and
operational: the *proof* path is fail-closed, and the *gate* is a fast path whose authority is
already bounded by CI re-judging independently. A gate that fails closed on its own bug would stop
the agent for a reason that has nothing to do with the norms.

### Choice 4 — False-rejection rate is measured, not asserted

`product-line.md` requires that every tightening report its cost, citing a hardening measurement
where attack success fell 39.2% → 16.7% *while benign pass rate fell 76.1% → 65.2%*. A gate that
reports only what it caught is hiding its own regression.

This block therefore ships a fixture corpus of writes that **must be allowed** alongside those that
must be denied, and the false-rejection count is a test assertion rather than a note. A tightening
that raises it fails the suite.

## Success criteria

Each names the command that decides it.

1. **Compiled entries exist and are what the hooks run.** `npm run build` produces the judge CLI and
   both gate entries; `.codex/config.toml` invokes compiled output. Verified by reading the built
   tree and the configuration.

2. **The gate's own cost is under 100 ms.** Measured end to end, payload on stdin to decision on
   stdout, on this repository. This is the budget that keeps a gate enabled; `product-line.md` cites
   ~8.3% wall-clock overhead as the point past which gates get turned off.

3. **A forbidden-layer write is denied with a located reason.** A `PreToolUse` payload writing an
   adapter import into `src/runtime/` returns `permissionDecision: "deny"` and a reason naming the
   obligation, the path, and the offending import.

4. **A benign write is allowed.** The same gate on an ordinary write returns allow, and the
   fixture corpus of benign writes produces zero denials. This is criterion 4's false-rejection
   measurement, as a test.

5. **All four declared classes decide correctly.** Forbidden layer import, directory ceiling,
   mutation boundary, filename discipline — each with a denied case and an allowed case.

6. **The gate never denies on its own failure.** Malformed payload, missing configuration, and an
   internal error each produce allow, and the reason is reported rather than silent.

7. **The wire is the shared one.** `permissionDecision` plus `permissionDecisionReason`, never
   `continue: false`. Asserted by a contract test, because the Codex incompatibility is exactly the
   kind of thing that regresses silently.

8. **The repository still passes everything.** Typecheck, full suite, build, package and dogfood
   acceptance, both benchmarks, `judge:self`, and a clean `git diff --exit-code` after CI's restore.

## Code reuse plan

| Need | Existing owner | How it is reused |
| --- | --- | --- |
| Hook payload parsing and decision shape | `src/contracts/hooks/completion-gate-contracts.ts` | a sibling contract module in the same directory, same parse-defensively discipline |
| Deciding from a judgement | `src/runtime/completion-gate/decision.ts` | the pattern, not the function: a pure decision module beside it, no host or filesystem access |
| Expressing a rule | `src/contracts/proof/obligation-expression.ts` | the existing closed grammar; a per-write fact set is new evidence, not a new language |
| Import scanning | `src/adapters/sidecar-file/module-graph.ts` | `declaredSpecifiers` and `resolveSpecifier` already extract exactly what a write's imports are |
| Path containment | `assertPhysicalPathContained` | unchanged, still the single owner |
| Hook entry shape | `src/adapters/completion-gate/hook.ts` | stdin/stdout, exit 0 always, fail-open on error |

Forbidden: a second expression evaluator, a second glob dialect, a second import scanner, a resident
process, or a gate that writes durable records.

## New tests

| Test | Fails when |
| --- | --- |
| forbidden layer import denied | a write introducing a cross-layer import is allowed |
| benign write allowed | an ordinary write is denied — the false-rejection guard |
| directory ceiling denied at the boundary | the ceiling is off by one, or counts the file being added twice |
| mutation boundary denied | a write outside the declared boundary is allowed |
| filename discipline denied | a forbidden token in a new filename is allowed |
| malformed payload allows | the gate denies on its own parse failure |
| missing configuration allows | an unconfigured workspace is gated anyway |
| internal error allows | an unexpected throw becomes a denial |
| wire shape is the shared subset | `continue: false` appears, or `permissionDecisionReason` is dropped on deny |
| gate latency budget | the decision path exceeds its budget on this repository |
| compiled entries present | the build stops shipping an entry a hook invokes |

## Required checks

Type check; complete test suite; build; package archive and import verification; installed package
acceptance; installed workflow dogfood; both benchmarks; `npm run judge:self`; documentation and
structure guards; `git diff --exit-code` after CI's restore step.

`rtk tsc` is not a substitute for `npm run typecheck`.

## Documentation

Update only the owners this change touches: `STRUCTURE.md` for new ownership,
`checkpoint-architecture.md` if the gate's measured behaviour differs from its design,
`product-line.md` for what the block delivered and did not, and `decisions.md` if a decision is
refined or deviated from.

No dated planning documents, execution diaries, or acceptance reports.

## Completion report

State: what the gate denies and what it cannot; measured latency against the budget; the
false-rejection result; success criteria met and any not met; owners reused; deviations from the
direction documents; complete check results; and the commit identifier.

A criterion that was not met is reported as not met.

### Result — commit `f318a9d`

Every success criterion met. Measured 39–50 ms per invocation across all four rule paths, against a
budget whose reference point was the 8.3% overhead figure in `checkpoint-architecture.md`; the gate's
own work is a few milliseconds on top of Node's ~30 ms start. Getting there needed the packaging fix
of Choice 2 rather than an algorithmic one: `tsconfig.build.json` compiled one entry, so the judge
CLI and completion gate shipped as TypeScript and paid `tsx`'s ~380 ms cold start. Compiling them cut
the completion gate from ~890 ms to ~525 ms.

Two results worth carrying forward rather than filing:

**The agreement guard earned its place by failing.** It asserts the write rules and
`repository-engineering-v0` agree on rule identity and ceiling number. On first run it caught the
gate's filename rule judging every path while the obligation judges only the closure directory — a
gate that would have denied writes CI accepts. The rule gained a `pattern` scope. This is the
divergence class Choice 1 predicted, found by the guard rather than by a user.

**Transitive reachability is absent and stated as absent.** A per-edge layering rule is decidable
from a write's declared imports; reachability needs the whole graph. The gate does not approximate
it. That obligation stays with the completion gate and CI.

## Block 6 prerequisite — measured, not assumed

Block 6 ships norms requiring no authoring. Its prerequisite is knowing what the install path demands
of a user today. Measured rather than assumed, and the gap is larger than the block's own framing
suggests:

| What a non-expert must supply today | Evidence |
| --- | --- |
| An evidence manifest, hand-written | `.normproof/evidence-manifest.json` — 11 entries, authored here |
| A judge input naming a task and profile | `.normproof/judge-input.json` |
| A write-rule set | `.normproof/write-rules.json` |
| Hook configuration wiring three entries | no installed command emits it |

And the packaged entry point is the retired one. `package.json` declares exactly one binary — the
terminal supervisor's `np` — and `test/package/package-acceptance.ts:280` asserts that shape while
asserting its help text advertises `np attach` and `np control`, the transport D2 retired. The three
tiers that *are* the product ship no entry point: judge, completion gate, and write gate are reachable
only by path inside this repository.

So Block 6 is two problems, and the packaging one is upstream of the content one. Shipping better
norm packs to a user who cannot invoke the judge changes nothing. The block plan therefore has to
cover: an entry point for the three tiers, generated configuration rather than hand-written manifests,
and only then the pack content itself.

This is a deviation from the block's stated framing ("ship norm packs that require no authoring"),
recorded here rather than silently absorbed. The framing assumed authoring cost was the only barrier;
measurement shows invocation is a barrier too, and it comes first.
