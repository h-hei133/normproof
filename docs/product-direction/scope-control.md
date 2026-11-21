# Scope Control

> **Status update (2026-11-21):** Block 9 (`9761fd3`) completed the retirement below: the 198 unreachable terminal-supervisor and reconciliation modules and all 15 cycles were deleted from `src/`. Retained as historical scope-control record.

## Correction to the previous revision

An earlier revision of this directory recommended freezing the CLI supervisor wholesale — roughly 95k
lines — on the grounds that the product form was wrong.

**That was wrong, and the error mattered.** Measuring the supervisor's internal composition shows it
is not one thing. Roughly a third of it is checkpoint semantics, which are the product. Roughly half
is terminal transport and operator mediation, which is not. Freezing both discards work that
[`checkpoint-architecture.md`](checkpoint-architecture.md) depends on.

The corrected instruction: **separate the checkpoint pipeline from the transport, keep the first,
retire the second.**

## The supervisor, split

Measured across 19 top-level subdomains under `src/adapters/cli-supervisor/`:

### Keep — checkpoint semantics (≈6,140 lines, 32%)

| Subdomain | Lines | Role in the new design |
| --- | --- | --- |
| `proof-publication` | 2,017 | sealed publication of a checkpoint verdict |
| `repair-control` | 1,335 | the repair loop a gate denial must enter |
| `proof-preview` | 799 | gap list projection — becomes hook feedback |
| `proof-evaluation` | 424 | checkpoint judge invocation |
| `proof-publication-candidate` | 373 | candidate selection before publication |
| `packet-delivery` + `command` | 576 | request/response shaping |
| `supervisor-admission` | 154 | evidence admission at checkpoint |
| `completion-claim` | 61 | the claim a `Stop` gate adjudicates |
| `repair-result` | 54 | repair outcome intake |
| `verification-control` | 35 | verification sequencing |
| `final-candidate-observation` | 171 | terminal observation of the candidate |

These already implement the semantics the hook surface needs. They were built behind the wrong
transport, not built wrong. This is the single most valuable salvage in the repository.

**Measured position, and it is not what "keep" was supposed to mean.** None of these subsystems is
reachable from any shipped entry: `repair-control` has 25 source modules and ships zero, `proof-publication`
26 and zero, `proof-preview` 6 and zero, `supervisor-admission` 3 and zero, `completion-claim` 1 and zero,
`final-candidate-observation` 6 and zero. See [`assurance.md`](assurance.md) §3.5 for the full reachability
measurement — 217 of 308 modules and 52,819 lines are unreachable.

So D2 is half-executed. Block 6 removed the transport from the package; the semantics behind it were never
connected to the gate path. Block 2 deferred that connection explicitly as scope creep, and the deferral
was never picked up. "Keep" was read as "do not delete", and that is a third state the decision never
authorised.

**The rule that ends it, scheduled as Block 9 in [`product-line.md`](product-line.md): a subsystem is
wired only if a shipped surface calls it by the end of that block; otherwise it is retired.** Limbo is not
an option, because limbo is what produced the measurement above. Preserving a capability and retiring one
are both ordinary work; keeping a capability *unreachable* is neither, and it charges rent either way —
test duration, guard entries, and the cost of not being able to see what the project does.

The order matters and is argued where it is scheduled: the wire-or-retire answer depends on whether the
gate mechanism survives its first measurement. A gate that denies needs a repair loop, and `repair-control`
is that loop already written. A judge that only reports does not.

### Retire — transport and operator mediation (≈8,712 lines, 46%)

| Subdomain | Lines | Why it goes |
| --- | --- | --- |
| `session-lifecycle` | 3,152 | PTY, lease, shutdown, outer/inner terminal, pipe — the hook surface has no session to own |
| `local-control` | 2,027 | socket server and endpoint — hooks invoke a process; no server needed |
| `operator-guidance` | 971 | exists because the operator is in the loop; the gate removes them |
| `internal-attach` | 895 | attach has no meaning without a resident session |
| `stable-attach` | 877 | same |
| `operator-handoff` | 790 | the human claim the gate eliminates from the path |

Confirmed by keyword survey: PTY, socket server, raw-mode terminal, and process-signal code is
confined to `session-lifecycle`, `local-control`, `stable-attach`, `proof-publication/execution.ts`,
and `supervisor.ts`. The separation is clean at the boundary.

**Retiring this is a strict tightening of the authority model.** `AGENTS.md` establishes that written
is not delivered is not understood is not executed is not succeeded is not proven. Operator handoff
was the mechanism for crossing those gaps with a human in the middle. A programmatic gate removes the
human claim from the proof path entirely — there is no handoff to observe, no operator confirmation to
distrust.

## The v1 island

`project-development-feedback` — 214 files, 66,881 lines, 32% of the repository:

| Location | Files | Lines |
| --- | --- | --- |
| `src/contracts/proof/project-development-feedback` | 101 | 29,555 |
| `src/adapters/project-development-feedback` | 31 | 3,872 |
| `src/runtime/project-development-feedback` | 3 | 489 |
| `src/policy/project-development-feedback` | 1 | 238 |
| tests referencing it | 78 | 32,727 |

72% of `src/contracts`. Its only external consumers in `src/` are a re-export barrel, a policy index,
and its own policy module. Self-contained.

### Salvage before cutting

