Project Milestone: v0.21 - Context Bundle and Progressive Disclosure

1. Purpose

v0.21 must turn sidecar proof results into a compact action bundle for an external host or agent.

The goal is to reduce token cost while preserving proof quality.

Use the v0.19 sidecar contract and the v0.20 benchmark baseline.

Do not build a full agent loop.

Do not add new domains.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- context bundle contract exists
- context bundle output is generated from sidecar result artifacts
- context bundle is compact and metadata-only by default
- context bundle includes task summary, terminal verdict, open obligations, failed obligations, proof gaps, evidence cards, next action request, omitted context notes, and cost telemetry summary
- context bundle separates terminal blocking gaps from diagnostic gaps
- proven verdict with diagnostic gaps does not produce misleading repair action
- context bundle never includes raw evidence content
- context bundle never includes full ledger, full report, full trace, full diff, full verification output, or full norm profile
- context bundle uses evidence pointers, ids, authority, byte sizes, hashes, status, and short summaries only
- sidecar benchmark output includes context bundle statistics
- existing benchmark cases still pass
- all required checks pass

3. Context Bundle Contract

Create a public contract for context bundle output.

The contract must include:

- contract name and version
- run id
- task summary
- terminal verdict status
- norm profile id when available
- mode when available
- terminal blocking gap count
- diagnostic gap count
- open obligation cards
- failed obligation cards
- proof gap cards
- evidence cards
- next action request
- omitted context notes
- context cost telemetry summary
- source artifact paths

The contract must validate its own shape.

The contract must not depend on adapter internals.

4. Obligation and Gap Cards

Each obligation card must be compact.

Include only:

- obligation id
- status
- severity
- closure id when available
- required evidence ids or kinds
- short reason when available

Each proof gap card must include:

- obligation id when available
- kind
- severity class
- terminal blocking flag
- required evidence id or kind when available
- short next evidence text

Do not include raw evidence content.

5. Evidence Cards

Each evidence card must include only:

- evidence id
- path
- present flag
- declared content bytes
- pointer metadata bytes when available
- authority when available
- hash when available
- error when available
- closes or supports ids when known

Do not include raw file content.

Do not include command output.

Do not include final answer body.

6. Next Action Request

Generate one compact next action request.

Rules:

- if terminal verdict is proven and only diagnostic gaps remain, next action should say no blocking proof repair is required
- if terminal blocking gaps exist, next action must name the missing or failed evidence needed
- if verification failed, next action must ask for rerun or fix evidence, not accept host claim
- if proof is missing, next action must ask for specific evidence
- host final answer alone must never become proof

7. Progressive Disclosure Rules

The context bundle must omit large content by default.

Omit by default:

- full ledger
- full report
- full trace
- full diff
- full verification output
- full norm profile
- full host final answer

For every omitted content group, include a short omitted context note with a reason and source artifact path when known.

8. Benchmark Integration

Update the software benchmark so every case records context bundle statistics.

Track at least:

- context bundle bytes
- context bundle evidence card count
- context bundle open obligation card count
- context bundle proof gap card count
- terminal blocking gap count
- diagnostic gap count
- estimated bytes omitted versus full context

The benchmark summary JSON and Markdown report must include these fields.

9. Tests Required

Add or update tests proving:

- context bundle validates
- context bundle is generated for every benchmark case
- context bundle does not include raw evidence content
- context bundle does not include full ledger, report, trace, diff, verification output, or final answer body
- terminal blocking gaps and diagnostic gaps are separated
- proven verdict with diagnostic gaps does not request blocking repair
- host claim alone does not become proof in next action
- failed verification produces a verification-focused next action
- missing proof produces specific next evidence request
- benchmark summary and report include context bundle statistics
- existing sidecar and benchmark tests still pass

10. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build a full agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add files or content containing the user specified banned terms.

11. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check

All commands must pass.

If any command fails, the milestone is not complete.

12. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.21 context bundle and progressive disclosure.
