# AGENTS.md

## Project Identity

This repository is NormProof.

NormProof is a Norm Engineering Runtime with three durable boundaries:

- the Host Adapter Surface connects external execution environments;
- the Norm Engineering Runtime coordinates norms, tasks, process records, and controlled operations;
- the Proof Kernel alone owns obligation closure, verdicts, ledgers, and final proof truth.

The central principle is:

Host claimed complete is not the same as proven complete.

NormProof must remain host-neutral, evidence-owned, deterministic, replayable, attributable, and fail-closed.

## Authority Model

The Agent executes work but cannot prove completion.

The Supervisor may observe, record, coordinate, and request operations, but it cannot decide proof truth.

Only the Proof Kernel may determine whether completion is proven.

A successful process, command, delivery, confirmation, publication request, or final answer is not proof by itself.

Human or operator confirmation records only the stated human action. It does not establish Agent receipt, acceptance, execution, repair success, completion, or proof truth.

No adapter, transport, workflow record, model narrative, or compatibility layer may gain proof authority indirectly.

## Criticality Tiers

Not every surface earns the same rigor. Applying proof-grade discipline uniformly consumes the
engineering budget on surfaces that do not carry proof authority.

Proof-critical surfaces are proof input, obligation closure, verdict and ledger derivation, evidence
admission, and publication authority. These are fail-closed without exception. Every durable
mutation requires replay, conflict, and uncertainty coverage. Uncertainty retains ownership.

Operational surfaces are transport, process and session handling, sockets, terminals, filesystem
mechanics, cleanup, and packaging. These require correct, bounded, and diagnosable behavior. They do
not require exhaustive uncertainty enumeration, and an operational failure must never be able to
manufacture proof authority.

Classify a surface before deciding how much rigor it needs. When a surface is genuinely ambiguous,
treat it as proof-critical and record why.

## Source of Direction

AGENTS.md defines long-term repository-wide invariants and agent conduct.

GOAL.md defines the active operator task. When present, it is immutable operator input: do not edit, regenerate, normalize, shorten, or reinterpret it. The final task commit must include its exact bytes when the task requires a commit.

STRUCTURE.md defines current directory ownership, dependency direction, and stable structure rules.

The current implementation system map describes implemented behavior and boundaries; it is not a roadmap.

Contracts, code, and tests define executable truth. README files and runbooks describe user and operator behavior.

Historical and research documents provide context only unless an active requirement explicitly promotes them.

If GOAL.md conflicts with AGENTS.md, stop and report the conflict. Do not silently weaken either document.

## Operating Discipline and Tools

Inspect definitions, callers, ownership, tests, and durable contracts before editing.

Prefer symbol-aware navigation, narrow coherent changes, explicit contracts, and deterministic evidence over broad rewrites or narrative assumptions.

Use available planning, debugging, review, and verification tools. When Serena MCP or the Superpowers Plugin is available, use it for repository navigation, investigation, implementation, testing, and review.

Tool output supports engineering work but is not proof truth.

Do not rebuild an existing parser, executor, queue, lease, store, lifecycle, or proof path when the established owner can be extended safely.

Before accepting a diagnosis, check its altitude. A finding that a module is too large, too coupled,
or too repetitive is actionable only once the owning capability is known to still serve a current
product line. Analysis at the wrong altitude produces unbounded, locally-correct work that never
terminates.

## Layer Ownership

Keep dependency and authority boundaries clear.

- src/contracts owns shared contracts, validators, parsers, and stable boundary shapes.
- src/core owns host-agnostic proof state, evidence binding, proof gaps, verdict derivation, and ledgers.
- src/engine owns obligation evaluation, norm execution, gates, and proof-related compilation.
- src/runtime owns validated orchestration, durable process-record semantics, and proof-owned runtime operations.
- src/adapters owns filesystem, process, terminal, CLI, workspace, and external-system boundaries.
- src/manifest owns task manifest and profile loading.
- src/policy owns enforcement and repair policy decisions.
- src/legacy owns compatibility only and must not receive new product semantics.
- src/utils owns narrow domain-neutral helpers.
- norm packs and norm sources own domain declarations and source material, not host execution.
- test owns executable contracts, regression protection, fixtures, guards, benchmarks, package acceptance, and installed workflow acceptance.

Core and engine must remain independent of adapters. Runtime must not absorb CLI or transport ownership. Adapters may collect and coordinate external facts but must not decide proof truth.

