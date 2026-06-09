# AGENTS.md

## Project

This repository is NormProof.

NormProof is a detachable completion-proof harness for agentic development workflows. It does not execute user tasks itself. It evaluates whether a host agent's completion claim is supported by explicit evidence.

The long-term goal is to turn agent completion from a self-claim into a proof-backed verdict.

## Core principle

Host agents may claim completion, but NormProof must decide whether the claim is proven.

A blocking obligation must not be closed by the host final answer alone when deterministic, tool, or runtime evidence is required.

Evidence authority levels:

* A0: deterministic verifier output, such as git diff, test exit code, typecheck result, schema validation
* A1: authenticated host or tool result
* A2: human approval or explicit override
* A3: LLM analysis or explanation
* A4: host final answer or self-claim

A3 and A4 evidence may explain, summarize, or suggest repairs. They must not replace required A0 or A1 evidence.

## Current architecture

Keep these layers separate:

* src/core: host-agnostic proof logic, types, obligations, verdict generation
* src/adapters: host-specific collection and normalization logic
* src/adapters/pi-shadow: shadow-mode adapter for pi or pi-like host runs
* test: unit and e2e tests
* norm-packs: future location for configurable norm packs

Core code must not import pi internals.

Adapters may know about host file formats, run directories, CLI flags, and evidence paths. Adapters must not redefine proof semantics that belong in core.

## Current milestones

Existing behavior must remain compatible:

* v0.1: post-only completion proof
* v0.2: before and after git evidence proof
* v0.3: controlled mutation proof
* v0.4: repeatable shadow-run harness

Do not remove or weaken earlier behavior to make a later task pass.

## Development rules

Follow the current GOAL.md for the active task.

If GOAL.md conflicts with this AGENTS.md, stop and report the conflict instead of guessing.

Make the smallest coherent change that satisfies the goal.

Prefer explicit types and simple deterministic logic.

Do not introduce hidden magic, global state, network dependencies, databases, web servers, UI frameworks, or pi internal dependencies unless a future GOAL explicitly allows them.

Do not turn NormProof into a new agent runtime.

NormProof is a harness, not the host agent.

## Forbidden changes

Do not move NormProof into the pi repository.

Do not import pi internal modules.

Do not implement pi extension, advisory mode, or blocking mode unless the active GOAL explicitly asks for that version.

Do not implement norm-pack schema extraction unless the active GOAL explicitly asks for it.

Do not implement token router or context budget logic unless the active GOAL explicitly asks for it.

Do not delete regression tests for v0.1, v0.2, v0.3, or v0.4.

Do not weaken obligations to force a proven verdict.

Do not treat final answers as deterministic evidence.

Do not store secrets, API keys, auth tokens, or local credentials in the repository.

## Evidence and verdict rules

Every verdict should be explainable from evidence.

Every blocking obligation should include:

* id
* title
* status
* blocking flag
* evidence ids
* reason

When adding a new obligation, add tests for:

* satisfied path
* missing evidence path
* failed evidence path if applicable
* compatibility with previous modes if applicable

When adding a new evidence file, document:

* file path
* producer command
* authority level
* which obligations it can close

## CLI and file conventions

Prefer stable run directories with this shape:

* task.md
* run metadata file
* evidence directory
* verdict.json
* report.md

Machine-readable output should stay in JSON.

Human-readable output should stay in Markdown.

Do not make report.md the source of truth. verdict.json is the source of truth.

## Test requirements

Before claiming completion, run:

* npm run typecheck
* npm test
* git diff --check

If a command fails, do not claim completion. Report the failure and the most relevant output.

When possible, add or update tests before changing proof semantics.

For adapter changes, include e2e-style tests using temporary fixtures rather than depending on the real pi repository.

## Final response requirements

At the end of a task, respond with:

Status: Done, Partial, or Blocked

Modified files:

* list files

Commands run:

* command and result

Implemented:

* concise summary

Compatibility:

* mention whether v0.1, v0.2, v0.3, and v0.4 behavior is preserved

Remaining risks:

* list known risks or gaps

Next recommended GOAL:

* one short recommendation

Do not say Done unless required tests passed.

