Project Milestone: v0.21.2 - Sidecar Versioning and Artifact Cost Hygiene

1. Purpose

v0.21.2 must fix the remaining public contract hygiene issues from v0.21.1.

This is a narrow hardening milestone.

Do not add new product scope.

Do not add a new domain.

Do not build an agent loop.

Do not change proof semantics.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- sidecar contract versioning is explicit and consistent with the current output shape
- context-bundle.json remains a stable sidecar artifact
- old v0.19 sidecar behavior is either clearly supported through compatibility handling or clearly rejected through version validation
- sidecar output validation checks contract version and artifact path shape consistently
- context bundle artifact byte size is tracked in telemetry or a clearly named sidecar artifact cost field
- benchmark records context bundle artifact byte cost without changing verdict metrics
- README documents current sidecar contract version and compatibility behavior
- tests prove context-bundle.json does not affect verdict or proof closure
- tests prove invalid or stale sidecar contract versions are handled deterministically
- tests prove artifact cost telemetry names match their actual meaning
- all existing v0.19, v0.20, v0.21, and v0.21.1 behavior remains compatible unless explicitly version-gated
- all required checks pass

3. Sidecar Contract Versioning

Resolve the mismatch between sidecar contract version and output shape.

The current sidecar output includes context-bundle.json.

The contract version must make this explicit.

Choose one strict strategy:

- bump sidecar contract version to v0.21.2 and update tests and docs
- or keep v0.19 only as a legacy input/output contract and add a separate current contract version field

Do not leave the current shape pretending to be the old contract.

Do not silently accept unknown contract versions.

Do not silently accept missing context-bundle.json in the current contract shape.

4. Compatibility Rules

Make compatibility behavior deterministic.

Tests must prove:

- current contract output requires context-bundle.json
- stale contract output without context-bundle.json is rejected or handled only through explicit legacy validation
- unknown contract version is rejected
- hostNeutral remains true
- piShadowInternalsRequired remains false
- rawEvidenceContentRequired remains false

Do not weaken host-neutral sidecar behavior.

5. Artifact Cost Hygiene

Track context bundle artifact byte cost clearly.

Do not overload existing fields.

Use clear naming.

At minimum record:

- context bundle artifact bytes
- report artifact bytes
- ledger artifact bytes
- declared evidence content bytes
- evidence pointer metadata bytes

If this is added to context cost telemetry, update validators and tests.

If this is added as a sidecar artifact cost summary, keep it deterministic and metadata-only.

Do not read raw evidence content for cost calculation.

Do not let artifact cost change verdict.

6. Context Bundle Artifact Rules

context-bundle.json must remain:

- generated after proof artifacts
- validated before write or immediately after build
- not evidence
- not proof source
- not input to truth kernel
- not input to verdict derivation

Add tests if any of these are not already locked.

7. Strict Validation

Keep strict validation from v0.21.1.

Do not weaken:

- unknown field rejection
- raw content carrier rejection
- compact text sanitizer
- blocking-only default
- full-cards mode
- host claim acceptedAsProof false

Add regression tests for any touched validator.

8. Benchmark Updates

Update benchmark summary and report only as needed for artifact cost hygiene and contract versioning.

Benchmark must still include:

- six software cases
- proven count
- not_proven count
- failed count
- false complete caught count
- missing proof surfaced count
- failed verification surfaced count
- full-cards bundle bytes
- blocking-only bundle bytes
- terminal blocking gap count
- diagnostic gap count

Do not change expected verdicts just to make metrics prettier.

9. Scope Limits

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

10. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

11. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.21.2 sidecar versioning and artifact cost hygiene.
