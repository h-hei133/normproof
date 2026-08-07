# Differentiation

The question this document answers: **the spec-driven ecosystem already helps agents follow a
process. Why build NormProof?**

The answer is not that those products are weak. One is GitHub-official; another has 268.4k stars.
The answer is that **all of them share one mechanism, and that mechanism has been measured to have no
architectural effect.**

## What the ecosystem actually does, mechanically

### spec-kit (github/spec-kit)

A Python CLI (`specify-cli`) plus project scaffolding under `.specify/`, exposing prompt files as
`/speckit.*` slash commands across 30+ agent products.

| Command | Produces |
| --- | --- |
| `/speckit.constitution` | governing principles document |
| `/speckit.specify` | the spec — what and why |
| `/speckit.plan` | technical plan, stack, architecture choices |
| `/speckit.tasks` | actionable task list |
| `/speckit.implement` | code |
| `/speckit.analyze` | cross-artifact consistency |
| `/speckit.checklist` | quality checklists on requirements |
| `/speckit.converge` | reads codebase, appends remaining work as tasks |

**Enforcement: none.** This is not a criticism inferred from the outside — it is what the mechanism
is. The constitution is authored by the agent from your prompt and is *read by the model*; it guides,
it does not gate. `/speckit.analyze` compares documents to documents. `/speckit.checklist` validates
English against English — its own description is "unit tests for English." `/speckit.converge` is the
closest thing to a spec-versus-code check, and it produces *more to-do items* rather than a pass or
fail. The spec is not compiled, not executed, and not diffed against the implementation by any tool.

What *is* deterministic in spec-kit is entirely packaging-level: `bundle validate` does structural and
reference checks on a bundle manifest; `bundle build` produces a versioned zip; template resolution
order and idempotent installs. Correctness-level checking does not exist.

The project's own discussion board carries the complaint in its sharpest form: *SpecKit "creates the
illusion of work, generating a bunch of text."*

### superpowers (obra/superpowers)

A per-harness plugin shipping a library of ~14 markdown skills plus a bootstrap, installed through
each host's plugin mechanism. The bootstrap is injected at session start and again after compaction;
individual skills fire on trigger rather than sitting in context — a genuinely good context design.

**Enforcement: procedural, by agents reviewing agents.** The seven-step workflow is prose the model is
told to obey. The TDD skill drives RED-GREEN-REFACTOR and reportedly deletes code written before
tests. `requesting-code-review` sorts findings by severity where critical issues block progress.
`subagent-driven-development` applies two-stage review.

The framing is emphatic — "Mandatory workflows, not suggestions" — but the mechanism is *the model
following instructions plus a second model checking*. That is a real quality signal. It is not a hard
guarantee. The programmatic tests in the repository test the framework itself, not your work.

## The one thing they share, and the measurement that undermines it

Both deliver norms as **text the model is asked to honour**. spec-kit writes documents; superpowers
injects skills. Neither can deny an action.

The controlled study of agent-driven development ran exactly this variable. Four progressively more
detailed prompt-specification stages, measured against code, structural, and architectural smell
levels:

> **Prompt stage mattered nowhere (p > 0.8).**

More detailed specification produced **no statistically significant improvement at any smell level**.
Meanwhile few-shot prompting made the largest models *worse* on Long Methods (11 → 13; 5 → 8).

This is the strongest possible statement of the gap: the mechanism the entire spec-driven ecosystem
relies on has been measured against the outcome NormProof targets, and it did not move it.

`innovation.md` reached this conclusion from first principles — prompt norms compete for context and
depend on attention. The measurement is stronger than the intuition: it is not that the norm is
*sometimes* missed. It is that adding norm text to the prompt **did not improve architecture at all**.

## What NormProof does instead

| | spec-kit | superpowers | **NormProof** |
| --- | --- | --- | --- |
| Delivery | CLI + documents + slash commands | plugin + markdown skills | norm pack + judge + gate |
| Norm reaches the agent as | a document it reads | a skill injected in context | **a gate it must pass** |
| Can it deny an action? | no | no | **yes** |
| Who decides pass/fail | the model | a second model | **deterministic kernel** |
| When | before (plan) and after (converge) | during, by convention | **at the moment of the write** |
| Fails | open | open | **closed** |
| Architectural coverage | not checked | not checked | **the primary target** |

The mechanism is described in [`checkpoint-architecture.md`](checkpoint-architecture.md). In short:
the host agent CLI's hook surface can **deny a tool call before it executes** and can **block the
agent from finishing** while returning a structured reason into its loop. Norms compiled onto that
surface do not depend on the model reading anything.

## The strategic position: complement, not competitor

This is the part worth being deliberate about.

spec-kit produces `spec.md`, `plan.md`, `tasks.md`, and a constitution. Those are **exactly the
artifacts a gate needs as input** — a stated requirement set, and stated principles. spec-kit's
structural weakness is that nothing checks the code against them. NormProof's function is precisely
that check.

Therefore the position is **the missing enforcement layer beneath the spec-driven ecosystem**, not a
rival to it:

- read `spec.md` / `plan.md` / constitution as a norm-pack source;
- compile the stated requirements into obligations;
- gate at checkpoints during implementation;
- return unmet obligations into the agent's loop as blocking feedback.

This is a materially better position than competing. spec-kit carries GitHub's distribution and 30+
agent integrations; superpowers carries a very large installed base. Supplying what a popular,
validated ecosystem structurally cannot supply is a stronger place to stand than asking users to
choose.

It also matches the pattern that worked elsewhere: the reference policy-checking CLI in this space
did not invent a policy language — it repackaged an existing engine into a form people would adopt,
and its own framing was that **form is the adoption lever, not the evaluator**. Here the equivalent
move is to take the ecosystem's existing artifacts and supply the enforcement form.

## The risk this creates, stated plainly

Being a layer beneath someone else's ecosystem means depending on their artifacts and on host hook
surfaces you do not control.

Mitigations, in order:

1. The gate must be **useful with no upstream artifacts at all** — a packaged norm pack alone must
   produce value, so spec-kit is an optional input rather than a dependency.
2. Hook payloads must be treated as **A1/A2 adapter-collected evidence**, never as proof truth, so a
   host surface change degrades coverage rather than corrupting verdicts.
3. The judge must remain invocable **without any host** — a plain command over a workspace — so the
   product survives any single host's decisions. This is also what keeps CI enforcement possible.