Use STRUCTURE.md for exact directory placement and file-count rules rather than duplicating them here.

## Evidence Authority and Proof Input

Evidence authority levels are:

- A0: deterministic local, tool, runtime, filesystem, verifier, or schema evidence;
- A1: original task, manifest, or trusted run configuration evidence;
- A2: explicit human approval, policy override, or governance decision;
- A3: model analysis, summaries, explanations, or repair suggestions;
- A4: host final answer, host self-claim, or completion narrative.

A3 and A4 may explain or summarize. They must not replace A0 or A1 for a blocking obligation.

RunInputs is a frozen Proof Kernel boundary containing only runId, taskText, taskAllowsMutation, and evidences.

Do not attach raw evidence, adapter state, manifests, reports, command output, final answers, or verifier output to RunInputs.

Proof input uses metadata-only evidence pointers. Load raw content only through an explicit, bounded, contained reader for a specific closure rule or verifier.

Missing, unreadable, denied, oversized, invalid, or stale content must remain attributable and become a proof gap when relevant. Never hide a failed read as empty content.

Norm packs declare obligations and required evidence. They must not perform filesystem access or command execution.

A norm pack is declarative and total. It states what must hold; it never fetches, executes, or
decides how evidence is obtained. All reading stays in the engine, through bounded, contained,
authority-preserving readers. Evaluation must terminate: no unbounded recursion and no general
loops.

An obligation declares the authority level it requires of the evidence it asserts over.

The A3/A4 restriction is narrower than it first appears, and stating it too broadly makes it false.
A3 and A4 must not *replace* A0 or A1 where a blocking obligation needs deterministic or
task-source proof. They may still be the correct required authority when the fact being asserted is
itself the claim: the only possible evidence that a host produced a final answer is that answer, so
`final_answer_exists` requires A4 and blocks legitimately. What it proves is that a host answered,
never that the work is done.

The rule that would be worth enforcing — separating "the claim artifact exists" from "the work the
claim describes is done" — is not expressible in the current obligation format, so it is not
enforced by the format. Do not approximate it with a blanket authority ban; that rejects correct
packs. Track it as a norm language requirement instead.

A read failure is a typed value carrying its distinguishable cause — missing, unreadable, denied,
oversized, invalid, or stale. An obligation may branch on that cause. Failed evidence requires
stronger substitute evidence, never weaker.

Norm pack validation is strict and closed. Unknown fields are rejected and rules are never
constructed dynamically. The same pack over the same evidence yields the same verdict, byte for
byte.

Evidence adapters, which turn raw evidence into structured facts, are engine-owned code and grow
with evidence formats. Obligations are norm-pack-owned declarations and grow with domains. Keep
that boundary: a rule that requires new engine code is a signal the declaration language is missing
an expression, not a reason to compile the rule into the engine.

Authority is a property of where evidence came from, so the collector that produced a fact is what
establishes it. An obligation may require an authority level; it may never assert its own evidence
into a higher one. Where a collected fact does not yet carry its authority, that is a gap to close
in the collector, not a reason to infer authority from an evidence identifier.

## Record and Artifact Authority

verdict.json is the machine verdict and ledger.json is the proof accounting artifact.

Human reports, traces, context bundles, reviews, proposals, task packets, checkpoints, verification records, gates, repair records, delivery records, claims, admissions, session state, control state, and operator records are process, audit, advisory, or projection state unless a Proof Kernel contract explicitly promotes evidence.

Non-proof records may coordinate work and preserve provenance. They must not close obligations, authorize proof, or become proof truth by being durable, current, confirmed, or successfully delivered.

Trace and diagnostic output must remain bounded, structured, and safe. Do not include raw evidence bodies, command output, report bodies, final answers, credentials, tokens, secrets, or large arbitrary strings.

## Determinism, Provenance, and Replay

Durable identities must derive from stable canonical facts rather than timestamps, rendered messages, UI text, or process-local randomness alone.

Use strict closed validation, bounded reads, canonical serialization, exact identity binding, contained paths, and deterministic ordering.

Durable state should be complete-before-visible and installed with no-replace semantics where competing writes matter.

Exact replay may reuse an existing canonical record. Conflicting replay must fail closed.

Missing, partial, stale, foreign, ambiguous, inconsistent, or unverifiable state must not be selected as current truth.

Immutable history should not be rewritten or deleted merely because it is no longer current.

Do not infer structured results by parsing human-rendered messages.

## Durability, Ownership, and Uncertainty

