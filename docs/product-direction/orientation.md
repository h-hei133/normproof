# Orientation

Written for a reader who has lost the thread — one question, one answer, and a proposed next step at the
end. It states where the project is, not where it is going; [`product-line.md`](product-line.md) owns the
direction and [`assurance.md`](assurance.md) owns what has actually been established.

---

## 1. What has been done since the direction reset, and how much of the plan is finished?

**Twenty-five commits.** The reset is `39d60d3 docs: establish product direction`, which created
`docs/product-direction/` and replaced the terminal-supervisor direction. Everything since:

| Commit | What it did | Block |
| --- | --- | --- |
| `39d60d3` | created this directory; the direction reset | — |
| `1ff308b` | **cut the v1 subsystem: 258 files, 69,547 deletions** | — |
| `be37f3f` | added missing invariants to `AGENTS.md` | — |
| `158346b` | targeted the shared hook contract, Codex first | D8 |
| `cf32b1a` | verdict reported in the judge's exit code | 1 |
| `087f873` | judge a workspace from a declared evidence manifest | 1 |
| `f00aca2` | unlocked the advisory obligation tier | 2 prereq |
| `b810424` | gate agent completion on open obligations | 2 |
| `c15225b` | evidence authority established at the collector | 3 prereq |
| `c92b4db` | obligations and applicability stated declaratively | 3 |
| `3328a7f` | dependency direction over a collected module graph | 4 |
| `3528475` | hook stdout parseable; compiled the entries hooks invoke | 5 prereq |
| `f318a9d` | deny a write that violates a declared rule | 5 |
| `5d08aa3` | one installed command; generated per-workspace configuration | 6 |
| `9d8ad8b` | recorded the one predicate that keeps three domains compiled | 7 |
| `88b9dc1` | fixed a determinism defect; recorded the assurance audit | — |
| `3ad3cdf` | one owner for the shared glob; wrote the forward direction | 10 |
| `689a9c5` | measured whether the norms can fail at all | 8 |
| `71d35af` | asserted the layer rule the audit should have written | — |
| `1911137`, `9cef637`, `615773d` | pre-registered, built and ran the three-arm pilot | 8 |

**What the plan called for, and what exists.** Ten blocks are defined. Six are delivered, two partly, one
is measurement-only, one is unstarted — the detail is in question 3.

**What was built, in one paragraph.** A judge that evaluates a workspace against a declared norm pack and
reports a verdict in its exit code. A declarative rule language, so a new rule is a pack file rather than
TypeScript. Architectural obligations over a real import graph — layer direction, transitive reachability,
cycle freedom. Two host gates: one that denies a violating write before it lands, one that blocks completion
while obligations remain. An installed `normproof` command with `init`, `judge` and both gates, so a user
who configures nothing can judge a workspace in two commands.

**The problems that remain** *(historical snapshot prior to Block 9 `9761fd3` and `D22`; unreachable supervisor modules and cycles were subsequently retired and resolved — see the end of this document and `decisions.md`)* are the subject of the rest of this document, and there are four: the central
claim is still unmeasured, 70% of the source serves no shipped surface, one missing predicate blocks
breadth, and six known dependency cycles are unfixed.

---

## 2. What is `dist/`? Its contents look identical to `src/`.

**It is compiled build output, not a backup, and it is deliberately not in git.** `.gitignore` line 2 is
`dist/`.

`npm run build` runs `tsc` over four entry points and writes JavaScript to `dist/`. It looks like `src/`
because TypeScript compilation preserves file layout and comments — it strips *types*, which are invisible
in a side-by-side glance:

| | `src/` | `dist/` |
| --- | --- | --- |
| Files | 309 `.ts` | 92 `.js` |
| `export type CliEntries` in `dispatch` | present | **0 occurrences — erased** |
| Tracked by git | yes | no |

Three things follow, and the second is the interesting one:

- **Deleting it is safe.** `npm run build` regenerates it. `npm run clean:build` removes it first.
- **The file count is a measurement, not an accident.** 92 of 309 modules are reachable from the four
  shipped entry points. `dist/` is therefore an exact reachability oracle: anything not in it serves no
  shipped surface. That is how §3.5 of [`assurance.md`](assurance.md) established that **217 modules and
  52,819 lines are unreachable** — the largest open architectural question in the project.
- **It is what the gates actually run.** `.codex/config.toml` invokes `node dist/adapters/write-gate/hook.js`
  rather than TypeScript through `tsx`, because `tsx` measured ~380 ms of cold start per invocation against
  ~30 ms for node. A gate that fires on every write cannot pay that. So `npm run build` must have been run
  for the gates to work.

---

## 3. Are all the other blocks completely finished? How many remain, and how far along is each?

**No. Seven of ten are finished.** The three remaining — 8, 9, and Block 4's cohesion/delegation — are
the incomplete work.

