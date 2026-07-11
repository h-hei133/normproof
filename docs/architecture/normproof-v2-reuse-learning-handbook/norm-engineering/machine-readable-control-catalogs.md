# Machine-Readable Control Catalogs

## Purpose

NormProof needs a durable bridge between external normative sources and executable proof obligations.

Handwritten obligation JSON is useful for early development, but it does not scale well to many domains, source updates, mappings between standards, applicability tailoring, lifecycle management, license attribution, or generated verifier bindings.

A machine-readable control catalog provides the source-side model. NormProof compiles that model into its own runtime obligations.

## Gemara as the Primary Learning Model

Gemara is designed to connect high-level compliance requirements to low-level technical evidence. Its schemas are built with CUE and support structured control catalogs.

Important concepts include:

- metadata and catalog identity;
- control groups;
- controls;
- control objectives;
- assessment requirements;
- applicability groups;
- mapping references;
- imported controls;
- threat references;
- lifecycle state.

## Mapping to NormProof

| Catalog concept | NormProof concept |
| --- | --- |
| Catalog | Imported norm source |
| Group | Norm family or domain |
| Control | Norm objective |
| Assessment requirement | Obligation candidate |
| Applicability group | Applicability context or expression input |
| Recommendation | Repair guidance candidate |
| Mapping reference | Provenance and crosswalk |
| State | Draft, active, deprecated, or retired source status |
| Threat reference | Rationale or risk metadata |

NormProof adds proof-specific fields that a general control catalog does not own:

- evidence requirement IDs;
- required authority;
- verifier provider bindings;
- closure rule IDs;
- blocking severity;
- waiver rules;
- proof-gap categories;
- checkpoint and freshness requirements.

## Source Model and Runtime Model

Keep two distinct forms.

### Source model

Optimized for authors, reviewers, imports, and mappings. It may contain human-readable text, external references, recommendations, lifecycle state, applicability groups, and source-native identifiers.

### Compiled runtime model

Optimized for deterministic execution. It should contain normalized obligation IDs, resolved source references, compiled applicability, required evidence, required authority, closure ID, repair metadata, stable serialization, and source-lock digest.

The runtime should not dynamically interpret the entire external catalog.

## Imported and Native Requirements

An imported catalog may be tailored with NormProof-native metadata.

```text
external assessment requirement
        ↓
imported requirement
        ↓
NormProof verifier mapping
        ↓
NormProof evidence requirement
        ↓
NormProof closure rule
        ↓
compiled obligation
```

The imported requirement text and ID remain traceable. The verifier and closure semantics remain NormProof-owned.

## Catalog Lifecycle

Support source lifecycle states such as draft, active, deprecated, and retired.

Compilation policy should determine whether each state is allowed:

- active requirements may enter production packs;
- draft requirements may enter experimental packs;
- deprecated requirements may compile only with explicit compatibility policy;
- retired requirements remain available for historical replay but not new activation.

## Mapping and Crosswalks

External catalogs often map to multiple standards. Preserve these mappings as provenance and rationale.

Do not automatically merge requirements merely because they share mappings. Two requirements may reference the same standard while requiring different evidence or applicability.

## Applicability

Catalog applicability often begins as labels such as production, CI/CD, maturity level, network environment, or project type.

NormProof can retain those labels and later compile them into controlled applicability expressions. Applicability should not be encoded only in prose.

## Catalog Validation

Validate:

- unique IDs;
- valid group references;
- valid mapping references;
- known lifecycle state;
- non-empty assessment requirement text;
- valid applicability references;
- source metadata completeness;
- license and attribution fields;
- deterministic import output.

## Learning Outcome

A control catalog is the reusable source model. NormProof's unique value begins when it compiles catalog requirements into evidence-backed obligations and evaluates them through its proof kernel.
