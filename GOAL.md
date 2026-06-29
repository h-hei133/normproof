# v0.27.2 Goal: Cross-domain Benchmark Final Cleanup

This is a narrow cleanup milestone before the next larger version.

Do not add product scope.
Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter work.
Do not change RunInputs.
Do not change terminal verdict semantics.
Do not weaken not_proven behavior.
Do not edit archived or historical planning docs.
Do not add files or content containing the user specified temporary development words.

Required work:

1. Add context bundle metadata count symmetry.

CrossDomainBenchmarkSummary currently has sidecarMetadataOnlyCount.
Add contextBundleMetadataOnlyCount at the same top level.
It must count cases where contextBundleMetadataOnly is true.
Update generated compact summary if needed.
Update tests to assert the count.

2. Harden context bundle projection check.

Strengthen checkContextBundleNotProofSource so it also verifies:

- contextBundle.terminalVerdictStatus equals verdict.status
- ledger.derivation.verdictStatus equals verdict.status when available
- context bundle is not listed as evidence in ledger evidence registry
- context bundle is not listed as evidence in ledger evidence bindings
- context bundle remains projection shape only

Keep this as a benchmark assertion cleanup.
Do not move context bundle into proof derivation.

3. Keep raw content exclusion intact.

sidecar-result.json, context-bundle.json, summary.json, and report.md must remain compact metadata or projection artifacts.
Do not copy raw evidence bodies, raw command output, raw diff body, host final answer body, full report body, or full bundle body into compact artifacts.

4. Tests required.

Update or add tests proving:

- cross-domain benchmark still loads 23 cases
- per-domain case counts remain fixed
- verdict totals remain 4 proven, 18 not_proven, 1 failed
- software benchmark counts remain 2 proven, 3 not_proven, 1 failed
- sidecarMetadataOnlyCount is asserted
- contextBundleMetadataOnlyCount is asserted
- rawContentExcluded still requires both sidecar and context bundle metadata checks
- contextBundleUsedAsProof remains false for all cases
- strengthened context bundle status mismatch is caught
- requestedClaimIds behavior remains unchanged

5. Allowed areas.

Keep changes limited to:

- test/benchmark
- README.md only if truly needed
- GOAL.md

Do not change norm packs.
Do not change RunInputs.
Do not change claim binding semantics.
Do not change context bundle contract unless a test proves it is strictly required.
Do not change core proof logic unless a test proves it is strictly required.

6. Verification.

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

If any command fails, the milestone is not complete.

Commit only if all required work is complete and all checks pass.
Use a concise commit message for v0.27.2 benchmark cleanup.
