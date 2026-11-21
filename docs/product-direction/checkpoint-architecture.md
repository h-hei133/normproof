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

## The contract

Coding agent CLIs expose hook events that run external programs at defined points in the session. The
relevant property is that some of them **can block**.

The important finding is that this is **not a per-vendor surface**. The hook wire format has become a
de facto cross-vendor standard, so NormProof builds against the contract rather than against a host.

Codex implements the same wire format as Claude Code, deliberately. Its
`stop.command.output.schema.json` documents the `reason` field as:

> "Claude requires `reason` when `decision` is `block`; we enforce that semantic rule during output
> parsing rather than in the JSON schema."

Codex also ships an external-agent-migration module whose tests assert that migrated hook
configurations parse as supported.

### The shared subset — the only thing the gate may depend on

Verified present with identical field names in both Codex and Claude Code:

| Event | Fires | Capability | Wire |
| --- | --- | --- | --- |
| `PreToolUse` | before a tool call executes | **deny** | `hookSpecificOutput.permissionDecision` of `allow`/`deny`/`ask`, plus `permissionDecisionReason`; argument rewrite via `updatedInput`; context via `additionalContext` |
| `PostToolUse` | after a tool call | **feedback** | `decision: "block"` + `reason`; `hookSpecificOutput.additionalContext` |
| `Stop` | agent finishes responding | **block completion** | `decision: "block"` + `reason` |
| `SubagentStop` | subagent finishes | **block completion** | same |
| `UserPromptSubmit` | before prompt processing | context | `additionalContext` |
| `SessionStart` | session begins or resumes | context | `additionalContext` |

Two properties matter more than the rest:

- **Silence is not approval.** Returning success with no decision falls through to the host's normal
  approval flow rather than granting. The surface is fail-closed-compatible, which `AGENTS.md`
  requires.
- **Blocking carries a reason back into the model's loop.** `permissionDecisionReason` and `Stop`'s
  `reason` are structured feedback, not bare refusal. That is what makes a gate a repair loop rather
  than a wall.

`additionalContext` is the budget for injecting a gap list rather than a norm library.

### Portability rules

Derived from measured differences, not anticipated ones:

1. **Deny with `permissionDecision: "deny"`, never with `continue: false`.** Codex explicitly rejects
   `continue: false` on `PreToolUse`, emitting `PreToolUse hook returned unsupported continue:false`.
   The `permissionDecision` path is identical on both hosts.
2. **Never depend on a host-only event.** `PostToolBatch` and `TaskCompleted` exist on Claude Code and
   not on Codex. They may serve as enhancements, never as a foundation.
3. **Dispatch on declared capability, never on brand.** A host adapter declares which capabilities it
   provides and the gate selects behavior from that declaration. No code may branch on an agent
   command name or product name.

Rule 3 is what makes additional hosts cheap, and it is not new to this repository — the archived
transport plan already required behavior to depend on declared capabilities rather than on an agent
command name or brand. That principle survives the change of surface.

## Host capability model

A host adapter is thin and declares four things:

| Declaration | Example |
| --- | --- |
| Event availability | which of the shared subset exist |
| Decision capability per event | `deny`, `block`, `context`, `observe` |
| Configuration location | `config.toml` layer stack, `.claude/settings.json` |
| Payload field mapping | where `tool_name`, `tool_input`, and `cwd` live |

Everything else — evidence collection, judgement, gap projection, repair instruction — is
host-independent and lives behind the judge. **An adapter that starts making decisions has drifted;
the decision belongs in the judgement path.**

### First host: Codex

Codex is the first supported host. Not because it is more capable — on event count it is not — but
because it is the host in daily use here, and because its event set is the **narrower** of the two.
Building against the narrower host first makes the design portable upward by construction; the
reverse does not hold.

