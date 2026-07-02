# v0.40 Goal: Task Workspace and Context Selection v0

Purpose:

Add Task Workspace and Context Selection v0.
This version makes workspace boundaries, available artifacts, and selected compact context explicit and testable.
It must not change proof truth.

Core rule:

Context selection is projection metadata only.
It may decide what compact cards are useful for a host or reviewer, but it must not become proof evidence, close obligations, or change terminal verdicts.

Do not change:

- RunInputs
- sidecar input shape
- sidecar result shape
- public artifact paths
- verdict semantics
- ledger semantics
- proof gap semantics
- closure rule semantics
- evidence registry semantics
- evidence binding semantics
- norm pack obligation semantics
- Norm Pack Registry semantics
- Norm Pack Selection semantics
- Gate Run Record semantics
- Task Intermediate Representation semantics
- Artifact Requirement Compiler semantics
- Gate Engine semantics
- context bundle proof behavior
- NormReviewResult proof behavior
- Trace Store proof behavior
- Audit Replay behavior
- Benchmark Metrics behavior
- Feedback-to-Norm Proposal behavior
- benchmark verdict totals
- generated artifact meaning

1. Add Task Workspace contract.

Required:

- add a compact Task Workspace contract and validator
- contract must include contract name, version, workspace id, root policy, allowed path prefixes, denied path prefixes, artifact index, and compact metadata
- artifact index entries must include artifact id, kind, relative path, required flag, present flag, status, and compact reason
- statuses must be explicit
- artifact kinds must be explicit
- validation must reject unknown fields
- validation must reject empty strings
- validation must reject duplicate artifact ids
- validation must reject absolute paths
- validation must reject parent-directory traversal
- validation must reject denied prefixes
- validation must reject raw evidence body, raw command output, raw report body, raw diff content, adapter internals, and large free text

2. Add Context Selection contract.

Required:

- add a compact Context Selection contract and validator
- contract must include contract name, version, selection id, workspace id, strategy id, budget, selected cards, omitted cards, and summary counts
- selected card entries must include card id, source artifact id, reason code, priority, estimated bytes, and compact title
- omitted card entries must include card id, source artifact id, reason code, estimated bytes, and compact title
- reason codes must be explicit
- priorities must be explicit
- summary counts must be derived from selected and omitted entries
- validation must reject unknown fields
- validation must reject empty strings
- validation must reject duplicate card ids
- validation must reject invalid reason codes
- validation must reject invalid priorities
- validation must reject summary count mismatch
- validation must reject raw content sentinel strings
- selection output must stay compact

3. Add deterministic context selector.

Required:

- build selector from existing compact artifacts and proof gap metadata
- prioritize terminal blocking proof gaps
- then prioritize requested repair evidence
- then prioritize failed or missing required artifacts
- then include compact gate diagnostics when available
- enforce deterministic ordering
- enforce budget using estimated bytes only
- omitted cards must preserve why they were omitted
- selector must not read raw evidence content
- selector must not read raw report body
- selector must not read raw command output
- selector must not import adapters, runtime, benchmark code, or proof internals incorrectly
- selector must not use wall clock fallback

4. Integrate as metadata only.

Required:

- attach Task Workspace and Context Selection metadata only where existing internal metadata already supports it
- if a new public artifact path would be required, do not add it in this version
- metadata must not appear in ledger evidenceRegistry
- metadata must not appear in ledger evidenceBindings
- metadata must not change verdict, proof gaps, closure results, gate results, or repair requests
- tests must prove removing or changing this metadata cannot turn not proven into proven

5. Tests.

Required:

- contract tests for valid Task Workspace
- negative Task Workspace tests for unknown fields, empty strings, duplicate artifact ids, absolute paths, parent traversal, denied prefixes, invalid status, invalid kind, and raw sentinel text
- contract tests for valid Context Selection
- negative Context Selection tests for unknown fields, empty strings, duplicate card ids, invalid reason code, invalid priority, count mismatch, and raw sentinel text
- selector tests for deterministic ordering, budget behavior, omitted cards, terminal blocking priority, repair evidence priority, and metadata-only behavior
- boundary tests proving contracts and selector do not import forbidden layers
- proof-boundary test proving workspace and context selection metadata cannot close a blocking obligation
- benchmark tests proving existing totals remain unchanged
- public-surface guard remains active

6. Keep benchmark behavior unchanged.

Required:

- software benchmark totals remain 2 proven, 3 not proven, 1 failed
- cross-domain benchmark totals remain 4 proven, 18 not proven, 1 failed
- selected norm pack ids remain unchanged for all cross-domain cases
- tracked benchmark outputs may change only for compact metadata generated by existing commands and explicitly tested
- generated artifact meaning must remain unchanged

7. Allowed changes.

Allowed:

- GOAL.md
- README.md only if current behavior needs a tiny metadata note
- STRUCTURE.md only if a new folder is added
- src/contracts/**
- src/engine/**
- src/runtime/** only for metadata plumbing that does not change public paths or verdicts
- test/**

Not allowed:

- product execution work
- model-based classification
- raw evidence reads for context selection
- raw report reads for context selection
- raw command output reads for context selection
- sidecar input or result shape changes
- public artifact rename
- benchmark total changes
- new dependency
- heavy custom tool
- database, daemon, UI, server, or network service work
- files or content containing user-specified reserved wording

8. Verification.

Run before completion:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

Then verify GitHub Actions and report exact run ids:

gh workflow run CI --ref main
gh run watch
gh run list --limit 5
gh run view

If any check fails, fix it and rerun the full local verification list.
Commit only after every item is complete and all checks pass.
Use a concise commit message for v0.40 task workspace and context selection.
