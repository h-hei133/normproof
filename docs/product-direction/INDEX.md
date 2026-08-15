# Product Direction

This directory is the single entry point for **where NormProof is going and why**.

## The direction in one sentence

NormProof **supplies the architecture a user cannot specify, and enforces it at checkpoints during
the agent's session** — as a deterministic gate that denies a violating change before it lands,
rather than a review that reports on it afterward.

## The problem, stated precisely

Two problems, one mechanism.

**Architecture decays with volume, invisibly, and capability does not fix it.** In agent-driven
development, total lines of code correlate with architectural smells at **r=0.94 (p<0.001)** — while
the same growth in file count shows **no significant correlation with code-level smells at all**
(0.33, p=0.153). Existing tooling cannot see the thing that is going wrong. More capable models did
not produce better architecture, and progressively more detailed prompts produced **no statistically
significant architectural improvement (p>0.8)**.

**A user who cannot describe a clean architecture cannot ask for one.** The requirement that the
prompt carry the norm is exactly the requirement a non-expert cannot meet — and the measurement
above says it would not work even if they could write it.

The mechanism that addresses both: **do not ask the prompt to carry the norm. Compile the norm into a
gate the agent passes through.**

## Reading order

1. [`decisions.md`](decisions.md) — settled decisions with the reasoning that settled them and the
   condition that would reverse each. Read first; it is the shortest path to what is fixed and what
   is still open.
2. [`product-thesis.md`](product-thesis.md) — what the product is, who it is for, and the measured
   basis for believing the problem is real and growing.
3. [`differentiation.md`](differentiation.md) — how this differs from spec-kit, superpowers, and the
   spec-driven ecosystem, and why the difference is structural rather than a matter of quality.
4. [`checkpoint-architecture.md`](checkpoint-architecture.md) — the core technical design: how norms
   become in-session gates through the host agent's hook surface, and where the supervisor went.
5. [`current-state-audit.md`](current-state-audit.md) — evidence-based diagnosis of the repository as
   it stood at commit `9d3e530`, including which parts of the existing supervisor are the product and
   which are transport. A dated measurement, deliberately unrevised.
6. [`norm-language.md`](norm-language.md) — the binding technical constraint, and what Block 3 did
   about it: obligations and applicability are now declarative, and what remains unexpressible is
   listed with the reason.
7. [`product-line.md`](product-line.md) — the single product line, its ordered work blocks, and the
   falsifiable hypothesis each must settle.
8. [`evaluation-plan.md`](evaluation-plan.md) — how this project measures itself, including a
   self-contained experiment that does not depend on any public benchmark.
9. [`scope-control.md`](scope-control.md) — the keep, retire, and not-doing lists, and the working
   discipline that prevents the drift the audit measured.
10. [`salvaged-obligations.md`](salvaged-obligations.md) — obligation candidates extracted from the v1
    subsystem before removal. Input to Blocks 3 and 4, not a specification.
11. [`orientation.md`](orientation.md) — start here if the thread is lost: what has been done since the
    direction reset, which blocks are finished and which are not, and what the open problems are. One
    question, one answer.
12. [`assurance.md`](assurance.md) — what the project has actually established versus only claimed: the
    benchmark question answered plainly, measured test-coverage reality, confirmed defects and stale
    claims in the tree, and a ranked improvement plan. Read it against `evaluation-plan.md`, which states
    the intent this one audits.

## Scope of ambition

This directory does **not** narrow the project to software engineering. Multi-domain norm engineering
remains the destination, and the domain research under `docs/research/` remains valid input.

What it fixes is the **order**. The signal that matters is structural, and structure exists in every
domain — a data analysis has a structure, a paper has a structure. But while each domain was an
engineering project rather than an authoring task, adding domains multiplied cost without multiplying
capability. One domain first, then the language that makes the second one cheap, then breadth.

**Block 3 delivered that language, so the hold on breadth is lifted** — see D6 in
[`decisions.md`](decisions.md) for what still gates a candidate domain.

## Authority of this directory

This directory states **direction**. It does not state executable truth and it does not grant
authority.

- `AGENTS.md` remains the source of long-lived invariants. Nothing here weakens the authority model,
  the evidence authority levels, the frozen `RunInputs` boundary, or the fail-closed discipline. If
  anything here appears to conflict with `AGENTS.md`, `AGENTS.md` wins and the conflict is a defect
  in this directory.
- Contracts, code, and tests remain executable truth.
- `verdict.json` and `ledger.json` remain proof truth.
- `STRUCTURE.md` remains current ownership and dependency placement.

What this directory supersedes is direction previously implied by
`docs/architecture/normproof-v2-plan/`. That package described a human-operated terminal supervisor
as the product surface. The **checkpoint semantics** it produced are retained and are central; the
**terminal transport** it was delivered on is not. See [`scope-control.md`](scope-control.md).
