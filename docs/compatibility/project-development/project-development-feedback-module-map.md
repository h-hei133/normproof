# Project-development Feedback Module Map

This map records the current project-development feedback contract and adapter architecture after Stage 3 cleanup split the v0.86 feedback loop adapter and v0.92 guarded loop entry adapter internals. It is a maintenance index for contract ownership, export compatibility, and later file splitting. It does not authorize behavior changes, JSON shape changes, proof evidence binding, ledger writing, obligation closure, package script changes, or dependency additions.

`src/contracts/proof/project-development-feedback/index.ts` is the domain barrel for project-development feedback contract surfaces. Existing old module paths remain compatibility barrels, and `src/contracts/index.ts` remains the public compatibility surface.

Proof truth remains unchanged: `verdict.json` and `ledger.json` are proof truth surfaces. Project-development feedback metadata, source alignment metadata, scaffold metadata, shadow metadata, guarded command output, runtime admission envelope metadata, admission set metadata, and admitted pointer metadata remain non-proof metadata.

## Observation

- **Current files:**
  - `src/contracts/proof/project-development-feedback/host-observation-intake-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-harness/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-host-observation-intake-contracts.test.ts`
  - `test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts`
  - `test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-contracts.test.ts`
  - `test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-harness.test.ts`
  - `test/adapters/project-development-feedback-read-only-workspace-inventory-adapter.test.ts`
- **Public exports:** host observation intake validators and audits; workspace observation policy, request, inventory item, and dry-run validators; read-only inventory policy, request, item, result, safety audit, parser, and dry-run harness builders.
- **Cleanup risk:** Medium. These contracts are metadata-only but sit close to real workspace observation language. Splits must keep file body reading, proof artifact writing, and obligation closure excluded.
- **Later split direction:** Group under `observation/host-intake`, `observation/workspace-design`, and `observation/inventory` with old module barrels preserved.

## Evidence Handoff

- **Current files:**
  - `src/contracts/proof/project-development-feedback/evidence-handoff-contracts.ts`
  - `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-evidence-handoff-contracts.test.ts`
  - `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts`
  - `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts`
- **Public exports:** evidence handoff bundle validators; bridge plan input, item, result, audit, pointer descriptor validators, parsers, builders, and audits; proof-owned pointer handoff validators and parsers.
- **Cleanup risk:** High. This area names the boundary between metadata and future proof-owned handling. Public names must keep metadata outside proof evidence.
- **Later split direction:** Group bridge planning, pointer descriptors, and proof-owner handoff into separate subdirectories while preserving old paths.

## Binding Readiness

- **Current files:**
  - `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts`
  - `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/input.ts`
  - `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/observed-metadata.ts`
  - `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/stages.ts`
  - `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/repairs.ts`
  - `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/blocked-reasons.ts`
  - `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/result.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/types.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/constants.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/validators.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/parsers.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/builders.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/audits.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-proof-owned-evidence-binding-candidate-contracts.test.ts`
  - `test/contracts/project-development-feedback-proof-owned-binding-dry-run-contracts.test.ts`
  - `test/contracts/project-development-feedback-proof-owned-binding-approval-gate-contracts.test.ts`
  - `test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts`
  - `test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts`
  - `test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts`
  - `test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts`
- **Public exports:** candidate policy, descriptor, result, audit validators, parsers, builder, and audit; dry-run policy, item, result, audit validators, parsers, builder, and audit; approval gate validators and builder; diff, command observation, and Continuous Integration status readiness validators and audits.
- **Cleanup risk:** High. Candidate metadata is intentionally not proof evidence. Split work must keep `canBindNow`, `canWriteLedger`, `canCloseObligations`, raw-content, and hash-as-proof flags locked as current behavior requires.
- **Later split direction:** Move toward `binding-readiness/candidate`, `binding-readiness/dry-run`, `binding-readiness/approval`, and `binding-readiness/readiness-policies`.

## Shadow Binding

- **Current files:**
  - `src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-proof-owned-shadow-binding-record-contracts.test.ts`
  - `test/contracts/project-development-feedback-shadow-ledger-binding-integration-contracts.test.ts`
  - `test/contracts/project-development-feedback-sidecar-shadow-binding-artifact-contracts.test.ts`
  - `test/adapters/project-development-feedback-shadow-binding-builder.test.ts`
  - `test/adapters/project-development-feedback-shadow-ledger-binding-integration.test.ts`
  - `test/adapters/project-development-feedback-sidecar-shadow-binding-artifact-output.test.ts`
- **Public exports:** shadow binding record validators, shadow ledger binding policy and projection validators, sidecar shadow binding artifact validators, parsers, builders, stringifier, and audits.
- **Cleanup risk:** High. Names are ledger-adjacent, but current output is preview or shadow metadata only.
- **Later split direction:** Group record, ledger preview, and sidecar artifact metadata under `shadow-binding/record`, `shadow-binding/ledger-preview`, and `shadow-binding/artifact`.