| Block | Status | What is actually there | What is missing |
| --- | --- | --- | --- |
| **1** Standalone judge | ✅ **Done** | exit code reports the verdict; one evaluation path | — (but see the caveat below) |
| **2** Completion gate | ✅ **Done** | blocks `Stop` with a structured gap list; terminates via `stop_hook_active` | not wired to the durable repair loop, deliberately |
| **3** Norm language | ✅ **Done** | rules are declarations; five hand-coded rules moved into the pack with no engine change | — |
| **4** Architectural obligations | ⚠️ **Partly** | dependency direction, transitive reachability, cycle freedom, volume ceilings | **cohesion** (the modular-mirage class, the one it called uncertain), delegation, reuse |
| **5** Fast gate | ✅ **Done** | per-write denial at 39–50 ms; four rule classes, each with a denied and an allowed case | no `updatedInput` rewriting; no `PostToolUse` tier |
| **6** Packaged norms | ✅ **Done** | `normproof init` + `judge`; `np` retired from the package | — |
| **7** Second domain | ✅ **Done** | record projection, join predicate, member attribution, 13 review obligations migrated, 2 closure files deleted | — |
| **8** Measure the claim | ⚠️ **Partly** | vacuity instrument built and run (16/19 have teeth, 0 vacuous); pilot pre-registered, run, and reported | the experiment itself is **underpowered** — see question 4 |
| **9** Resolve the limbo | ❌ **Not started** | prerequisites only: it splits into three separate decisions | 217 unreachable modules still undecided |
| **10** One matcher | ✅ **Done** | four glob copies collapsed into one owner, semantics pinned by test | a fifth matcher with different semantics, left alone deliberately |

**Two caveats on the "done" column**, both recorded rather than glossed:

- ~~**Block 1's "exactly one evaluation path" is true only on the shipped surfaces.**~~ **Closed
  2026-08-16.** The task manifest is now required, so there is no input for which a second evaluator is
  selected; `src/legacy` is retired. See `assurance.md` §3.2, including the second door the audit missed.
- **Block 4 left dependency cycles unfixed** and made the cycle rule advisory instead. Four of the eight
  then visible were fixed on 2026-08-16 — three were a shared type declared in the module that first needed
  it, so naming it created a cycle. On 2026-08-21 the graph started counting dynamic imports, and the count
  went to **fifteen**: widening the scan did not create cycles, it stopped hiding them, since a pair of
  modules importing each other dynamically has deferred a cycle rather than removed one (see D11). Thirteen
  are inside `adapters/cli-supervisor` and two inside `runtime/agent-reconciliation`. **Neither directory is
  in `dist/`**, which holds 88 of 305 modules, so both sit in the unreachable set whose retirement Block 9
  owns, and restructuring code that may be deleted is work at the wrong altitude. `judge:self` stays
  `partial` for that reason, and the obligation is deliberately not narrowed to make it pass.

---

## 4. The pilot did not demonstrate the project's value. Is the problem the project or the test?

**The test, and specifically its design — which was mine.** But the honest answer has two halves, because
"the project has no value" is not ruled out either.

### What went wrong with the test

Three design errors, in descending order of severity:

1. **Arm C's gate never fired, so the treatment was never applied.** A one-shot subagent's individual writes
   cannot be intercepted, so arm C ran as completion gating — and with zero violations to report, the gate
   had nothing to say. Arm C was operationally identical to arm A. **A comparison in which the treatment
   never occurred cannot support a conclusion about the treatment.**
2. **The tasks were too small.** 2,458 control-arm lines across three tasks, roughly 800 each. This
   project's founding measurement puts the correlation between total lines and architectural smells at
   **r=0.94**, observed on codebases orders of magnitude larger. Decay is a volume phenomenon and there was
   not enough volume.
3. **The prompt specified the directory layout.** So the structural decision most likely to go wrong was
   made by the task, not the agent. That was deliberate — a layer rule needs layers to exist — but it
   removed the main opportunity for violation.

### Is the project itself the problem?

**Unproven either way, but not unevidenced.** Two things separate the question:

- **As a gate — undemonstrated.** Whether in-session enforcement beats prompt-delivered norms is exactly as
  unmeasured today as before the pilot. That is the central product claim and it has never been tested.
- **As a judge — demonstrated, narrowly but genuinely.** When two obligations about the compatibility layer
  were added, the judge found **21 dependencies** where a careful hand audit — mine, an hour earlier — had
  found **2**. It looked for direct imports; the real exposure was transitive. That is the product doing
  something a human reviewer measurably failed to do on this repository.

So the position is: the judge tier has evidence behind it, the gate tier does not. That is precisely the
"floor" [`evaluation-plan.md`](evaluation-plan.md) describes — an architecture fitness function with an
evidence chain, standing on prior art — and the experiment exists to find out whether the project is more
than that floor.

