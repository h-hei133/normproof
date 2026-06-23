Project Milestone: v0.21.1 - Context Bundle Artifact and Contract Hardening

1. Purpose

v0.21.1 must make the context bundle a stable, safe, compact sidecar artifact.

This is a hardening milestone.

Do not add a new domain.

Do not build an agent loop.

Do not change proof semantics.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- context-bundle.json is generated as a sidecar artifact
- context-bundle.json is exposed through stable sidecar artifact paths or a versioned extension field
- context-bundle.json validates through the public context bundle contract
- context-bundle.json is not used as proof source
- terminal verdict does not depend on context-bundle.json
- sidecar output validation rejects malformed ledger, enforcement, and open obligation summary shapes
- context bundle validation rejects unknown fields
- context bundle validation rejects raw content carrier fields
- context bundle text fields are sanitized and length capped
- context bundle supports blocking-only and full-cards modes
- default external action bundle mode is blocking-only
- benchmark records both full-cards and blocking-only bundle byte statistics
- existing v0.19, v0.20, and v0.21 tests still pass
- all required checks pass

3. Context Bundle Artifact

Add context-bundle.json as a generated artifact.

It must contain the validated context bundle output.

It must be written after sidecar proof artifacts are available.

It must not change verdict, ledger, enforcement, or open obligation summary.

It must not be accepted as evidence.

It must not be read by truth kernel logic.

4. Sidecar Contract Hardening

Harden sidecar output validation.

Reject malformed:

- ledger
- enforcement
- open obligation summary
- validation metadata
- artifact paths
- host claim

Reuse existing artifact validators where possible.

Do not duplicate proof logic.

Add negative tests proving invalid sidecar output is rejected.

5. Context Bundle Strict Validation

Make context bundle validation strict.

Reject unknown fields at:

- top level
- obligation cards
- proof gap cards
- evidence cards
- next action request
- omitted context notes
- telemetry summary

Reject these raw content carrier fields anywhere in context bundle input or output validation:

- content
- text
- output
- command
- finalAnswer
- raw
- body
- value

Do not weaken existing valid bundle behavior.

6. Compact Text Safety

Create or reuse a compact text sanitizer for context bundle strings.

Apply it to:

- task summary
- obligation reason
- proof gap next evidence text
- evidence error
- evidence summary
- next action message
- omitted context reason

Rules:

- remove newlines
- collapse repeated whitespace
- cap length deterministically
- never include raw command output
- never include raw final answer body
- never include raw diff
- never include raw verification output

Add tests for long strings, newlines, command text, final answer body, diff text, and verification output.

7. Bundle Modes

Support two context bundle modes:

- blocking-only
- full-cards

blocking-only must include:

- terminal verdict
- terminal blocking gaps
- open and failed blocking obligation cards
- evidence cards related to terminal blocking gaps
- next action request
- omitted context notes
- cost telemetry summary

full-cards keeps existing full card behavior.

Default external action bundle mode must be blocking-only.

Benchmark may record both modes.

8. Benchmark Updates

Update benchmark summary and report.

Track at least:

- full-cards bundle bytes
- blocking-only bundle bytes
- full-cards omitted bytes
- blocking-only omitted bytes
- terminal blocking gap count
- diagnostic gap count

Existing benchmark expectations must remain valid.

9. Tests Required

Add or update tests proving:

- context-bundle.json is written
- context-bundle.json validates
- context-bundle.json does not affect verdict
- malformed sidecar output fails validation
- unknown context bundle fields fail validation
- raw content carrier fields fail validation
- compact text sanitizer caps and cleans strings
- blocking-only mode omits diagnostic-only cards
- proven verdict with diagnostic gaps requests no blocking repair
- host claim alone remains not proof
- benchmark records both bundle modes
- existing sidecar and benchmark tests still pass

10. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build an agent loop.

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
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

12. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.21.1 context bundle hardening.
