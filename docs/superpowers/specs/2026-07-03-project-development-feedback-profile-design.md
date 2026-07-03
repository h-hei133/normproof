# Project Development Feedback Profile Design

## Goal

Seed a metadata-only project development feedback profile for NormProof v0.45 without changing proof behavior, benchmark totals, artifact paths, sidecar contracts, ledger semantics, proof gaps, or runtime enforcement.

## Contract Shape

The profile lives at `norm-packs/project-development-v0/feedback-profile.json`. It declares `profileVersion` `0.45`, `profileId` `project-development-feedback-v0`, `domain` `project-development`, `status` `profile_only`, and `hostFeedbackContractVersion` `0.44.1`.

The artifact contains only compact metadata: project development obligations, evidence requirement descriptors, feedback templates, and activation policy notes. Every obligation keeps `currentEnforcement` as `none`. Every evidence requirement uses `compactOnly: true` and `rawContentAllowed: false`.

## Validation

Add a compact contract validator under `src/contracts/proof`. The validator accepts only known top-level fields and known nested fields, rejects duplicate ids, validates linkage between obligations, evidence requirements, and feedback templates, requires metadata-only boundary flags, and rejects raw content sentinel strings.

The validator is exported from `src/contracts/index.ts` with adjacent proof contracts. It is not used by runtime execution.

## Tests

Add contract tests that parse the profile, assert the required v0.45 fields, enforce compact evidence requirements, prove linkage, and cover negative validation for raw content sentinels. Add benchmark boundary assertions proving the profile id and obligation ids do not enter ledger evidence registries, evidence bindings, context bundle evidence cards, or required evidence fields.

Fix the old norm source mock so `formal_standard` no longer uses `S2`.

## Non-Goals

No active host feedback loop execution, runtime verifier behavior, project-development enforcement, generated artifact meaning changes, benchmark total changes, or dependency changes.
