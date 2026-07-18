# Admission Attempt Binding Closeout

## Objective

Complete the shared evidence admission attempt model before any Supervisor integration begins.

Bind the neutral admission policy, eligibility, complete candidate set, result, and audit into one deterministic and independently verifiable attempt.

Do not add Supervisor commands, durable admission storage, RunInputs projection, proof evaluation, obligation closure, verdict writing, ledger writing, artifact publication, enforcement, or stable external entry.

## Neutral Admission Policy

Add one narrow immutable neutral policy owned by the shared proof contract.

It must define:

- allowed evidence authorities
- maximum declared evidence byte size
- deterministic policy identity

Allowed authorities must be a unique subset of A0 and A1.

The maximum byte size must be a positive safe integer no greater than the existing hard admission limit.

The shared runtime must remain the only component that decides authority and size acceptance.

The compatibility adapter must translate its existing policy into the neutral policy without independently deciding candidate authority or byte-size acceptance.

An empty authority set is valid and rejects every candidate.

Unsupported authorities must never enter the neutral policy.

## Complete Attempt Binding

Define one validated admission attempt containing:

- immutable neutral policy
- eligibility
- complete candidate set
- policy fingerprint
- eligibility fingerprint
- candidate-set fingerprint
- candidate count
- deterministic attempt identity

Fingerprints must be derived from canonical validated content.

Candidate-set identity must use the complete sorted candidate set before any admission decision or conflict handling.

Changing eligibility, policy, candidate metadata, candidate order-normalized content, or candidate count must change the appropriate identity.

Do not include raw evidence content, command output bodies, mutable runtime state, callbacks, filesystem handles, or workflow-specific records.

## Candidate Disposition

Every validated candidate must receive one explicit disposition:

- admitted
- rejected

No candidate may be silently omitted.

Require candidate identities to be unique during input validation. Duplicate candidate identities must fail the complete attempt before result construction.

When multiple unique candidates target the same evidence identity, every conflicting candidate must appear in the rejected bucket with a target-conflict reason.

Admitted target identities must be unique.

Rejected candidates may share a target identity only when the shared conflict reason explains that condition.

The result must bind:

- attempt identity
- policy fingerprint
- eligibility status and fingerprint
- candidate-set fingerprint
- candidate count
- admitted and rejected buckets
- result issues
- proof-boundary flags

The result identity must cover every bound field.

## Independent Attempt Audit

Replace result-only semantic auditing with an audit that receives the validated attempt and the produced result.

The audit must independently recompute and verify:

- attempt identity
- policy identity and fingerprint
- eligibility status and fingerprint
- candidate-set fingerprint and count
- complete candidate coverage
- one disposition per candidate
- absence of unknown bucket candidates
- result identity
- pointer identities
- rejection identities
- decision and bucket consistency
- deterministic ordering
- candidate, target, pointer, and rejection uniqueness rules
- authority and size policy enforcement
- source-kind, hash, path, identity, and byte-size semantics
- result issues
- proof-boundary flags
- canonical result hash

Any mismatch must produce a failed audit with stable sorted issue identities.

Add one output-pair validator that accepts the attempt, result, and audit, reruns the semantic audit, and requires the supplied audit to match exactly.

Separately validating the result and audit shapes is not sufficient.

## Compatibility Adapter

Keep workflow prerequisites and DTO translation inside the existing compatibility adapter modules.

The adapter must:

- validate its existing workflow input
- derive workflow-specific eligible and rejected items
- translate its existing authority policy into the neutral policy
- translate eligible items into shared candidates
- call the shared admission runtime exactly once
- validate the returned attempt, result, and audit pair
- translate the shared result into the existing compatibility DTO

Preserve current compatibility contracts, identifiers, reason meanings, proof-boundary flags, and observable decisions.

Keep the existing bounded historical hash exception restricted to its exact compatibility contract and supported historical format.

Neutral and future Supervisor callers must continue requiring canonical lowercase SHA-256 metadata.

Do not restore the previous parallel admission builder or duplicate shared authority, hash, size, path, identity, or conflict decisions inside the adapter.

## Structure

Extend the existing focused proof contract and runtime modules.

Keep responsibilities separated:

- types define immutable data shapes
- constants define bounded limits and supported values
- validators perform structural validation
- builders derive canonical identities
- runtime produces the admission decision
- audit independently verifies an attempt and result
- compatibility modules own workflow checks and DTO translation

Keep narrow exports and private internal helpers.

Do not create another evidence model, proof engine, policy framework, hash framework, storage layer, transaction layer, snapshot system, or generic workflow abstraction.

## Tests

Add focused tests for:

- neutral policy validation and deterministic identity
- allowed authority set containing only A0
- allowed authority set containing only A1
- empty allowed authority set
- unsupported authority rejection
- compatibility custom authority policy preservation
- maximum byte-size policy enforcement
- eligibility fingerprint changes
- policy fingerprint changes
- candidate-set fingerprint stability under reordered input
- candidate-set fingerprint changes when any candidate changes
- candidate count binding
- duplicate candidate identity input rejection
- every target-conflicting candidate appearing in the rejected bucket
- no omitted candidate
- exact candidate coverage
- tampered attempt identity
- tampered eligibility binding
- tampered policy binding
- tampered candidate-set binding
- tampered candidate count
- unknown bucket candidate
- duplicate disposition
- result identity mismatch
- supplied audit mismatch
- deterministic output-pair validation
- existing historical hash compatibility
- complete compatibility decision matrix
- exactly one shared runtime call per compatibility operation
- no file access, command execution, RunInputs mutation, proof evaluation, or artifact writes

Preserve all existing Supervisor, ownership, checkpoint, verification, Gate, CompletionClaim, final observation, repair-control, serialization, quarantine, benchmark, compatibility, and proof-authority behavior.

## Local Completion Gate

The work is not complete until every required local check finishes successfully on the final working tree.

During development, run focused tests after each relevant change.

After implementation is complete, run:

- typecheck
- complete test suite
- software benchmark
- cross-domain benchmark
- contract guards
- documentation guards
- diff checks
- duplicate implementation scans
- dependency direction scans
- hidden input and output scans
- proof writer scans
- RunInputs mutation scans
- retry and polling scans
- forbidden-content scans

If any check fails:

- do not finish
- do not commit
- do not push
- identify and fix the actual cause
- do not weaken assertions or fail-closed behavior
- rerun the focused failing checks
- rerun the entire local completion gate from the final working tree

Earlier successful runs, partial suites, or claims that failures are unrelated do not satisfy completion.

Only after every local check passes:

- review the final diff
- commit the complete change
- push the branch
- confirm the working tree is clean
- confirm HEAD matches the pushed branch
- confirm no generated or test files remain uncommitted

Do not inspect, poll, wait for, or report any remote continuous integration result. State that remote continuous integration was not checked and will be verified separately by the operator.