### The improvement plan

Four changes, in order of how much they matter:

1. **Make arm C a real gate.** Run the arms through a host that actually fires the hooks, so a violating
   write is denied in-session. This is question 5.
2. **Use tasks that can decay** — larger, or better, *extension of an existing codebase* where the structure
   is inherited and the agent must decide where new code belongs. That is the condition under which the
   original study observed decay.
3. **Stop specifying the layout.** State the goal; let the agent choose the structure. Then the layering
   norm has something to constrain.
4. **Add repetitions**, so run-to-run variance can be distinguished from an arm effect.

---

## 5. Could Codex CLI be driven directly instead? Would that work?

**Yes — it is installed, it has the right flags, and it fixes the pilot's central defect.** This is the
strongest available improvement, and it is consistent with D8's decision that Codex is the first host.

`codex-cli 0.147.0` is on this machine, and `codex exec` runs non-interactively with exactly the controls an
experiment arm needs:

| Flag | Why the experiment needs it |
| --- | --- |
| `-C, --cd <DIR>` | each arm runs in its own workspace |
| `--skip-git-repo-check` | the workspaces are not git repositories |
| `--ignore-user-config` | stops the operator's own config leaking into an arm |
| `-c <key=value>` | wires arm C's hooks and leaves arms A and B without them |
| `--dangerously-bypass-hook-trust` | lets automation run hooks without an interactive trust prompt |
| `-s, --sandbox` | bounds what a generated program may do |
| `--ephemeral` | no session files left behind |

**Why this is better than the subagent pilot, and not merely different.** `.codex/config.toml` in this
repository already wires both gates as Codex hooks. So arm C would run with `PreToolUse` firing
`dist/adapters/write-gate/hook.js` on every write — **the gate denying a violating write in-session, which is
the actual product mechanism**. The subagent pilot could not do this at all; it could only judge afterwards.
That single change converts arm C from "no treatment applied" into the treatment the project is about.

**What still has to be handled, stated because none of it is free:**

- **Authentication and cost.** `codex exec` needs a logged-in Codex account, and each run costs tokens
  against it. That is the operator's budget, not this repository's.
- **Hook trust.** Codex requires hooks to be trusted; automation needs the bypass flag, which is a
  deliberate weakening of a safety prompt and should be scoped to the experiment's workspaces.
- **The gates must be built.** They run `dist/`, so `npm run build` is a precondition, and the arm C
  workspace needs a config pointing at absolute paths since it lives outside this repository.
- **A different model family.** Codex is not the model this session runs on. That is fine and arguably
  better — it is constant across arms, so it cannot bias the comparison, and it removes the last trace of
  the contamination concern.
- **Determinism.** Model output is not reproducible, which is why repetitions matter more than a single
  point per arm.

**One thing it does not fix:** the tasks still have to be large enough to decay. Driving a real gate over
three 800-line greenfield tasks would produce nine more zeros. The host change and the task change are both
required, and the task change is the one that decides whether the experiment can discriminate at all.

---

## Proposed next steps

Ordered by evidence gained per unit of effort, with the reasoning rather than a bare list.
1. ~~**Re-run the experiment through `codex exec`, with tasks that can decay.**~~ **Run 2026-08-21; six
   runs, all completed, and underpowered a second time.** Both registered fixes worked: the gate fired on
   eight real writes with an audit trail proving it, and the task was an extension with the layout withheld.
   Every arm still scored zero. The fix that was missing is the one neither fix addressed — **the task did
   not decay.** All six runs produced the identical, correct import structure, so there was no violation for
   a gate to prevent. ~~Finding a task that decays is now the binding prerequisite (`assurance.md` §6 item
   11), and it is a harder problem than wiring the experiment was.~~ **Closed 2026-08-22: the calibration
   found the task.** A catalogue scenario grew a God Module from 39 to 61 public functions across states at
   707 → 1,103 lines with file count fixed at six — the delegation class has a non-zero base rate and a
   growth trajectory (`assurance.md` §1.10). The binding prerequisite is now expressing that class as an
   obligation, then the gated comparison.
2. ~~**Retire `virtual-host` and the legacy fallback.**~~ **Done 2026-08-16**, and neither caller was
   retired to do it: the fallback was selected by an absent manifest rather than reached by a caller, so
   requiring the manifest closed it. The two compatibility obligations did not become blocking — they were
   retired, because a rule forbidding reachability into a deleted directory cannot be violated and would
   have been vacuous. `pi-shadow` remains a separate question: it owns ten npm scripts including
   `fixtures:regen`, so it is a development surface rather than dead code.
