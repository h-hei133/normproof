# Active Run Binding Closeout

## Objective

Ensure every live Supervisor refresh proves that the active execution configuration matches the canonical durable run state.

Also make norm-profile resource resolution independent of the caller working directory and remove remaining contradictions from active documentation.

Do not implement evidence admission, proof preview, proof evaluation, obligation closure, verdict writing, ledger writing, proof publication, enforcement, or a stable external entry.

## Immutable Active Run Binding

Add one narrow immutable lifecycle value owned by the Supervisor session.

It must bind:

- run identity
- manifest hash
- norm context identity
- allowed verification command identities
- required final command identities

Create and freeze it from validated preflight data before child spawn.

It is a non-proof lifecycle binding, not a durable process record, evidence object, proof input, proof truth, or public artifact.

Do not duplicate the complete RunNormContext inside ordinary session projection fields.

## Live Refresh Consistency

Every read-only status refresh and every run-mutation finalizer must compare the active run binding with the canonical durable state.

The canonical projection must validate:

- stored RunNormContext identity and manifest hash
- stored task manifest and command mappings
- allowed command identities
- required final command identities
- checkpoint manifest bindings
- verification command and checkpoint bindings
- final observation context and manifest bindings

Refresh callers must not be able to omit the active binding accidentally. Centralize the expectation transfer in the existing lifecycle refresh capability.

When the durable context and task are replaced between Supervisor operations, even when the replacement pair is internally self-consistent, the next status or mutation refresh must:

- fail closed
- mark durable state invalid
- block further mutations
- preserve status and controlled exit
- avoid forwarding ordinary child input
- avoid evidence or proof behavior

Preserve one context load, one repair-control restoration, one completion-protocol load, one final-observation load, and one shared projection refresh per operation.

## Profile Resource Root

Remove the implicit dependency on process working directory.

Resolve one canonical norm-profile resource root in the adapter startup boundary and pass it explicitly through:

- preflight context resolution
- source confirmation
- task initialization
- restoration
- live durable refresh
- final candidate observation

The internal source entry must derive the resource root from its installed or repository asset location, not from the caller working directory.

Do not store an absolute resource root in RunNormContext, durable records, proof identities, terminal output, or public artifacts.

Keep selector, canonical source identity, and source fingerprint as the portable binding.

Do not add a generic resource locator or filesystem framework.

## Documentation

Correct active documentation so it consistently states:

- final checkpoint and final verification observation are implemented
- /np observe final is an active internal command
- FinalCandidateObservation reports verification eligibility only
- evidence admission, proof preview, proof publication, and final proof artifacts are not implemented

Update documentation tests so the same active document cannot claim that final checkpoint is both implemented and unimplemented.

## Tests

Add focused deterministic tests for:

- live session binding creation and freezing
- status refresh rejecting a self-consistent replacement context and task
- mutation finalizer rejecting the same replacement
- durable invalid state blocking later mutations
- restoration and live refresh using identical binding checks
- execution from a working directory outside the repository
- reattach from a different working directory
- profile source confirmation using the explicit resource root
- no absolute resource root in durable or public surfaces
- unchanged canonical loader and fingerprint call counts
- active documentation consistency
- absence of evidence admission and proof artifact writes

Preserve existing ownership, serialization, quarantine, repair-control, CompletionClaim, checkpoint, verification, Gate, final observation, output safety, benchmark, compatibility, and proof-authority behavior.

## Structure

Reuse the existing session lifecycle, durable projection, RunNormContext, shared profile loader, restoration, mutation finalizer, and status refresh.

Prefer one small lifecycle binding module and one narrow resource-root resolver.

Do not create a second session model, context store, profile loader, projection pipeline, snapshot mechanism, transaction layer, retry loop, polling mechanism, or background process.

New or modified filenames, code, tests, comments, and active documentation must not contain route、参考、学习、其他仓库名、mvp, or temporary development version numbers, stage numbers, and milestone numbers. Existing stable protocol constants, product identifiers, fixture compatibility values, and dependency versions may remain when required.

## Verification

Run focused lifecycle, profile loading, restoration, durable projection, final observation, documentation, and guard tests.

Then run typecheck, the full test suite, the software benchmark, the cross-domain benchmark, diff checks, and scans for duplicate foundations, hidden file access, unbounded reads, proof writers, retries, polling, dependency violations, forbidden content, and accidental public surface expansion.

Commit and push the completed implementation. Inspect GitHub Actions for the exact pushed commit before reporting completion.
