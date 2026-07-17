# Final Observation Consistency Closeout

## Objective

Close the remaining safety and semantic gaps around immutable run norm context and final candidate observation before evidence admission begins.

Do not add evidence admission, proof evaluation, obligation closure, verdict writing, ledger writing, proof publication, or stable external entry work.

## Shared Norm Profile Loading

Harden the existing shared norm profile loader instead of adding checks only inside run norm context.

The loader must:

- validate the profile identifier as one safe path segment
- resolve one canonical norm-packs root
- enforce lexical and physical containment
- reject symlink escape and non-ordinary source files
- apply a bounded source byte limit
- read and validate the source through one shared operation
- return the validated profile, exact source fingerprint, and canonical source identity
- preserve existing parser and compiler behavior

Remove repeated direct profile reads from run norm context resolution and confirmation. All callers must reuse the hardened shared loader result and confirmation capability.

## Canonical Run Norm Context

Make the stored run norm context a validated member of the shared canonical durable snapshot rather than fingerprint-only state.

The shared projection flow must be:

initial bounded fingerprint
→ load and validate one canonical run norm context
→ compare it with the active expected context when supplied
→ load task, checkpoints, Gate records, repair-control records, completion records, final observations, and verification records
→ validate all manifest and norm-context bindings
→ derive projections without file access
→ final confirmation and bounded fingerprint
→ return the pure projection

Do not load the context before the initial fingerprint and then trust that earlier value.

The final observation projection must validate:

- manifest hash
- norm context identity
- final checkpoint binding
- final verification binding
- final Gate binding
- current CompletionClaim binding

Remove avoidable duplicate context loads. Preserve one repair-control restoration, one completion protocol load, and one final observation load per projection.

Add a deterministic race test that replaces the context after an early caller read and before the canonical projection boundary. The operation must fail closed.

## Verification Plan Semantics

Separate the allowlisted command set from the required final command set.

Define one canonical required final command list in the run norm context.

Required behavior:

- required verification with no required commands fails before child spawn
- optional allowlisted commands are not executed automatically during final observation
- final observation executes every required final command exactly once
- final Gate selects only fresh records from the final checkpoint
- prior checkpoint records cannot satisfy the final Gate
- missing, stale, mismatched, failed, or workspace-mutating required verification makes the observation ineligible or fails closed according to the existing Gate contract

Keep the final Gate as a non-proof verification eligibility decision. Do not treat it as proof that every compiled obligation is satisfied.

Make naming and output clearly distinguish final verification eligibility from later evidence-admission eligibility.

## Enforcement Configuration

Until Supervisor enforcement is connected to a proof verdict, reject an explicitly supplied enforcement mode before ownership and child spawn.

Keep enforcement policy outside norm context identity and compiled obligation identity.

Do not add partial enforcement behavior in this work.

## Runtime Surface

Keep storage helpers private where possible.

The run norm context public runtime entry should expose only the narrow high-level capabilities needed by initialization, restoration, final observation, and future admission work.

Do not expose low-level storage operations through a stable facade unless an existing internal dependency cannot be cleanly moved to a direct internal module import.

Do not add a generic filesystem framework, a second profile loader, a second snapshot system, or a second projection pipeline.

## Documentation

Update active documentation to match the implementation:

- README
- STRUCTURE
- current implementation system map
- active architecture documents
- internal Supervisor runbook
- command list
- process-record layout
- manifest support and rejection rules
- final observation semantics
- proof-authority boundary

Archived design records are historical and must not be used as the current implementation description.

## Tests

Add focused tests for:

- traversal and symlink profile source rejection
- source byte limit and non-ordinary file rejection
- one shared profile source read path
- context mutation before and during canonical projection
- manifest and norm-context mismatch in final observation projection
- required verification with an empty command plan
- optional commands not running automatically
- each required command running exactly once
- failed and workspace-mutating required commands
- final Gate selecting only the expected final records
- enforcement mode rejection before ownership
- private runtime facade boundaries
- live and restored projection equivalence
- active documentation consistency
- absence of evidence admission and proof artifact writes

Preserve existing identity, ownership, serialization, quarantine, CompletionClaim, repair-control, checkpoint, verification, Gate, output safety, benchmark, and proof-authority behavior.

## Verification

Run focused tests for profile loading, run norm context, final observation, durable snapshot, restoration, command behavior, documentation, and guards.

Then run typecheck, the full test suite, the software benchmark, the cross-domain benchmark, diff checks, and scans for duplicate loaders, duplicate snapshots, hidden file access, unbounded reads, proof writers, retries, polling, dependency violations, and forbidden content.

Commit and push the complete implementation. Inspect the exact pushed commit in GitHub Actions before reporting completion.