The concepts overlap the new direction — evidence pointers, admission, readiness gating, result
intake. But v2 reimplemented the overlapping parts (`admission` versus
`supervisor-evidence-admissions`; two separate preview implementations), so it is duplication rather
than reuse. The 7.6:1 contract-to-adapter ratio indicates contracts encoding one workflow's shapes
rather than reusable primitives.

**The salvage pass is done.** Results in
[`salvaged-obligations.md`](salvaged-obligations.md): 707 assertion titles extracted from the 78 test
files, clustered into four families, yielding obligation candidates and four additions to the norm
language requirements list.

It also corrected the premise it was run on. An earlier revision of this file claimed the 32,727 lines
of tests were the subsystem's real asset because they encode failure modes including uncertainty and
ownership retention. Measuring keyword density against the rest of the test suite showed otherwise:
`stale` appears **0** times in v1 against 189 elsewhere, `uncertain` **0** against 314, `ownership` 7
against 416, `canonical` 13 against 398. **Those invariants are v2 inventions already living in the
retained code**; salvaging them from v1 would copy a weaker earlier draft.

What v1 uniquely concentrated is narrower and genuinely useful — `metadata` 717 against 260, `replay`
197 against 63, `denied` 234 against 101:

| Family | Salvaged as |
| --- | --- |
| Metadata cannot become evidence | five obligation candidates; confirms the authority-class language requirement is load-bearing |
| Read failures stay attributed | four candidates; establishes that a failure is a typed cause, not a boolean |
| Admission requires a complete pointer | four candidates; v1's distinctive part is the **independently recomputing audit** |
| Replay and determinism | weak — v2's is stricter and retained; take only the validate-before-emit shape |

One structural finding beyond any individual rule: **115 of 630 assertions are phrased as denials** —
cannot, must not, never, rejects, refuses. The invariants this project cares about are naturally
expressed as a denial with a stated reason, which is exactly the shape the gate surface provides.

With the salvage recorded, the code can be cut. Git history holds the rest.

**Cut, and this section is now history rather than instruction.** No file under any
`project-development-feedback` path remains in `src/` or `test/`; the salvage in
[`salvaged-obligations.md`](salvaged-obligations.md) is what survives, as intended. What is left of the
named-superseded code is much smaller: `pi-shadow` (1,266 lines) and `virtual-host` (289). `src/legacy`
(393) was the third until 2026-08-16, when it was retired.

The reason recorded here for retiring all three — that they were the only callers able to reach the legacy
truth kernel — turned out to be the wrong reason, and it is worth keeping the correction visible. The
fallback was not reached by a caller; it was selected by an input condition, an absent task manifest.
Requiring the manifest closed it, and neither caller had to go. `virtual-host` had always built one. See
[`assurance.md`](assurance.md) §3.2.

### Why the burden of proof is on keeping

Deletion is recoverable through git history. Keeping charges rent every cycle: test duration, a
1,170-line contract barrel, structure-guard entries, every future refactor routing around it, and the
cost of not being able to see what the project does.

## v0 remnants

`pi-shadow`, `virtual-host`, and related: superseded. `sidecar-file` (165 lines) is retained and
promoted — it is the file-in/file-out judge entry point Block 1 needs.

## Not doing

| Not doing | Why |
| --- | --- |
| Terminal ownership, PTY, screen scraping, keystroke injection | excluded by `AGENTS.md`; the hook surface is the supported channel |
| Resident daemon or long-lived server | hooks invoke per event; startup cost is the constraint |
| Operator handoff, attach, socket control | replaced, and its removal tightens the authority model |
| Model-based judging in the gate path | deterministic precision 83.8% versus 69.8% best of twelve model judges, plus injection resistance |
| Hosted service | a comparable project's hosted layer shut down while its library survived |
| Editor plugin, TUI, dashboard as primary surface | no verification tool in the reference set adopted these |
| Community-contributed domain packs as a plan | 82.8% vendor-authored in the largest comparable ecosystem; five community packs in nine years in another; a third abandoned its registry |
| A second domain before the norm language | each domain currently costs TypeScript |
| Norm text injected through `additionalContext` | recreates the context-pressure problem; inject gaps only |

## Working discipline

The audit found a specific failure mechanism: correct work at the wrong altitude. The archived
diagnosis of the v1 island identified it as the largest architectural pressure point in the
repository, rated the risk high, and recommended splitting large contract modules into smaller
files — without asking whether the subsystem should exist.

Three checks, in order, before starting work:

1. **Altitude.** Is this diagnosis at the level of "this file is too large" or "this product line is
   dead"? The first generates unbounded correct-looking work.
2. **Criticality.** Is this proof-critical or operational? Proof-critical is fail-closed without
   exception. Operational requires correct, bounded, diagnosable — not exhaustive uncertainty
   coverage. `AGENTS.md` currently makes no such distinction, which is how eleven goal versions went
   into publication atomicity.
3. **Retirement.** `AGENTS.md` forbids rebuilding an established owner but says nothing about
   retiring one that no longer serves a product line. That asymmetry accretes by construction.

These three checks are now invariants in `AGENTS.md` rather than guidance here: criticality tiers
separate proof-critical from operational rigor, the altitude check sits in operating discipline, and
retirement is stated as the counterpart to preservation. `AGENTS.md` also gained a norm pack section
proportionate to the asset's importance and a product form invariant stating that NormProof is
invoked rather than resident.
