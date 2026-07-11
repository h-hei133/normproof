# Gemara and OSPS Baseline as Norm Sources

## 1. Why this matters during v2

NormProof v2 focuses on software and project development. A credible normalization layer needs more than a hand-written list of checks. It needs:

- stable requirement IDs;
- source provenance;
- applicability;
- requirement families;
- recommendations;
- lifecycle status;
- machine-readable structure;
- deterministic import and tailoring.

Gemara and the OpenSSF OSPS Baseline provide an existing ecosystem for these needs.

## 2. Gemara

Gemara is a machine-readable model designed to connect high-level requirements with low-level technical evidence.

Its control-catalog model includes:

- metadata;
- groups;
- controls;
- objectives;
- assessment requirements;
- applicability groups;
- imports;
- mapping references;
- lifecycle state;
- references to threats and other catalogs.

NormProof can consume Gemara's published machine-readable schema and catalog artifacts through an importer without introducing a second policy runtime into the proof path.

## 3. OSPS Baseline

The Open Source Project Security Baseline is maintained as Gemara-compatible YAML. It organizes project requirements into families such as:

- access control;
- build and release;
- documentation;
- governance;
- legal;
- quality;
- security assessment;
- vulnerability management.

Each assessment requirement has:

- a stable ID;
- normative MUST/MUST NOT text;
- applicability by maturity level;
- a recommendation;
- links to related guidance.

This makes it a strong first external norm source for the v2 software-development domain.

## 4. Mapping into NormProof

| External concept | NormProof concept |
| --- | --- |
| Catalog metadata | Source-pack metadata |
| Group | Norm family/domain |
| Control | Norm objective |
| Assessment requirement | Obligation template candidate |
| Applicability group | Applicability context |
| Recommendation | Repair guidance candidate |
| External mapping reference | Source provenance |
| Lifecycle state | Active/draft/deprecated source state |
| Maturity level | Profile tailoring parameter |

NormProof must add proof-specific information that the external catalog does not own.

### Required NormProof additions

```text
requiredEvidence
requiredAuthority
closureId
verifierBinding
proofGapKind
checkpointBinding
workspaceRevisionRequirement
humanReviewRequirement
automaticVerificationCapability
repairInstructionTemplate
blocking/advisory classification
```

The imported text defines a requirement. NormProof defines how that requirement can be evaluated and proved in a particular task context.

## 5. Import pipeline

```text
pinned OSPS/Gemara source
        ↓
source validation
        ↓
external catalog snapshot
        ↓
NormProof importer
        ↓
ImportedNormCatalog
        ↓
explicit tailoring
        ↓
compiled software-development Norm Pack
```

### Source validation

Validate:

- source revision;
- source file hash;
- unique IDs;
- valid group references;
- valid applicability references;
- supported catalog version;
- known lifecycle states.

### Import representation

A conceptual imported requirement:

```json
{
  "externalId": "OSPS-QA-03.01",
  "source": {
    "repository": "ossf/security-baseline",
    "revision": "PINNED_REVISION",
    "path": "baseline/OSPS-QA.yaml",
    "hash": "sha256:..."
  },
  "family": "quality",
  "objective": "Address pass/fail checks before accepting changes",
  "requirementText": "When a commit is made ... status checks ... must pass ...",
  "applicabilityTags": ["maturity-2", "maturity-3"],
  "recommendation": "...",
  "importStatus": "candidate"
}
```

Do not immediately convert every imported requirement into a blocking obligation.

## 6. Tailoring classifications

Each imported requirement should be classified as:

### Task-level machine-verifiable

Examples:

- relevant tests must pass;
- dependency manifest remains consistent;
- generated executable artifacts are not introduced;
- changed paths stay in scope.

These can become v2 task obligations.

### Repository-level machine-verifiable

Examples:

- branch protection;
- CI status requirements;
- vulnerability-reporting file;
- repository settings.

These require GitHub or repository adapters and should not run for every local checkpoint.

### Hybrid

Examples:

- architecture impact reviewed;
- security impact considered;
- release readiness documented.

These combine deterministic evidence with structured human or agent claims and may require explicit review.

### Not applicable to the current NormProof task

Some governance, legal, or organization-level requirements should remain imported source material without becoming v2 task obligations.

## 7. Initial OSPS subset for v2

A small initial subset is preferable.

Recommended candidates:

- status checks pass before acceptance;
- source dependency list exists where supported;
- no unreviewable executable/binary artifacts introduced;
- security requirements apply consistently to relevant codebases;
- release artifacts include required dependency metadata when release work is in scope;
- repository change history remains available;
- required documentation is updated when a public surface changes.

The selection should favor requirements that NormProof can connect to controlled evidence.

## 8. Applicability during v2

Use explicit, narrow predicates derived from Task IR and checkpoint observations.

Example:

```text
requirement:
  dependency list must be present

applicable when:
  repository uses a supported package manager
  and task changes runtime dependency declarations
```

Do not use broad natural-language applicability as executable logic.

For the first v2 implementation, a controlled registry of applicability predicates is safer than introducing a general policy language into the proof path.

## 9. Repair mapping

OSPS recommendations can help generate repair guidance, but the importer should not copy them blindly into Agent prompts.

A repair template should state:

- failed NormProof obligation;
- observed gap;
- source requirement ID;
- allowed repair scope;
- required verification;
- completion condition.

Example:

```text
OSPS source: OSPS-QA-03.01
NormProof gap: required status check failed
Repair: correct the failing implementation or test
Do not: bypass or disable the check
Required evidence: allowlisted test command with exit code 0
```

## 10. Versioning and provenance

An imported catalog must be immutable for a run.

Store:

- external repository;
- external revision;
- source paths;
- file hashes;
- importer version;
- tailoring profile;
- compiled pack hash.

A run should not change meaning because the upstream baseline changed after the run started.

## 11. Reuse decision

Reuse:

- Gemara's catalog structure;
- OSPS stable requirement IDs;
- machine-readable YAML;
- applicability and recommendation metadata;
- mappings to related standards.

Keep NormProof ownership of:

- task applicability;
- evidence requirements;
- authority;
- verifier selection;
- closure rules;
- gate status;
- repair generation;
- final proof.

This combination reduces standards-research work without turning NormProof into a generic compliance platform.