Ownership must remain attributable until operations, child processes, resources, and cleanup have settled sufficiently for the owning contract.

Cleanup uncertainty, unknown durable writes, uncertain process state, or unconfirmed settlement must retain ownership or otherwise fail closed.

Do not retry an uncertain mutation automatically. Do not treat a missing response, client disconnect, timeout, or delivery failure as rollback.

Connection-local delivery errors must not automatically become endpoint, process, or proof authority failures. Classify errors by the resource and lifecycle that own them.

Never remove or replace a resource whose identity changed during validation or cleanup.

## Operation and Mutation Semantics

Operation outcome and durable mutation outcome are separate facts.

A command may be blocked after a prior mutation, fail after a confirmed write, or complete without any durable mutation.

Read-only operations must never report durable mutation.

Unknown write settlement must remain uncertain or possibly occurred according to the owning operation facts.

Public results must preserve the known operation and the most precise supported outcome without exposing secrets or internal authority objects.

No projection layer may invent a more successful result than the semantic owner returned.

## Transport and External Claims

Transport is an operational boundary, not a proof boundary.

Input ownership must be explicit. Do not add hidden input injection, simulated operator action, or implicit delivery.

Do not infer canonical workflow state, Agent understanding, or completion from terminal screens, UI text, logs, or rendered output.

A completed byte write proves only the write fact defined by its contract. It does not prove receipt, understanding, execution, success, or completion.

Remote access, persistent databases, UI frameworks, or new Agent runtimes require an explicit project-level architecture change. Host-managed short-lived operational protocol workers (`stdio-server`, `gate write --stdio`) and disposable workspace caches under `.normproof/cache/` are permitted on the Operational surface only; they never carry proof authority.

## Compatibility and Change Discipline

Preserve supported behavior with tests unless an explicit contract change replaces it.

Compatibility must not weaken proof, containment, durability, ownership, or validation requirements.

Keep changes focused on stable ownership. Avoid hidden global state, duplicate semantic owners, generic frameworks without a real cross-cutting need, unrelated refactoring, and temporary scaffolding.

Preservation has a counterpart. When a semantic owner no longer serves any current product line, it
is retired rather than maintained, refactored, or split into smaller files. Git history is its
archive. Preserving a capability and retiring a capability are both ordinary work; only one of them
was previously written down, and that asymmetry accretes surface by construction.

Retirement removes the owner, its tests, its documentation locks, and its barrel exports together.
A retirement that leaves a documentation lock or an export pointing at a removed module is
incomplete.

NormProof coordinates and judges proof through its defined boundaries. It must not become the host worker or secretly perform the Agent task.

Proof truth is invoked, not resident. A cold `normproof judge` verdict must always be reachable from a single stateless invocation over declared workspace evidence, with no session to attach to, no daemon to keep alive, and no operational cache trusted as proof truth. Delivery surfaces — command line, hook, continuous integration step, or host-managed stdio protocol worker — are thin operational adapters over that judgement and rule contract: they may keep disposable caches or bounded session receipts under `.normproof/cache/` to meet interactive latency and repair-loop budgets, provided they hold no proof authority and degrade safely to cold evaluation.

No adapter may hold proof authority, and no adapter may become the place where norm semantics live.
When a delivery surface starts accumulating decisions, the decision belongs in the judgement path
and the surface has drifted.

## Testing and Validation

Before claiming completion, run all checks relevant to the changed surfaces (plus any checks declared by an active root `GOAL.md`, when present).

The normal source-change baseline is:

- npm run typecheck;
- npm test;
- git diff --check.

Also run focused tests during implementation. Run build, package, installed workflow, terminal, benchmark, structure, documentation, and naming checks whenever those surfaces are affected.

Every proof behavior requires positive and negative coverage. Every trust boundary requires a failure case. Every durable mutation requires replay, conflict, and uncertainty coverage where applicable. Criticality tiers decide what applicable means: proof-critical mutations require all three without exception, operational mutations require the coverage their own failure modes justify.

Do not delete, skip, weaken, or silently retry tests to obtain a passing result. Do not weaken obligations to force a proven verdict.

Investigate transient failures and report the original failure together with subsequent evidence. Remote CI is separate from local validation unless explicitly required.

## Documentation Ownership

Update documentation that owns the changed contract:

- AGENTS.md only for long-term repository-wide invariants;
- STRUCTURE.md for current ownership and dependency placement;
- the implementation system map for current implemented boundaries;
- README files and runbooks for public and operator behavior;
- GOAL.md only through operator input, never Agent editing;
- historical documents only when preserving or correcting historical context.

