# v0.37 Goal: Public Surface Drift Lock

Purpose:

Align current public docs, tracked benchmark baselines, package scripts, and contract descriptions after v0.36 cleanup.
This version fixes public-surface drift only.
Do not add product features.

Core rule:

Public docs, package scripts, contract constants, benchmark baselines, and public artifact descriptions must agree.
Do not change proof behavior, artifact behavior, runtime behavior, or benchmark totals.

Do not change:

- RunInputs
- sidecar input shape
- sidecar result shape
- public artifact paths
- verdict semantics
- ledger semantics
- proof gap semantics
- closure rule semantics
- evidence registry semantics
- evidence binding semantics
- norm pack semantics
- Gate Engine semantics
- Task Intermediate Representation semantics
- Artifact Requirement Compiler semantics
- context bundle proof behavior
- NormReviewResult behavior
- Trace Store behavior
- Audit Replay behavior
- Benchmark Metrics behavior
- Feedback-to-Norm Proposal behavior
- benchmark verdict totals
- generated artifact meaning

1. Align README with current code.

Required:

- update paths after v0.36 grouping
- update package script examples after pi-shadow grouping
- update sidecar contract version text to match code
- update sidecar artifact path list to include all current public sidecar artifacts
- explain which artifacts are proof truth, audit, advisory, diagnostic, or command envelope
- keep README describing current behavior only
- remove stale path or stale version statements

2. Align tracked benchmark baselines.

Required:

- verify tracked software benchmark summary and report match current sidecar contract version and artifact paths
- verify tracked cross-domain benchmark summary and report match current artifact paths
- regenerate tracked benchmark outputs only through the existing benchmark commands if needed
- keep software totals 2 proven, 3 not proven, 1 failed
- keep cross-domain totals 4 proven, 18 not proven, 1 failed
- do not hand-edit generated benchmark meaning

3. Add public surface guard coverage.

Required:

- add or update tests that compare README/public docs against package scripts, sidecar contract constants, and public artifact path constants
- add or update tests that ensure tracked benchmark summaries do not carry stale sidecar contract versions
- keep reserved wording scan active by code-point construction
- keep structure guards from v0.36 locked
- avoid brittle checks over prose that do not protect public behavior

4. Align documentation status.

Required:

- update docs status only if needed
- keep active guidance order clear
- keep archived or historical material non-current unless promoted by GOAL.md
- do not revive old version plans or stale file layouts

5. Allowed changes.

Allowed:

- GOAL.md
- README.md
- docs/DOCS_STATUS.md if needed
- STRUCTURE.md if needed
- package.json only if script text is demonstrably stale
- test/**
- test/benchmark/summary.json
- test/benchmark/report.md
- test/benchmark/cross-domain/summary.json
- test/benchmark/cross-domain/report.md

Not allowed:

- product feature work
- contracts shape changes
- source grouping changes
- public artifact rename
- new dependency
- heavy custom tool
- database, daemon, UI, server, or network service work
- files or content containing user-specified reserved wording

6. Verification.

Run before completion:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

Then verify GitHub Actions:

gh workflow run CI --ref main
gh run watch
gh run list --limit 5
gh run view

If any check fails, fix it and rerun the full local verification list.
Commit only after every item is complete and all checks pass.
Use a concise commit message for v0.37 public surface drift lock.
