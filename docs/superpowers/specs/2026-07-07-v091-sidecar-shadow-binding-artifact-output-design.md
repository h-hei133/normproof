# v0.91 Sidecar Shadow Binding Artifact Output Design

## Goal

Package the v0.89 shadow binding result and v0.90 shadow ledger binding result into a sidecar-visible shadow artifact named `project-development-binding-shadow.json`.

## Boundary

The artifact is metadata-only and artifact-only. It is visible to a sidecar consumer, but it is not proof evidence, cannot bind proof, cannot write the ledger, cannot close obligations, cannot finalize completion, cannot execute commands, cannot invoke Continuous Integration, cannot validate real diffs, and does not create a public command entry.

The proof truth surfaces remain `verdict.json` and `ledger.json`. The shadow artifact, embedded audits, summary, and safety metadata are projections, not proof evidence.

## Contract Surface

Create `src/contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.ts`.

The contract exports:

- `sidecarShadowBindingArtifactPolicy`
- `sidecarShadowBindingArtifact`
- `sidecarShadowBindingArtifactSummary`
- `sidecarShadowBindingArtifactAudit`
- validators and JSON parsers for policy, artifact, summary, and audit
- `buildSidecarShadowBindingArtifact`
- `auditSidecarShadowBindingArtifact`

The contract reuses the v0.89 shadow binding result/audit validators and the v0.90 shadow ledger binding result/audit validators for embedded upstream metadata. It does not reinterpret those shapes beyond checking artifact-level consistency.

## Artifact Shape

The artifact contains:

- `artifactName`
- `shadowBindingResult`
- `shadowBindingAudit`
- `shadowLedgerBindingResult`
- `shadowLedgerBindingAudit`
- `summary`
- `safety`

`artifactName` is fixed to `project-development-binding-shadow.json`.

## Summary Rules

The pure builder derives summary fields from the embedded results:

- shadow record buckets: ready, waiting, blocked, failed
- preview item buckets: would satisfy, would not satisfy, blocked, rejected, failed
- `wouldSatisfyObligationIds`
- `wouldRemainUnsatisfiedObligationIds`

Validation rejects summaries that drift from the embedded v0.89/v0.90 results.

## Required Flags

Policy, artifact, summary, audit, and safety keep these proof boundary flags locked:

- `artifactOnly: true`
- `sidecarVisible: true`
- `proofEvidence: false`
- `canBindToProof: false`
- `canWriteLedger: false`
- `canCloseObligations: false`
- `finalProofBinding: false`
- `rawContentIncluded: false`
- `rawContentAllowed: false`
- `selectedReadHashIsProof: false`
- `shadowBindingIsProofEvidence: false`

## Adapter Integration

Create `src/adapters/project-development-feedback/sidecar-shadow-binding-artifact-output/index.ts`.

The adapter accepts v0.89 shadow binding result/audit, v0.90 shadow ledger binding result/audit, and the artifact policy. It delegates artifact and audit construction to the contract, validates both outputs, and returns the artifact object plus deterministic JSON text. It does not write `verdict.json`, `ledger.json`, `context-bundle.json`, or any artifact file.

## Documentation

Update the system map and capability map to mark sidecar shadow binding artifact output as implemented. Keep proof-owned evidence binding, ledger writing, obligation closure, production active runtime loop, and public command entry explicitly not implemented. Set the next direction to guarded project-development loop entry.

README and STRUCTURE may receive minimal updates only if needed to expose the new contract and adapter surfaces.

## Verification

Use test-first implementation for contract and adapter behavior. Final verification must run:

- `rtk npm run typecheck`
- `rtk npm test`
- `rtk npm run benchmark:run`
- `rtk npm run benchmark:cross-domain`
- `rtk git diff --check`
- `rtk git diff --cached --check`
