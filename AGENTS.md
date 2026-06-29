# AGENTS.md

## Project Identity

This repository is NormProof.

NormProof is a Norm Engineering Runtime. It turns domain work norms into executable, verifiable, auditable, and evolvable runtime constraints for agent work.

The current detachable completion-proof harness is the first working proof kernel inside that runtime. It does not perform the host task. It evaluates whether a host completion claim is proven by explicit evidence. It remains host-neutral and evidence-owned.

The central principle is simple:

Host claimed complete is not the same as proven complete.

NormProof must turn completion into a proof-backed verdict.

## Operating Mindset

Use the available code navigation, planning, review, and verification tools before making changes.

Prefer symbol-level inspection over broad edits.

Prefer small coherent changes over wide rewrites.

Prefer explicit contracts over implicit behavior.

Prefer deterministic evidence over narrative claims.

## Source of Direction

AGENTS.md defines long-term project invariants.

GOAL.md defines the active milestone or task.

If GOAL.md conflicts with AGENTS.md, stop and report the conflict.

Do not silently reinterpret project boundaries to make a task easier.

## Evidence Authority

Evidence authority levels are:

- A0: deterministic local, tool, runtime, filesystem, verifier, or schema evidence
- A1: original task, manifest, or trusted run configuration evidence
- A2: explicit human approval, policy override, or governance decision
- A3: model analysis, summaries, explanations, or repair suggestions
- A4: host final answer, host self-claim, or completion narrative

A3 and A4 may explain or summarize.

A3 and A4 must not replace A0 or A1 when a blocking obligation requires deterministic or task-source evidence.

A final answer can be evidence that the host answered. It is not proof that the task is complete.

## Architectural Ownership

Keep layer ownership clear.

src/contracts owns shared data contracts and boundary validators.

src/core owns proof state, evidence binding, verdict derivation, proof gaps, ledgers, and host-agnostic logic.

src/adapters owns filesystem access, process execution, run directory layout, host-specific normalization, and evidence readers.

src/engine owns compiled obligation evaluation and norm profile execution.

src/manifest owns task manifest and profile loading.

src/policy owns enforcement and repair policy decisions.

src/utils owns narrow reusable helpers with no product semantics.

norm-packs owns domain-specific obligation declarations and required evidence declarations.

test owns executable contracts and regression protection.

A layer may depend inward on contracts and shared utilities. Core must not depend on adapters.

## Frozen RunInputs Contract

RunInputs is a frozen core boundary.

It may contain only:

- runId
- taskText
- taskAllowsMutation
- evidences

Do not attach full evidence text to RunInputs.

Do not attach adapter-local state to RunInputs.

Do not attach manifest text, metadata text, report text, command output, final answer text, or verifier output text to RunInputs.

New domains must use evidence pointers, norm packs, closure rules, and verifier logic. They must not add fields to RunInputs.

## Evidence Pointer Rules

The evidence map is the normal evidence input surface.

Evidence pointers describe lightweight state:

- id
- path
- present
- byteSize
- contentLoaded
- hash when available
- modifiedTime when available
- error when applicable

Evidence pointers must not carry raw evidence content.

Evidence ids should be stable, normalized, and meaningful.

If an evidence map key and pointer id disagree, treat it as a contract concern, not a convenience.

## Lazy Content Rules

Content is transient.

Load evidence content only when a specific closure rule or verifier needs text inspection.

Content loading must be explicit, scoped, asynchronous, and error-preserving.

If content is missing, unreadable, denied, oversized, invalid, or stale, preserve that cause and surface it as a proof gap when relevant.

Do not turn a failed content read into an empty string that hides the reason.

## Registry Rules

The evidence registry records pointer metadata.

It must not become a parser.

It must not become a verifier.

It must not become a hidden catalog of domain evidence keys.

Missing placeholders should come from compiled obligations or explicit caller options.

Legacy fallback must be explicit at the call site.

## Norm Pack Rules

Norm packs declare obligations, applicability, severity, and required evidence.

Norm packs should not perform filesystem reads or command execution.

Domain meaning belongs in norm packs, closure rules, and verifiers, not in generic core state.

Adding or changing an obligation requires tests for satisfied, missing, and failed or unsafe cases when applicable.

## Adapter Rules

Adapters own messy external state.

Adapters may scan directories, read files, run commands, normalize host output, and build evidence pointers.

Adapters must not decide terminal truth.

Adapters must not redefine proof semantics owned by core, engine, policy, or norm packs.

Filesystem-backed readers must enforce containment before reading.

Path escape must be treated as unreadable or denied evidence, not as a recoverable convenience.

## Verdict, Ledger, Report, and Trace

verdict.json is the machine verdict.

ledger.json is the proof accounting artifact.

report.md is a human projection of the verdict and ledger.

run-trace.jsonl is bounded machine diagnostics.

Do not make report.md or trace output the source of truth.

Trace output must never contain raw evidence content, host final answers, command output, report bodies, secrets, tokens, or large arbitrary strings.

Trace fields should stay small, structured, and safe.

## Legacy Compatibility

Legacy code exists for compatibility.

Do not add new product semantics to legacy modules.

New semantics should enter through contracts, norm packs, compiled obligations, closure rules, verifiers, policies, or adapters.

Compatibility must not weaken proof requirements.

Earlier supported behavior should remain protected by tests unless an explicit contract change replaces it.

## Testing Requirements

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

If a required command fails, do not claim completion.

Every proof behavior needs tests for success and proof failure.

Every boundary rule needs a negative test.

Do not delete or weaken regression tests to make new behavior pass.

Do not weaken obligations to force a proven verdict.

## Documentation Discipline

When changing public behavior, update the relevant docs.

When changing architecture boundaries, update AGENTS.md, README.md, and tests as needed.

Docs must describe the current contract, not an aspirational design.

Avoid writing version-specific task instructions into AGENTS.md.

## File and Content Discipline

Keep names clear and local to this project.

Do not add unrelated product names, unrelated repository names, or external project assumptions.

Do not introduce secrets, credentials, tokens, private paths, or local machine details.

Avoid generated noise unless it is required by tests or artifact contracts.

## Change Discipline

Make the smallest change that preserves the architecture.

Do not introduce hidden global state.

Do not add network services, databases, UI frameworks, background daemons, or agent runtimes unless the project contract explicitly grows to include them.

Do not convert NormProof into the host agent.

NormProof judges completion. It does not become the worker that performs the task.

## Completion Response

At the end of a task, report:

Status: Done, Partial, or Blocked

Modified files:
- concise list

Commands run:
- command and result

Implemented:
- concise summary

Compatibility:
- preserved behavior and changed contracts

Remaining risks:
- known gaps or follow-up risks

Do not say Done unless required checks passed.
