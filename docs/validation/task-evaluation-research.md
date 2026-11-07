# Task evaluation research — conclusions only

Status: research complete, nothing implemented, nothing authorized. This page carries the
conclusions so they survive a fresh clone; the working paper lives in the git-ignored
`.wiki/features/task-evaluation-research.md`. No product source, grammar, shipped pack, baseline,
GOAL or permission was changed by this work.

Same split as [maintenance-research](maintenance-research.md) and
[graph-input-research](graph-input-research.md): `.wiki/` is deliberately untracked, and this
paper is *input to C3, J5 and D0*, not approved policy.

Base: normproof `716cfea`, experiment `722c07c`.

## Four findings that change the design

**1. Separate the norm before comparing the placement.** A state invariant requires the current
state to hold no violation. A grandfathered transition may let an old violation survive ordinary
edits. A ratchet requires no regression relative to an explicitly accepted input. Their passing
conditions differ; matching ids, scanners or numbers does not establish equivalence.

**2. The existing local pre-action gate is not the whole-workspace judge run early.**
`filenameTokens` covers only new files. `moduleFunctionCeiling` is a literal and cannot read the
baseline. `forbiddenImport` sees only the declared target in the proposal, not the complete future
graph. Direct layering can be audited equivalently inside a restricted scope; reachable rules,
ratchets and cross-file final state each need their own column.

**3. Natural task utility and controlled recovery are measured separately.** J5/J6 require a task
that is both functionally completable and norm-satisfiable. Only J7 injects a violating draft. A
refusal that leaves the initial state compliant is *prevention*; without a subsequent effective
write there is no *repair*. A CI run observing the terminal snapshot measures detection; only a
model that receives the feedback and keeps editing is an intervention.

**4. The statistical unit precedes the sample size.** Repeats of one task, variants derived from
one defect, and several checkers over one snapshot are not new independent tasks. Fix the intended
use, the minimum valuable benefit, the allowed harm and the budget first, then judge with
task-family pairing and uncertainty. External percentages do not choose those values for the
operator.

## The comparison contract

Four semantic types, each with a different passing condition and a different identity requirement:

| Type | Fact judged | What passing can still leave | Identity |
| --- | --- | --- | --- |
| State invariant | V(W') is empty | no proof of functional completion or of no leakage | current full scope each time; a read failure is not an empty set |
| Grandfathered transition | only a class of new violations is barred | V(W') may be non-empty; C06 is the live example | needs initial-state existence and operation class |
| Violation-set ratchet | no violation outside an explicitly frozen set F | old violations still in F may exist | matcher and update policy are inputs; re-introducing a shrunk entry counts as new |
| Per-module count ratchet | count per path ≤ B[path], else ≤ seed | high but accepted counts pass; non-growth does not prove layering | B is declared evidence; judge never writes B; rename gets no heuristic mapping |

C06's old-name allowance is a grandfathered transition, not an absolute naming invariant. The
generated write-rules file is empty, so any experiment must supply audited rules explicitly; `init`
does not compile these whole-repository obligations into an equivalent pre gate.

## What the sources settle

ArchUnit's `FreezingArchRule` shrinks a writable violation store during evaluation. dependency-cruiser
separates ignore-known *detection* from full, shrink-only and format-only *updates* — running with a
frozen known-set does not shrink it. Those are different update policies and must not be reported as
one ratchet. ContextCov's flagged-sample design is an adjacent method, not a rate to transfer.

The state/transition table in the working paper covers eleven scenarios with positive and negative
cases each: editing an old violation, creating a new one, a directory already over its ceiling,
per-path counts, rename and delete, legal moves, multi-file repair, empty/no-op, unsupported tools,
read/root/config failure, and declared readers. None of those fixtures has been executed; they are
acceptance inputs for C3.

## Pre and CI agree only under stated conditions

Local agreement requires the same real root, complete proposal bytes, the same path/type/source
scope, an explicit direct prohibition, matching resolution semantics, a complete terminal graph and
a target that actually exists — and no other file changing. Pre judges `a` inside `W`; CI judges
`W'` after completion. Only when those inputs are equivalent for that property can the two be
paired.

Differences that must be preserved rather than papered over: grandfathered old names, the
directory new-file count+1 rule, literal-versus-baseline divergence, rename identity, cross-file and
transitive graphs, partial edits, empty content and future targets.

One consequence worth flagging for the main experiment: the current `direct noDependency`
obligation can report *satisfied* while holes exist and no bad edge was found. A main sample must
therefore also require the declared unresolved/completeness obligation to hold, or have an
independent oracle mark it unknown. That satisfied verdict alone is not whole-architecture
compliance.

## Thresholds are the operator's, not this document's

Ten fields are listed as candidates with methods and rationale, and **no value is selected**: the
intended use and primary benefit, the minimum valuable benefit δ, the maximum benign harm h, the
coverage floor c, ratchet usability, the time/usage budget, the monetary budget, the D0
integration and maintenance budget, sample size and precision, and the continue/narrow/pause rule.

The proposed decision rule is that a benefit lower bound ≥ δ, a harm upper bound ≤ h, coverage ≥ c
and all costs ≤ cap must hold **together** for the stated use; an interval spanning a threshold
means "not enough to decide". A p-value is not a substitute.

Sample precision can be designed from the zero-error case: with n independent benign units and zero
false refusals, the one-sided exact upper bound is 1 − α^(1/n). α and h are the operator's choice.
Repeats of one task and the two C06 rounds are not independent n.

## Handoff

The working paper carries the primary-source table (ArchUnit v1.5.1 `6c2d659e`, dependency-cruiser
v18.7.2 `f51bc48d`, ContextCov `2603.00822v2`, runtime verification `2610.09793v1`, Koehn paired
bootstrap, Cameron/Miller cluster inference, SciPy 1.16.2), the ten-field preregistration list for
J5, and a D0 work-order table.

Nothing here starts J5, J6, J7 or D0, and nothing promotes a product direction. C3 freezes the
semantics; J5 designs the tasks and oracle; D0 measures integration and maintenance cost. Each
keeps its own stop condition.
