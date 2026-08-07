# Checkpoint Architecture

This is the core technical design. It is what makes the norm reach the agent as a **constraint**
rather than as **text the agent may or may not honour**.

## The requirement

From `innovation.md`, two objections to prompt-delivered norms:

1. norms consume context, and a large enough norm set can trigger compaction before work begins;
2. norms depend on the model's attention, so a norm may be present and still not applied.

From the measurement in [`product-thesis.md`](product-thesis.md), a third and stronger objection:
**prompt detail had no significant effect on architectural quality at all (p>0.8).**

So the norm must reach the agent through a channel that is not the prompt, does not scale with norm
count, and does not depend on attention.

## The surface

Coding agent CLIs expose hook events that run external programs at defined points in the session. The
relevant property is that some of them **can block**.

Verified on the Claude Code hook surface:

| Event | Fires | Can block | Mechanism |
| --- | --- | --- | --- |
| `PreToolUse` | before a tool call executes | **yes** | `permissionDecision: "deny"` + `permissionDecisionReason`; may also rewrite arguments via `updatedInput` |
| `PostToolUse` | after a tool call succeeds | feedback | `decision: "block"` + `reason`; may replace output via `updatedToolOutput` |
| `PostToolBatch` | after a parallel tool batch resolves, before the next model call | **yes** | exit 2 stops the agentic loop; `decision: "block"` |
| `Stop` | when the agent finishes responding | **yes** | `decision: "block"` + `reason` — prevents stopping and continues the conversation |
| `SubagentStop` | when a subagent finishes | **yes** | same |
| `TaskCompleted` | when a task is marked complete | **yes** | exit 2 prevents completion |
| `UserPromptSubmit` | before the prompt is processed | **yes** | can also inject `additionalContext` |
| `SessionStart` | session begins or resumes | no | `additionalContext` injection |

Payload on stdin includes `session_id`, `transcript_path`, `cwd`, `permission_mode`,
`hook_event_name`, and for tool events `tool_name`, `tool_input`, `tool_use_id`.

Two properties matter more than the rest:

- **Silence is not approval.** On `PreToolUse`, exit 0 with no output falls through to the normal
  permission flow rather than granting. The surface is fail-closed-compatible, which is required by
  `AGENTS.md`.
- **Blocking carries a reason back into the model's loop.** `permissionDecisionReason` and
  `Stop`'s `reason` are structured feedback, not just refusal. This is what makes a gate a repair
  loop rather than a wall.

Non-blocking channels also matter: `additionalContext` is capped at 10,000 characters, which is the
budget for injecting a gap list rather than a norm library.

**Portability.** Other hosts expose less. The design must therefore degrade rather than break — see
Degradation below.

## The design

```
                          norm pack (declarative)
                                   |
                                   v
   agent tool call  ──►  [ PreToolUse gate ]  ──►  allow / deny + reason
                                   |
   tool batch done  ──►  [ checkpoint judge ] ──►  gap list → additionalContext
                                   |
   agent says done  ──►  [ Stop gate ]        ──►  block + unmet obligations
                                   |
                          CI re-judges independently
```

Three checkpoint classes, in increasing cost and decreasing frequency.

### Fast gate — `PreToolUse`

Runs on every write. Must be near-instant.

Only obligations decidable from the tool input plus cheap workspace facts:

- a write that would create an import crossing a forbidden layer boundary;
- a write that would push a directory past its declared file ceiling;
- a write to a path outside the declared mutation boundary;
- a new file whose name violates naming discipline.

Denial returns the obligation identity and the required repair as `permissionDecisionReason`. The
agent receives a specific, located instruction at the moment it would have made the mistake.

**This is the intervention the entire thesis rests on.** The architectural smell that correlates at
r=0.94 with volume is prevented rather than reported.

### Checkpoint judge — `PostToolBatch`

Runs after a batch settles. Budget: a few hundred milliseconds.

Obligations requiring the changed set rather than a single call — scattered functionality, unstable
dependency direction, duplication of an existing helper, cohesion of a newly split module. These are
the **modular mirage** detectors: files split without semantic cohesion following.

Output is a gap list injected as `additionalContext`, bounded by the 10,000-character cap.

### Completion gate — `Stop` / `TaskCompleted`

