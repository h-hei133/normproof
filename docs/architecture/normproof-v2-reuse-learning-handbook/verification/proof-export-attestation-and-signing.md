# Proof Export, Attestation, and Signing

## Purpose

NormProof final proof is represented by its own truth artifacts:

- `verdict.json`
- `ledger.json`

External attestation and signing formats can make those artifacts portable and verifiable outside the local run. They should be treated as export layers.

## Export Order

```text
final checkpoint
→ final evidence admission
→ NormProof proof evaluation
→ atomic verdict and ledger publication
→ digest calculation
→ optional attestation
→ optional signature or transparency bundle
```

Attestation must not precede or replace final proof evaluation.

## in-toto Attestation Framework

in-toto defines verifiable statements about software production. A statement contains subjects and a predicate.

NormProof can define a predicate type that references final proof artifacts.

```json
{
  "_type": "https://in-toto.io/Statement/v1",
  "subject": [
    {
      "name": "workspace",
      "digest": {
        "sha256": "..."
      }
    }
  ],
  "predicateType": "https://normproof.dev/attestation/v1",
  "predicate": {
    "runId": "...",
    "taskManifestDigest": "sha256:...",
    "checkpointId": "...",
    "workspaceRevision": "...",
    "verdictStatus": "proven",
    "verdictDigest": "sha256:...",
    "ledgerDigest": "sha256:...",
    "normPackDigest": "sha256:..."
  }
}
```

The attestation should reference compact digests and identities rather than embedding raw evidence.

## Predicate Ownership

NormProof owns the predicate schema and its semantic version.

The predicate should specify:

- which final artifacts are referenced;
- how digests are calculated;
- which workspace subject is represented;
- whether proof was produced locally or through another controlled environment;
- whether the statement includes final proof only;
- the NormProof implementation and schema versions.

A preview must never be exported as a final-proof attestation.

## Sigstore JS

Sigstore JS provides JavaScript and TypeScript packages for signing, verification, and Sigstore bundles.

It can be used to:

- sign the in-toto statement;
- verify a received statement;
- create or validate a Sigstore bundle;
- bind signing identity and integrity metadata to exported proof.

Signature validity proves integrity and signer identity under the Sigstore trust model. It does not prove that the NormProof verdict is logically correct.

## Export Adapter Boundary

```ts
interface ProofExportInput {
  runId: string;
  finalCheckpointId: string;
  workspaceDigest: string;
  taskManifestDigest: string;
  normPackDigest: string;
  verdictPath: string;
  verdictDigest: string;
  ledgerPath: string;
  ledgerDigest: string;
  verdictStatus: string;
}
```

The adapter must not accept an arbitrary verdict status supplied by an agent or caller.

## Verification of Exported Proof

A consumer can validate:

1. statement schema;
2. signature or bundle;
3. subject digest;
4. verdict and ledger digests;
5. NormProof predicate version;
6. referenced artifact availability;
7. source and pack provenance.

The consumer still needs NormProof semantics to interpret the ledger and verdict.

## Privacy and Content Boundaries

Attestations may be distributed externally. Avoid including raw task text, raw source code, command output, diffs, secrets, unnecessary user identifiers, or local absolute paths.

Prefer hashes, stable IDs, and controlled public metadata.

## Learning Outcome

in-toto and Sigstore make final proof portable and tamper-evident. They extend the proof distribution surface while leaving verdict derivation and obligation closure inside NormProof.