Docs must describe implemented behavior or clearly marked direction. Do not turn a current task, temporary design, file location, timeout, command list, or product version into a global invariant.

## File, Naming, and Security Discipline

Keep names stable, responsibility-based, and local to NormProof.

Except in this requirement statement, unchanged historical or compatibility material, and explicit host-contract fixtures, newly created or substantially rewritten filenames and public symbols must not contain temporary version numbers (`-v2`, `-v3`), `mvp`, or temporary phase, stage, milestone, and iteration labels, and must not embed unrelated repository names.

Do not place planning versions in implementation filenames, directories, symbols, tests, diagnostics, durable records, or public output.

Do not introduce unrelated product assumptions, secrets, credentials, tokens, private paths, local machine details, generated residue, or unbounded arbitrary content.

## Commit and Completion Reporting

Commit only when the active requirements allow it and the required validation has passed.

When GOAL.md governs the task, verify that its working-tree, staged, and committed bytes match and that it is included in the final task commit.

The completion report must state:

- Done, Partial, or Blocked;
- the actual commit identifier when committed;
- modified areas and implemented behavior;
- validation commands and results;
- compatibility and authority boundaries preserved;
- transient failures and their investigation;
- push and remote CI status separately;
- remaining concrete risks or limitations.

Do not claim Done when required work or checks are incomplete.

<!-- normproof:begin -->
Follow these workspace rules:
Completion
- Graph source_module_graph: src/**/*.ts.
- Count distinct named functions, methods, accessors and function-valued variables in src/**/*.ts.
- [blocking] Long-lived agent invariants are declared.
- [blocking] Directory ownership and dependency direction are declared.
- [advisory] Product direction is declared and discoverable.
- [blocking] Runtime layer sources are inventoried.
- [blocking] Adapter layer sources are inventoried.
- [blocking] Architecture guard tests are present.
- [blocking] The count of runtime_adapter_references must equal 0.
- [blocking] The count of core_filesystem_references must equal 0.
- [blocking] All of the following must hold:
  - Every file in engine_closures must match the pattern 'src/engine/proof/closures/*.ts'.
  - No file in engine_closures may match the pattern '**/*-v2*' ignoring case.
  - No file in engine_closures may match the pattern '**/*-v3*' ignoring case.
  - No file in engine_closures may match the pattern '**/*-phase*' ignoring case.
  - No file in engine_closures may match the pattern '**/*-mvp*' ignoring case.
  - No file in engine_closures may match the pattern '**/*-temp*' ignoring case.
- [blocking] All of the following must hold:
  - Evidence 'agent_invariants' must be present without a read error.
  - The authority level of agent_invariants must not exceed A1.
- [blocking] Forbid direct and transitive value and type-only dependencies from src/runtime/** to src/adapters/**.
- [blocking] Forbid direct and transitive value and type-only dependencies from src/core/** to src/runtime/**.
- [blocking] Forbid direct and transitive value and type-only dependencies from src/engine/** to src/runtime/**.
- [blocking] Forbid direct value and type-only dependencies from src/contracts/** to src/runtime/**.
- [blocking] Forbid direct value and type-only dependencies from src/policy/** to src/adapters/**.
- [advisory] No dependency cycles in the runtime value graph. Type-only edges are excluded from cycle checks.
- [blocking] Every module import resolves within the declared source graph.
- [advisory] Each group in source_module_functions may contain at most 20 members. The set must be non-empty.
Proposed writes
- Resolve dependencies in graph source_module_graph.
- Forbid new direct or transitive dependencies from src/runtime/** to src/adapters/**, including type-only.
- Forbid new direct or transitive dependencies from src/core/** to src/runtime/**, including type-only.
- Forbid new direct or transitive dependencies from src/engine/** to src/runtime/**, including type-only.
- Prevent direct declared imports from src/contracts/** to src/runtime/**, including type-only imports.
- Prevent direct declared imports from src/policy/** to src/adapters/**, including type-only imports.
- Do not add cycle-forming value edges in src/**/*.ts. Only all-value paths count.
- New or edited modules in src/**/*.ts may declare at most 20 distinct function-like names.
- New filenames in src/engine/proof/closures/*.ts must omit case-insensitive substrings: -v2, -v3, -mvp, -temp, -phase.
<!-- normproof:end -->