Runs when the agent claims done. Full judge pass.

This is where `problem.md`'s question is answered — *did the agent actually complete what was asked?*
Requirements stated in the task, or in an upstream `spec.md`, become obligations; unmet ones block
completion and return as `reason`.

The existing repair-control, gate, checkpoint, and admission semantics in the repository are this
layer. They already exist; they were built behind a terminal transport instead of a hook surface.

## Why this preserves the authority model

Every `AGENTS.md` invariant holds, and several tighten:

- **The Agent still cannot prove completion.** It can be denied; it cannot self-approve.
- **Hook payloads are adapter-collected facts, not proof.** `tool_input` is what the agent *intends*.
  It is A1-class trusted-configuration evidence at best and must never become proof truth. Proof
  evidence remains what the deterministic readers observe in the workspace.
- **No human claim enters the path.** Stricter than operator handoff, not looser.
- **Fail-closed is native.** Silence does not approve. An unavailable judge denies the write or
  blocks completion; it never allows by default.
- **Only the kernel decides.** Hooks are transport. The verdict comes from the same evaluation path
  as everything else.

One new invariant is required, and it is not currently in `AGENTS.md`:

> A gate that cannot reach a decision must deny, and a denial must always carry a repair path. A gate
> that can only refuse produces a stuck agent, which is worse than no gate.

## Degradation

Hook surfaces vary by host and change over time. Three tiers, and the product must be useful at each:

| Tier | Requires | Delivers |
| --- | --- | --- |
| **Gate** | blocking hooks | prevention at the moment of the write |
| **Checkpoint** | non-blocking hooks | in-session feedback, agent may ignore |
| **Judge** | nothing but a workspace | a plain command; CI enforcement |

The judge tier must be built first and must stand alone. It is the floor the other two are built on,
it is what runs in continuous integration where no host exists, and it is what makes the product
survive any single host's decisions.

## Where the supervisor went

The supervisor was never removed from the design. It changed from a **process the operator attaches
to** into a **role that runs at checkpoints**.

The v2 supervisor bundled two separable things:

| Supervisor role | v2 delivery | Now delivered by |
| --- | --- | --- |
| Decide what is admissible at a checkpoint | `supervisor-admission` | same code, invoked from a hook |
| Adjudicate a completion claim | `completion-claim`, `final-candidate-observation` | same code, at the `Stop` gate |
| Drive a repair loop after a failure | `repair-control` | same code, entered on gate denial |
| Project the gap list for the agent | `proof-preview` | same code, rendered into hook feedback |
| Seal the checkpoint verdict | `proof-publication` | same code |
| **Own a session, a terminal, a lease** | `session-lifecycle`, `local-control` | **nothing — removed** |
| **Mediate a human operator** | `operator-handoff`, `operator-guidance` | **nothing — removed** |

The first five rows are the supervisor. They are retained in full — 6,140 lines measured in
[`scope-control.md`](scope-control.md). The last two are how a human reached those roles in v2, and
the hook surface reaches them directly.

**The supervisor is not a third layer.** Judge, checkpoint, and gate are three moments at which the
supervisor's decision is invoked, with increasing authority to interrupt. Statelessness is what makes
the same decision path usable in all three: a hook invokes a process per event, so a supervisor that
owns a session cannot be a gate.

One capability genuinely does disappear: the ability for a human to intervene mid-session through
NormProof. That is deliberate. `problem.md`'s user has no operator, and the measured evidence says the
sequence that needs interrupting is the one between two tool calls, which is faster than a human
responds.

## What must not be built here

- **No screen parsing, no keystroke injection, no terminal ownership.** Already excluded by
  `AGENTS.md`. The hook surface is the supported channel and makes those unnecessary.
- **No daemon.** Hooks invoke a process per event. Judge startup cost is therefore a hard design
  constraint, not an implementation detail.
- **No model in the gate path.** The gate is deterministic. Deterministic evaluation measured the
  highest precision of any evaluator family (83.8% against a maximum of 69.8% across twelve model
  judges) and is resistant to prompt injection — which matters, because the input to a gate is
  attacker-adjacent by construction.
- **No unbounded norm text injection.** Injecting the norm library through `additionalContext`
  recreates the context-pressure problem `innovation.md` identified. Only gaps are injected.