## Guarded Entry

- **Current files:**
  - `src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts`
  - `src/adapters/project-development-feedback/guarded-project-development-loop-entry/input.ts`
  - `src/adapters/project-development-feedback/guarded-project-development-loop-entry/observed-metadata.ts`
  - `src/adapters/project-development-feedback/guarded-project-development-loop-entry/stages.ts`
  - `src/adapters/project-development-feedback/guarded-project-development-loop-entry/repairs.ts`
  - `src/adapters/project-development-feedback/guarded-project-development-loop-entry/blocked-reasons.ts`
  - `src/adapters/project-development-feedback/guarded-project-development-loop-entry/result.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/types.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/constants.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/validators.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/parsers.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/builders.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/audits.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/types.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/constants.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/validators.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/parsers.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/builders.ts`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/audits.ts`
  - `src/adapters/project-development-feedback/runtime-admission-envelope/index.ts`
  - `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/types.ts`
  - `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/constants.ts`
  - `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/validators.ts`
  - `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/parsers.ts`
  - `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/builders.ts`
  - `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/audits.ts`
  - `src/adapters/project-development-feedback/agent-work-packet/index.ts`
  - `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/types.ts`
  - `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/constants.ts`
  - `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/validators.ts`
  - `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/parsers.ts`
  - `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/builders.ts`
  - `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/audits.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-guarded-project-development-loop-entry-contracts.test.ts`
  - `test/contracts/project-development-feedback-guarded-project-development-command-entry-contracts.test.ts`
  - `test/contracts/project-development-feedback-runtime-admission-envelope-contracts.test.ts`
  - `test/contracts/project-development-feedback-agent-work-packet-contracts.test.ts`
  - `test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts`
  - `test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`
  - `test/adapters/project-development-feedback-guarded-project-development-command-entry.test.ts`
  - `test/adapters/project-development-feedback-runtime-admission-envelope.test.ts`
  - `test/adapters/project-development-feedback-agent-work-packet.test.ts`
- **Public exports:** guarded loop policy, stage, repair item, blocked reason, result, audit validators, parsers, builder, and audit; guarded command policy, input, output summary, output, audit validators, parsers, stringifier, builder, and audit; runtime admission envelope policy, input, envelope, summary, audit validators, parsers, builder, and audit; agent work packet policy, input, packet, prompt projection, audit validators, parsers, builders, and audit; agent result intake policy, structured result, intake, post-work reconciliation result, reconciliation audit validators, parsers, builders, and audit.
- **Cleanup risk:** High. These surfaces aggregate many prior metadata stages and expose command output, runtime admission metadata, agent work packet metadata, prompt projection metadata, agent result intake metadata, or post-work reconciliation metadata; they must not become proof completion, command execution, agent execution, proof artifact writing, evidence admission, or proof evidence.
- **Later split direction:** Group under `guarded-entry/loop`, `guarded-entry/command`, `guarded-entry/runtime-admission`, and `agent-work/packet-projection`, with compatibility barrels for current paths.

## Admission Set

- **Current files:**
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/types.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/constants.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/validators.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/parsers.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/builders.ts`
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/audits.ts`
  - `src/adapters/project-development-feedback/proof-owned-evidence-admission-set/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-proof-owned-evidence-admission-set-contracts.test.ts`
  - `test/adapters/project-development-feedback-proof-owned-evidence-admission-set.test.ts`
- **Public exports:** proof-owned evidence admission policy, input, set, admitted pointer, rejected item, audit validators, parsers, builder, default policy, and audit.
- **Cleanup risk:** High. This surface names admission, but current output is metadata for later controlled proof re-evaluation input only. It must not mutate `RunInputs`, bind proof evidence, write ledger, close obligations, run proof re-evaluation, execute an agent, execute commands, validate command output, validate real diffs, or invoke Continuous Integration.
- **Later split direction:** Group under `admission/evidence-admission-set` only after adjacent project-development feedback modules are grouped, with the current public barrel preserved.

## Controlled Proof Re-evaluation Integration

- **Current files:**
  - `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/types.ts`
  - `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/constants.ts`
  - `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/validators.ts`
  - `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/parsers.ts`
  - `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/builders.ts`
  - `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/audits.ts`
  - `src/runtime/project-development-feedback/controlled-proof-reevaluation/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-controlled-proof-reevaluation-contracts.test.ts`
  - `test/runtime/project-development-feedback-controlled-proof-reevaluation.test.ts`
- **Public exports:** controlled proof re-evaluation policy, input, augmentation, projected evidence input, result, delta, audit validators, parsers, augmentation builder, delta builder, default policy, and audit.
- **Cleanup risk:** High. This surface re-runs proof evaluation in preview form only. It must not patch ledger, write verdict.json, write ledger.json, write proof artifacts, close obligations by adapter logic, mutate baseline `RunInputs`, execute an agent, execute commands, validate command output, validate real diffs, or invoke Continuous Integration.
- **Later split direction:** Group under `admission/controlled-proof-reevaluation` only after adjacent admission modules are grouped, with the current public barrel preserved.

## Narrow Public Self-development Workflow Command

- **Current files:**
  - `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/types.ts`
  - `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/constants.ts`
  - `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/validators.ts`
  - `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/parsers.ts`
  - `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/builders.ts`
  - `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/audits.ts`
  - `src/adapters/project-development-feedback/self-development-workflow-command/index.ts`
  - `src/adapters/project-development-feedback/self-development-local-proof-preview/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts`
  - `test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts`
  - `test/adapters/project-development-feedback-self-development-workflow-command.test.ts`
  - `test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts`
- **Current fixtures:**
  - `test/fixtures/project-development-feedback/self-development-workflow-command.ts`
- **Public exports:** self-development workflow command policy, input, result, audit, proof boundary flags, validators, parsers, result builder, default policy, and audit.
- **Package script:** `project-development:self-dev` reads one compact JSON input path and emits deterministic JSON to stdout.
- **v0.100 release-hardening note:** The dogfood test chains prepare, intake, admit, blocked re-evaluate, and helper-injected re-evaluate flows with compact deterministic metadata. It is test coverage only and does not add command modes or proof logic.
- **v1.0-rc1 product-hardening note:** `docs/releases/v1.md`, `examples/self-development-v1/`, `docs/dogfood/v1-self-development-demo.md`, and `test/docs/v1-release-surface.test.ts` publish the release surface and quickstart without changing runtime, proof, command, package script, or contract behavior.
- **v1.0-rc2 product-hardening note:** `reevaluate_proof` keeps blocked behavior when local preview input is missing, keeps injected proof helpers first, and can run local controlled preview when explicit safe `localPreviewInput` is supplied. The local reader is limited to `evidenceBaseDir`, listed relative paths, and max byte policy.
- **v1.0-internal release-closure note:** `docs/releases/v1-internal.md`, `docs/compatibility/project-development/internal-self-development-v1.md`, `docs/dogfood/runs/2026-07-08-v1-internal-first-run.md`, and `test/docs/v1-internal-release.test.ts` close the current self-development workflow for single-maintainer internal use without adding runtime, proof, command, package script, or dependency behavior.
- **Cleanup risk:** High. This surface packages v0.94 through v0.98 behind explicit step modes only. It must not add proof logic, execute an agent, execute commands, patch ledger, write verdict.json, write ledger.json, write proof artifacts, close obligations by command logic, mutate baseline `RunInputs`, validate command output, validate real diffs, or invoke Continuous Integration.
- **Later split direction:** Keep the public command envelope separate from proof-runtime owners; future hardening should preserve compatibility barrels and the single command script while keeping command output metadata outside proof evidence.

## Controlled Scaffold

- **Current files:**
  - `src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.ts`
  - `src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/controlled-scaffold-review-summary-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/controlled-scaffold-metadata-verifier-contracts/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-controlled-active-integration-scaffold.test.ts`
  - `test/contracts/project-development-feedback-controlled-scaffold-contracts.test.ts`
  - `test/contracts/project-development-feedback-controlled-scaffold-metadata-verifier-contracts.test.ts`
  - `test/runtime/project-development-feedback-controlled-scaffold-run.test.ts`
  - `test/policy/project-development-feedback-controlled-scaffold-resume.test.ts`
  - `test/adapters/project-development-feedback-controlled-scaffold-intake.test.ts`
  - `test/adapters/project-development-feedback-controlled-scaffold-dry-run-packet.test.ts`
  - `test/adapters/project-development-feedback-controlled-scaffold-review-summary.test.ts`
- **Public exports:** scaffold contracts, intake validators, runtime run validators, resume validators, dry-run packet validators, review summary validators, metadata verifier validators, parsers, and pure verifier.
- **Cleanup risk:** Medium-high. The metadata verifier is metadata-only and cannot finalize completion.
- **Later split direction:** Keep contracts, runtime run DTOs, policy projection DTOs, adapter packet DTOs, and metadata verifier DTOs separate.

## Source Alignment

- **Current files:**
  - `src/contracts/proof/project-development-feedback/profile-source-alignment-contracts/index.ts`
  - `src/contracts/norm-sources/norm-source-contracts.ts`
  - `norm-sources/software-development-v0/source-pack.json`
  - `norm-sources/software-development-v0/project-development-profile-source-alignment.json`
- **Current tests:**
  - `test/contracts/project-development-profile-source-alignment.test.ts`
  - `test/contracts/software-development-source-pack.test.ts`
  - `test/contracts/norm-source-contracts.test.ts`
- **Public exports:** source alignment proposal validators, parser, link audit, source pack validators, and source pack parser.
- **Cleanup risk:** Medium. Source packs and alignment audits guide profile work but do not satisfy evidence obligations.
- **Later split direction:** Keep source pack contracts under `norm-sources` and alignment contracts under project-development feedback `source-alignment`.

## Harnesses

- **Current files:**
  - `src/contracts/proof/project-development-feedback/exchange-harness.ts`
  - `src/contracts/proof/project-development-feedback/loop-harness.ts`
  - `src/contracts/proof/project-development-feedback/adapter-shell-harness.ts`
  - `src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.ts`
  - `src/contracts/proof/project-development-feedback/active-integration-decision-gate.ts`
  - `src/contracts/proof/project-development-feedback/active-integration-design-proposal/index.ts`
  - `src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.ts`
  - `src/contracts/proof/project-development-feedback/runtime-safety-readiness-gate/index.ts`
- **Current tests:**
  - `test/contracts/project-development-feedback-exchange-harness.test.ts`
  - `test/contracts/project-development-feedback-loop-harness.test.ts`
  - `test/contracts/project-development-feedback-adapter-shell-harness.test.ts`
  - `test/contracts/project-development-feedback-self-development-dogfood-scenario.test.ts`
  - `test/contracts/project-development-feedback-active-integration-decision-gate.test.ts`
  - `test/contracts/project-development-feedback-active-integration-design-proposal.test.ts`
  - `test/contracts/project-development-feedback-active-integration-replay-harness.test.ts`
  - `test/contracts/project-development-feedback-runtime-safety-readiness-gate.test.ts`
- **Public exports:** exchange and loop harness runners, adapter shell runner, dogfood scenario runners, decision gate runner, design proposal builder, replay harness runner, and runtime safety readiness gate runner.
- **Cleanup risk:** Medium. Harness outputs are deterministic metadata and must not be mistaken for production execution.
- **Later split direction:** Group deterministic harness contracts under `harnesses/exchange`, `harnesses/loop`, `harnesses/adapter-shell`, `harnesses/dogfood`, and `harnesses/replay`.

## Shared Metadata

- **Current files:**
  - `src/contracts/proof/host-feedback-contracts.ts`
  - `src/contracts/proof/project-development-feedback-profile-contracts.ts`
  - `src/contracts/proof/project-development-feedback/adapter-boundary-contracts.ts`
  - `src/contracts/proof/project-development-feedback/context-budget-policy-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/context-budget-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/packet-builder.ts`
  - `src/contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.ts`
  - `src/contracts/proof/project-development-feedback/host-resume-protocol-contracts/index.ts`
- **Current tests:**
  - `test/contracts/host-feedback-contracts.test.ts`
  - `test/contracts/project-development-feedback-profile.test.ts`
  - `test/contracts/project-development-feedback-adapter-boundary-contracts.test.ts`
  - `test/contracts/project-development-feedback-context-budget-contracts.test.ts`
  - `test/contracts/project-development-feedback-packet-builder.test.ts`
  - `test/contracts/project-development-feedback-host-adapter-invocation-contracts.test.ts`
  - `test/contracts/project-development-feedback-host-resume-protocol-contracts.test.ts`
- **Public exports:** host feedback packet contracts, feedback profile validators, adapter boundary validators, context budget packet validators and builders, packet builder, host adapter invocation validators, and host resume metadata validators, parsers, projection, and audits.
- **Cleanup risk:** Medium. These shared contracts are imported by many bounded areas, so path churn can ripple widely.
- **Later split direction:** Keep shared contracts small and stable; only split after feature-specific areas stop depending on root-level shared files directly.

## Cleanup Compatibility Rules

- Old module paths remain valid.
- The domain barrel re-exports existing project-development feedback contract surfaces.
- `src/contracts/index.ts` remains a compatibility surface.
- The split modules keep validator, parser, builder, and audit behavior unchanged.
- Stage 2 places exported types in `types.ts`, stable constants in `constants.ts`, parse functions in `parsers.ts`, builder functions in `builders.ts`, audit functions in `audits.ts`, and validation logic plus shared field helpers in `validators.ts`.
- Stage 3 keeps the v0.86 and v0.92 adapter `index.ts` files as old public entries while their input, observed metadata, stages, repairs, blocked reasons, and result assembly internals live in focused sibling files.
- No package script, dependency, artifact name, proof truth surface, JSON shape, or proof semantic changes are part of this cleanup.
