Project Milestone: v0.17.2 - Explicit Binding Hint Only and Authority Source Cleanup

1. Purpose

v0.17.1 removed command binding requiredAuthority hardcoding and removed prefix-based proof gap matching.

v0.17.2 is a mandatory tightening pass.

The goal is to remove the final soft inference left in evidence binding:

- failed proof gaps must bind to evidence only through explicit binding hints
- command binding actual authority must come from registry evidence, not from invented fallback values
- evidence binding must keep no unused imports or dead semantic hooks

This is not optional polish.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- failed obligations without explicit binding hints do not create evidence-level proof gap bindings
- proof gap binding uses only requiredEvidenceId or requiredEvidenceIds
- command binding requiredAuthority continues to come from the compiled obligation
- command binding actual authority comes only from a matching registry item or verification_runs registry item
- command binding does not invent A0 authority when no registry item supports it
- evidence binding has no unused TaskManifest import
- evidence binding has no unused path constraint import
- no terminal verdict semantics change
- all required checks pass

3. Explicit Binding Hint Only Rule

Evidence binding must not bind a compiled proof gap to evidence unless the proof gap declares one of these hints:

- requiredEvidenceId
- requiredEvidenceIds

If a failed obligation has a proof gap without either hint, evidence binding must not attach that proof gap to each required evidence item.

Allowed behavior:

- keep the obligation status as failed
- keep obligation-level proof gap in compiled obligations
- do not create evidence-level proof gap records for specific evidence ids without explicit hints

Forbidden behavior:

- treat missing hints as matching every required evidence item
- infer evidence ownership from proof gap kind
- infer evidence ownership from evidence id prefix
- infer evidence ownership from obligation id

4. Command Binding Actual Authority Rule

Command binding records must keep requiredAuthority from the compiled manifest verification obligation.

Command binding actual authority must come from evidence registry data.

Allowed sources:

- the registry item for commandBinding.evidenceId
- the verification_runs registry item when it is present

Forbidden behavior:

- use literal A0 as a fallback actual authority
- infer actual authority from evidence id prefix
- mark authority as A0 when no registry item supports it

If no registry item supports the command binding, omit actual authority from that binding record.

5. Evidence Binding Cleanup

Clean evidence-binding.ts.

Remove unused imports.

Remove unused options fields if they no longer serve a current purpose.

Do not keep dead hooks for task manifest or path checks inside evidence binding.

Evidence binding must remain a host-neutral layer.

It may:

- bind compiled required evidence to registry items
- check presence
- check authority
- preserve proof gaps through explicit hints
- surface pointer errors as proof gaps

It must not:

- hardcode authority
- hardcode obligation ids
- use evidence name prefixes
- create new obligation ids
- decide domain meaning
- duplicate closure proof logic

6. Tests Required

Add or update tests proving:

- a failed obligation proof gap without requiredEvidenceId or requiredEvidenceIds does not attach proof gaps to each required evidence binding
- a failed obligation proof gap with requiredEvidenceId attaches only to that evidence id
- a failed obligation proof gap with requiredEvidenceIds attaches only to listed evidence ids
- command binding actual authority comes from the command evidence registry item when present
- command binding actual authority comes from verification_runs registry item when command evidence item is absent but verification_runs is present
- command binding actual authority is omitted when no registry evidence supports it
- command binding does not use literal A0 fallback
- evidence binding has no unused TaskManifest import
- evidence binding has no unused path constraint import
- all existing v0.17.1 fixture tests still pass
- terminal verdict semantics remain unchanged

These tests are required.

7. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add per-evidence authority maps.

Do not add broad domain rule systems.

Do not add files or content containing the user specified banned terms.

8. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

9. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.17.2 explicit binding hint and authority source cleanup.
