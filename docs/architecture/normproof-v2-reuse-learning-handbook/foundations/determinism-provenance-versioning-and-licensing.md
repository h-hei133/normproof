# Determinism, Provenance, Versioning, and Licensing

## Why These Topics Belong Together

Norm engineering depends on knowing which norm source was used, which version was compiled, which verifier and configuration produced an observation, whether an artifact still represents the current workspace, and whether imported material can be redistributed or transformed.

Determinism without provenance is difficult to audit. Provenance without version locks is difficult to replay. Reuse without license metadata is difficult to distribute safely.

## Deterministic Runtime Forms

Human-authored norm sources can be flexible. Runtime forms should be narrow and deterministic.

A compiled Norm Pack should use:

- stable serialization;
- unique stable IDs;
- explicit schema versions;
- normalized applicability expressions;
- resolved imports;
- resolved verifier bindings;
- no environment-dependent defaults;
- no hidden network lookups;
- source and compiler digests.

The runtime should consume the compiled form, not dynamically reinterpret authoring files.

## Source Lock

Every imported source should produce a source-lock entry.

```json
{
  "sourceId": "openssf-osps-baseline",
  "sourceType": "control-catalog",
  "upstream": "https://github.com/ossf/security-baseline",
  "revision": "<commit-or-release>",
  "contentDigest": "sha256:...",
  "schemaId": "gemara-layer-2",
  "schemaVersion": "...",
  "license": "Apache-2.0",
  "importerId": "osps-baseline-importer",
  "importerVersion": "...",
  "importedAt": "...",
  "outputDigest": "sha256:..."
}
```

Runtime proof should reference the compiled output and source lock rather than a floating upstream URL.

## Verifier Provenance

A verification result should identify:

- provider ID and provider version;
- underlying tool name and version;
- command arguments or equivalent invocation;
- configuration digest;
- working-directory policy;
- environment projection;
- start and completion time;
- exit status;
- output pointers and hashes;
- checkpoint ID;
- workspace revision;
- truncation status;
- normalization format and version.

A result without sufficient provenance may still be diagnostic, but it should not satisfy a strong evidence requirement.

## Generated Schemas and Fixtures

Some protocols generate schemas tied to the installed implementation. Codex App Server can generate TypeScript and JSON Schema artifacts matching the running Codex version.

The reusable pattern is:

```text
installed implementation
        ↓
generate schema
        ↓
commit compatibility fixture
        ↓
validate adapter assumptions
        ↓
reject unsupported changes
```

Generated artifacts are compatibility inputs, not hand-edited source.

## Version Strategy

Use explicit policies rather than an implicit `latest` dependency:

- exact package pins for execution dependencies;
- supported protocol version ranges;
- generated-schema fixtures tied to a release;
- source catalog revision digests;
- semantic compatibility tests;
- importer output snapshots.

Unknown major versions should fail closed until reviewed.

## Freshness and Time of Check

A result may be valid in shape and still be stale.

Freshness should bind:

```text
task manifest
+ checkpoint
+ workspace revision
+ verifier invocation
+ result
+ evidence admission
```

If the workspace changes after verification, the old result must not prove the new state unless a closure rule explicitly permits it.

Hashing the old result does not make it fresh.

## License Handling

Each external source or implementation should record:

- SPDX-style license identifier;
- upstream copyright or attribution reference;
- whether source text is copied, transformed, referenced, or only interpreted;
- whether generated outputs contain upstream expressive text;
- redistribution obligations;
- notice-file requirements;
- share-alike implications where applicable.

For machine-readable catalogs, keep upstream IDs and attribution in imported records. Prefer importers that preserve provenance rather than copying unattributed text into native obligations.

## Separation of Imported and Native Material

```text
norm-sources/
  imported/
    <source-id>/<revision>/
  native/
    <normproof-source-pack>/
norm-packs/
  compiled/
    <pack-id>/<version>/
```

Imported material should remain identifiable. NormProof-authored verifier mappings, closure rules, and evidence requirements should be separable from upstream prose.

## Reproducibility Test

A reusable integration should be able to answer:

1. Can the same source revision be imported again?
2. Does it produce the same normalized output?
3. Can the same compiled pack be regenerated?
4. Can the verifier invocation be reconstructed?
5. Can proof evaluation identify the exact pack and evidence versions?
6. Can license and attribution obligations be recovered from the source lock?
