# OpenSSF OSPS Baseline Import

## Why OSPS Baseline Is a Strong First External Source

The Open Source Project Security Baseline defines minimum security requirements for software projects according to maturity level. Its source files are maintained as Gemara-compatible YAML, making them suitable for deterministic import.

Control families include Access Control, Build and Release, Documentation, Governance, Legal, Quality, Security Assessment, and Vulnerability Management.

Assessment requirements include stable IDs, normative text, recommendations, applicability levels, and mappings to other standards and frameworks.

## Import Goal

The importer should not make every OSPS requirement immediately enforceable. It should create a faithful normalized source catalog.

```text
OSPS YAML
→ schema validation
→ normalized imported catalog
→ source lock
→ NormProof tailoring
→ compiled Norm Pack
```

## Imported Fields

Preserve at least:

- source catalog ID and version;
- control family ID and title;
- control ID, title, and objective;
- assessment requirement ID;
- normative text;
- recommendation;
- applicability maturity levels;
- source mappings;
- lifecycle state where present;
- upstream revision and digest;
- license and attribution.

## NormProof-Enriched Fields

Maintain NormProof-owned overlays separately:

- supported task or project context;
- verifier provider ID;
- evidence requirement IDs;
- authority requirement;
- closure rule ID;
- repair instruction template;
- blocking or advisory severity;
- automation confidence;
- human review requirement;
- unsupported reason.

This separation allows the upstream catalog to update without overwriting NormProof execution semantics.

## Selecting Initial Requirements

The first imported pack should favor requirements supported by deterministic repository observations.

Suitable categories include:

- required project documentation files;
- dependency declaration presence;
- status-check policy evidence;
- branch protection metadata;
- vulnerability reporting metadata;
- generated binary or unreviewable artifact checks;
- release artifact and SBOM presence;
- CI configuration presence;
- source and change-history availability where the repository context permits it.

Requirements that depend on organizational governance or external human practice may remain imported but unbound to an automated verifier.

## Requirement Support States

Classify each assessment requirement:

- `imported_unmapped`;
- `mapped_observation_only`;
- `mapped_hybrid_review`;
- `mapped_machine_verifiable`;
- `unsupported`;
- `deprecated`.

This status describes NormProof integration coverage, not compliance.

## Applicability and Maturity

OSPS maturity levels should become explicit context inputs.

```json
{
  "projectMaturity": 2,
  "hasRelease": true,
  "repositoryVisibility": "private",
  "usesPackageManager": true
}
```

The compiler can then decide which imported requirements apply.

A requirement written for public open-source repositories may not apply to a private NormProof development run. That decision must be explicit and auditable.

## Verifier Mapping

```yaml
requirementId: OSPS-QA-05.02
providerId: repository-artifact-verifier
evidenceIds:
  - repository_binary_inventory
requiredAuthority: A0
closureId: no_unreviewable_binary_artifacts
repairHint: Remove or regenerate unreviewable binary artifacts outside version control.
```

The imported requirement supplies the normative source. NormProof supplies the evidence and closure semantics.

## Source Update Workflow

When OSPS updates:

1. fetch an explicit upstream revision;
2. validate against the expected Gemara schema;
3. import deterministically;
4. compare requirement additions, removals, and text changes;
5. review affected mappings;
6. regenerate compiled packs;
7. run compatibility and benchmark tests;
8. publish a new source lock and pack version.

Do not silently track the default branch at runtime.

## Licensing and Attribution

Retain upstream identifiers, source link, revision, and Apache-2.0 attribution metadata in the imported catalog and source lock.

Avoid flattening imported text into an unattributed native pack.

## Learning Outcome

OSPS Baseline is valuable not merely as a checklist. It demonstrates how a machine-readable normative source can connect requirement text, recommendations, applicability, maturity, and cross-framework mappings before NormProof adds proof execution semantics.