3. **Express the delegation class as an obligation.** Newly unblocked: the calibration measured a
   39-function God Module at 707 lines, replicated on the same module by an independent run, so a rule about
   responsibility centralisation now has a readable firing rate. It needs the collector to emit per-module
   exported names — an addition to the `module-graph` source rather than a new source kind — plus a
   counter-example in the vacuity harness. `assurance.md` §1.9 carries the numbers, including the instrument's
   first probable false positive and why the exemption list was *not* widened after seeing it.
4. **Fix the remaining four dependency cycles**, all inside `adapters/cli-supervisor`. Unlike the four
   already fixed, these are real value-import cycles among `session.ts`, `operator-handoff/`,
   `session-lifecycle/` and `proof-publication/`; breaking them means restructuring, not moving a type.
   They are the last thing standing between the repository and a proven verdict on its own norms, and they
   are deliberately behind step 4 — that subtree may not survive it.
5. **Then Block 9's cluster decision**, which genuinely waits on step 1: if gating wins, a denial needs the
   repair loop that already exists and should be wired; if prompting matches it, that loop has no caller and
   should be retired. 52,819 lines wait on that answer.
6. ~~**Then Block 7** — the record projection and the join predicate, designed but unbuilt.~~ **Delivered
   2026-08-21** in `764be37` and corrected in `c3227c5`: both requirements built, thirteen review obligations
   migrated, two closure files deleted. See `assurance.md` §3.8 for what the review of that delivery found.

**What not to do:** do not adopt a public agentic benchmark as an acceptance oracle — measured, roughly a
third of SWE-bench passes come from solution leakage and another third from tests too weak to detect a wrong
patch. Do not add prompt-level anti-circumvention text; it measured 80% → 80%. And do not soften a verdict
to close the recall gap, since precision is the only structural advantage deterministic evaluation has.

## Where this stands after the comparison and the retirement

Steps 4 and 5 above are closed by events rather than by argument, and step 1's answer arrived.

**Step 1 answered, and not the way the line assumed.** The gated comparison ran. Prose beat the control
decisively and the gate was indistinguishable from prose — `C ≈ B < A`, exact one-sided p = 0.0079 for the
prose arm. So the branch step 5 was waiting on resolves to "the repair loop has no caller": D12 records the
four delivery surfaces that follow, D13 records what stayed open.

**Steps 4 and 5 are moot together.** The four `cli-supervisor` cycles were not restructured; the subtree that
held them was retired, which step 4 anticipated when it said "that subtree may not survive it". `9761fd3`
removed 198 source modules and 162 test files, took the repository from fourteen proof gaps to three, and left
zero dependency cycles. The 52,819 lines that were waiting on an answer are gone, and `judge:self` now fails
only on three live contract modules over an advisory ceiling.

**What is next, in order.**

1. ~~**The three surviving over-ceiling contract modules.**~~ **Delivered 2026-08-25.**
   `artifact-contracts.ts` split by artifact family, `interface-contracts.ts` by lifecycle phase, and
   `sidecar-contracts.ts` reduced via primitive consolidation into `src/utils/schema-validation.ts`.
   `judge:self` reached **`proven` with zero gaps across all nineteen obligations** (19/19 satisfied, 0 cycles).
2. ~~**The false-positive rate over external repositories.**~~ **Delivered 2026-08-25** across 4 repositories (823 modules / 182k lines).
   God module 0.0% FP (0/13), Unstable dependencies 51.2% FP (22/43, all 22 are fanIn=0 entry points; 0.0% when fanIn>=1),
   Hub-like no population (0 triggers), Scattered functionality 100.0% FP (86/86, ubiquitous local helpers). See `assurance.md` §1.13.
3. **The protocol endpoint**, authorised as D18: a stateless newline-delimited JSON-RPC stdio endpoint
   implementing `server/discover`, `tools/list`, and `tools/call` under revision `2026-07-28`, strictly
   preserving the zero-runtime-dependency contract.
4. **The gate triad — declined per D18.** The three-arm comparison measured the claim the triad exists to
   rescue and found no gain over prose; the gate remains an optional shipped surface with its known ceilings
   on the record.
5. ~~**The generated default pack says something true about somebody else's code.**~~ **Delivered 2026-08-26.**
   Four portable obligations, derived volume ceiling, cycle tier aligned with the shipped pack (D19).
   First-run distribution over the three pinned repos moved from `failed`×3 to `failed`/`partial`/`partial`
   with named findings. The nineteen-obligation pack is documented as this repository's own self-description.
6. **Adoption and packaging (V7)**: with V1–V3 complete and a default pack that is honest on foreign code,
   the remaining frontier is adoption surfaces when authorized.

**What not to do, unchanged**, plus one addition: do not report a retirement complete while a documentation
lock still points at a removed module. The first attempt left thirty of them, and the rule that catches it is
already written in AGENTS.md.