Codex event set: `session_start`, `user_prompt_submit`, `pre_tool_use`, `post_tool_use`,
`permission_request`, `pre_compact`, `post_compact`, `stop`, `subagent_start`, `subagent_stop`,
`session_end`. Hooks are declared through the `config.toml` layer stack; `requirements.toml` supports
`allow_managed_hooks_only` for administrator control, and plugin manifests may carry hook files
inline or by path.

Additional hosts are added by writing a capability declaration, not by modifying the gate.

## The design

```
                          norm pack (declarative)
                                   |
                                   v
   agent tool call  ──►  [ PreToolUse gate ]  ──►  allow / deny + reason
                                   |
   tool call done   ──►  [ checkpoint judge ] ──►  gap list → additionalContext
                                   |
   agent says done  ──►  [ Stop gate ]        ──►  block + unmet obligations
                                   |
                          CI re-judges independently
```

Three checkpoint classes, in increasing cost and decreasing frequency. All three sit on the shared
subset, so all three work on Codex and on Claude Code without branching.

### Fast gate — `PreToolUse`

> **Update (2026-11-21):** The fast gate has expanded to `0.2.0` cross-file rules (`noNewCycle`, `noReachableDependency`, `moduleFunctionBaseline`, `breakingExportImpact` via `allow_with_advisory`, `counterpartAdvisory`, and `apply_patch` `prepared_writes` batches with `package.json` overlay) backed by a disposable `.normproof/cache/` module index and optional host-managed `--stdio` worker. The notes below record the original `0.1.0` single-file design.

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

**Built, and measured at 39–50 ms per invocation** across the deny path, the allow path, the path
that lists a directory, and a 16 KB write. Node's process start is ~30 ms of that, so the gate's own
work is a few milliseconds.

Two things the implementation settled that this design left open:

- **"Cheap workspace facts" turned out to mean almost none.** The gate judges the proposed write's
  path and declared imports. Only the ceiling rule reads the workspace, and it reads exactly one
  directory listing — the write's own parent — so cost is independent of repository size. Collecting
  evidence the way the completion gate does measured ~375 ms and would have made this tier
  impossible.
- **The layering rule here is per-edge, not transitive.** A write declares its imports and the layer
  of each end is a function of its path, which is decidable without the graph. Transitive
  reachability is not, and this tier does not attempt it — it stays with the completion gate and CI,
  which judge a workspace that already exists. A gate that silently answered a weaker question than
  the obligation it shares an identity with would be worse than no gate on that class.

### Checkpoint judge — `PostToolUse`

Runs after a write settles. Budget: a few hundred milliseconds.

Obligations requiring the changed set rather than a single call — scattered functionality, unstable
dependency direction, duplication of an existing helper, cohesion of a newly split module. These are
the **modular mirage** detectors: files split without semantic cohesion following.

Output is a gap list injected as `additionalContext`, with `decision: "block"` plus `reason` when the
finding must interrupt rather than inform.

`PostToolUse` fires per call rather than per batch, so this tier carries the tightest cost pressure
of the three. Two consequences: the judge must be incremental rather than whole-workspace, and it
must be cheap enough that firing on every write is acceptable. Where a host offers a batch-level
event — Claude Code's `PostToolBatch` — the adapter may coalesce onto it as an enhancement. The tier
must remain correct without that coalescing.

### Completion gate — `Stop` / `SubagentStop`

Runs when the agent claims done. Full judge pass.

This is where `problem.md`'s question is answered — *did the agent actually complete what was asked?*
Requirements stated in the task, or in an upstream `spec.md`, become obligations; unmet ones block
completion via `decision: "block"` and return as `reason`.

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
| **Gate** | `PreToolUse` with `deny` | prevention at the moment of the write |
| **Checkpoint** | `PostToolUse` or `Stop` with `block` | in-session feedback and completion gating |
| **Judge** | nothing but a workspace | a plain command; continuous-integration enforcement |

Both currently supported hosts reach the gate tier, so degradation is not hypothetical
future-proofing — it is what keeps a host that drops or renames an event from taking the product with
it. A host adapter declares the tier it can reach; the gate never assumes one.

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
