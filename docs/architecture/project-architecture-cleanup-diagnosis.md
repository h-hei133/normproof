# Project Architecture Cleanup Diagnosis

This report diagnoses the current NormProof architecture from the present repository layout, public documentation, package scripts, contract surfaces, adapter surfaces, and focused tests. It is a planning artifact only. It does not authorize source moves, package script changes, proof semantic changes, proof binding, ledger writing, obligation closure, or a production active runtime loop.

NormProof's current architecture is already layered around contracts, core proof logic, engine execution, runtime orchestration, policy decisions, adapters, manifests, and tests. The current tree also already includes a project-development feedback domain barrel, several split contract modules, and split adapter internals for the minimal feedback loop and guarded loop entry. The recommended cleanup is therefore incremental modularization inside the existing ownership model, not broad replacement.

## Current Architecture Diagnosis

1. **Project-development feedback contracts remain the largest architecture pressure point**
   - **Location:** `src/contracts/proof/project-development-feedback`.
   - **Observed facts:** The project-development feedback contract subtree currently has 36 first-level directories, 9 root TypeScript files, and about 27,700 TypeScript lines. Several remaining single-file contract modules exceed 1,000 lines, including `proof-owned-evidence-pointer-handoff-contracts/index.ts`, `evidence-adapter-bridge-plan-contracts/index.ts`, `shadow-ledger-binding-integration-contracts/index.ts`, `proof-owned-binding-approval-gate-contracts/index.ts`, `continuous-integration-status-pointer-policy-contracts/index.ts`, `proof-owned-shadow-binding-record-contracts/index.ts`, `proof-owned-binding-dry-run-contracts/index.ts`, and `read-only-workspace-inventory-adapter-harness/index.ts`.
   - **Harm:** Contract shape, validation, audit, and projection responsibilities are still hard to review independently in the unsplit modules. Small changes risk accidental validator behavior drift because too many helpers live in one local namespace.
   - **Risk level:** High.
   - **Fix direction:** Continue the existing split pattern. Keep public export names stable, but split large contract modules internally into `types.ts`, `constants.ts`, `validators.ts`, `parsers.ts`, `builders.ts`, and `audits.ts`, with each directory retaining an `index.ts` barrel.

2. **The central contract barrel is becoming a public surface bottleneck**
   - **Location:** `src/contracts/index.ts`.
   - **Observed facts:** The central barrel is now about 1,170 lines and exports a very large list of project-development feedback functions and types alongside base, artifact, sidecar, norm-source, and proof contracts. The project-development feedback domain barrel is much smaller and currently acts as the better local entry point.
   - **Harm:** Public API review becomes noisy. Feature additions require touching a global file, increasing conflict risk and making it harder to distinguish stable product contracts from metadata-only feedback contracts.
   - **Risk level:** High.
   - **Fix direction:** Keep `src/contracts/proof/project-development-feedback/index.ts` as the local domain barrel and keep `src/contracts/index.ts` as a compatibility re-export surface. Future code should import from domain barrels unless it intentionally tests the whole public surface.

3. **Remaining adapter hotspots are close to file and metadata observation boundaries**
   - **Location:** `src/adapters/project-development-feedback/selected-evidence-reader-adapter/index.ts`, `src/adapters/project-development-feedback/read-only-workspace-inventory-adapter/index.ts`, `src/adapters/project-development-feedback/controlled-scaffold-review-summary/index.ts`, and `src/adapters/project-development-feedback/guarded-project-development-loop-entry/observed-metadata.ts`.
   - **Observed facts:** The minimal feedback loop and guarded loop entry are already split internally. The remaining largest adapter file is `selected-evidence-reader-adapter/index.ts` at about 670 lines, with path containment, inventory matching, selected-read status assembly, byte counts, and hash metadata in one adapter module.
   - **Harm:** These adapters sit near real file observation and metadata handoff. If they keep growing, it becomes harder to review which code reads external state, which code only projects metadata, and which code must stay out of proof evidence binding.
   - **Risk level:** High.
   - **Fix direction:** Keep adapter behavior unchanged while extracting local helpers such as `input.ts`, `path-policy.ts`, `inventory-match.ts`, `hashing.ts`, `result.ts`, or `summary.ts` where a module has a clear single responsibility. Entry `index.ts` files should stay thin adapter orchestrators.

4. **Tests mirror capability chronology more than stable source ownership**
   - **Location:** `test/contracts` and `test/adapters`.
   - **Observed facts:** There are 43 top-level project-development feedback contract test files directly under `test/contracts`, plus 15 project-development feedback adapter test files directly under `test/adapters`.
   - **Harm:** The test root has become a chronology-like list of capability names. It is harder to find all tests for observation, evidence handoff, binding readiness, guarded loop entry, or controlled scaffold metadata as one area.
   - **Risk level:** Medium-high.
   - **Fix direction:** After source grouping is stable, mirror the same feature subdirectories under `test/contracts/project-development-feedback` and `test/adapters/project-development-feedback`, while keeping current test names and assertions intact during migration.

5. **Package scripts expose adapters directly instead of stable command wrappers**
   - **Location:** `package.json`.
   - **Observed facts:** Scripts point straight to adapter files, for example `sidecar:run`, `run:init`, `capture:before`, `capture:after`, `verify`, and `project-development:guarded-loop`.
   - **Harm:** Internal file moves can become script changes, even when public behavior is unchanged. This increases migration risk for layout cleanup.
   - **Risk level:** Medium.
   - **Fix direction:** In a later approved cleanup, add stable command entry modules under a small `src/cli` or `src/commands` layer that delegates to adapters. Do not change scripts in the diagnosis step.

6. **Runtime, adapter, and policy boundaries are protected but not visualized**
   - **Location:** `test/core/architecture-boundaries.test.ts`, `STRUCTURE.md`.
   - **Observed facts:** The boundary test enforces forbidden imports across contracts, core, engine, manifest, runtime, policy, adapters, and utils. It also protects controlled scaffold structure locks.
   - **Harm:** The rules exist as tests and prose, but there is no generated dependency graph or ownership matrix that can be inspected before a refactor. Reviewers must infer dependency health from code and test failures.
   - **Risk level:** Medium.
   - **Fix direction:** Add a lightweight dependency visualization step using existing TypeScript and shell tooling first. Consider a small architecture-check tool only after the current tests prove insufficient.

7. **Configuration and run policy are spread across manifests, package scripts, adapters, and docs**
   - **Location:** `package.json`, `src/manifest`, `src/adapters/pi-shadow`, `src/runtime/check-run.ts`, README workflow sections.
   - **Observed facts:** Manifest parsing is well-owned by `src/manifest`, while scripts and adapter CLIs still carry command behavior and run setup details.
   - **Harm:** New command surfaces can accidentally embed configuration rules in adapter code instead of manifest or contract-owned parsing.
   - **Risk level:** Medium.
   - **Fix direction:** Keep manifest parsing in `src/manifest`, move command argument parsing behind stable command wrappers later, and document a single configuration precedence map.

8. **Documentation locks are strong but partially duplicate capability maps**
   - **Location:** `README.md`, `STRUCTURE.md`, `docs/architecture/current-implementation-system-map.md`, `docs/architecture/project-development-feedback-capability-map.md`, focused doc tests.
   - **Observed facts:** Current docs deliberately repeat proof boundaries, metadata exclusions, benchmark totals, and not-implemented capabilities.
   - **Harm:** Repeated facts reduce false-success risk, but they create synchronization work and can make small wording changes fail multiple guards.
   - **Risk level:** Medium.
   - **Fix direction:** Keep the existing docs as authoritative locks, but add a short generated or manually maintained architecture index that points to the owner of each repeated fact instead of expanding more duplicate tables.

## Recommended New Architecture

Recommended style: **Clean Architecture with Ports and Adapters, using DDD-style bounded modules for project-development feedback**.

This fits NormProof because proof truth must remain owned by inner layers, while adapters can observe external state without deciding terminal truth. Clean Architecture keeps `contracts`, `core`, and `engine` stable. Ports and Adapters matches the current sidecar, pi-shadow, virtual-host, and project-development feedback adapter model. DDD-style bounded modules are useful specifically for project-development feedback because that area now has many domain concepts: observation, handoff, binding readiness, shadow binding, guarded entry, controlled scaffold, source alignment, and context budget.

Recommended directory target:

```text
src/
  contracts/
    index.ts
    base/
    artifacts/
    sidecar/
    norm-sources/
    proof/
      index.ts
      claims/
      gates/
      task-ir/
      project-development-feedback/
        index.ts
        shared/
        profile/
        context/
        observation/
        evidence-handoff/
        binding-readiness/
        shadow-binding/
        guarded-entry/
        agent-work/
        admission/
        controlled-scaffold/
        source-alignment/
        harnesses/
  core/
    proof/
    evidence/
    ledger/
    verdict/
  engine/
    proof/
    gates/
    task/
    artifacts/
    audit/
    evaluation/
    advisory/
  runtime/
    sidecar/
    check-run/
    context/
    project-development-feedback/
  policy/
    enforcement/
    repair/
    project-development-feedback/
  adapters/
    pi-shadow/
    sidecar-file/
    virtual-host/
    project-development-feedback/
      observation/
      selected-reading/
      feedback-loop/
      guarded-entry/
      agent-work/
      admission/
      controlled-scaffold/
      shadow-output/
  manifest/
  utils/
test/
  contracts/
    project-development-feedback/
      observation/
      evidence-handoff/
      binding-readiness/
      shadow-binding/
      guarded-entry/
      controlled-scaffold/
      admission/
  adapters/
    project-development-feedback/
      observation/
      selected-reading/
      feedback-loop/
      guarded-entry/
      controlled-scaffold/
      shadow-output/
  core/
  engine/
  runtime/
  policy/
  manifest/
  benchmark/
  fixtures/
```

Module responsibilities:

- `src/contracts`: DTO shapes, validators, parsers, artifact constants, compatibility defaults, and public contract exports. No runtime, adapter, core, or policy imports.
- `src/core`: host-agnostic proof state, evidence registry, evidence binding, proof gaps, ledger construction, verdict aggregation, and open-obligation summaries.
- `src/engine`: compiled obligations, closure evaluation, gates, Task IR, artifact requirement compilation, review result builders, audit replay, benchmark metrics, and advisory proposal builders.
- `src/runtime`: orchestration that composes contracts, core, engine, manifest, policy, and utilities to produce proof artifacts and bounded projections.
- `src/policy`: enforcement, repair decisions, and project-development feedback resume or readiness policy projections.
- `src/adapters`: filesystem, process, host, run-directory, public command, and external-state glue. Adapters may gather inputs and write files but must not decide terminal proof truth.
- `src/manifest`: task manifest and norm profile loading.
- `src/utils`: narrow helpers with no product semantics.
- `test`: executable contracts and regression protection that mirror stable source ownership after migration.

The proof truth surfaces remain unchanged: `verdict.json` and `ledger.json` are proof truth; report, trace, context bundle, sidecar result, feedback metadata, source packs, alignment metadata, and scaffold metadata remain non-proof projections or metadata.

## Detailed Refactor Suggestions

### Domain Model And Business Logic Organization

- Keep `RunInputs` frozen to `runId`, `taskText`, `taskAllowsMutation`, and `evidences`.
- Keep proof semantics in `src/core` and `src/engine/proof`.
- Split project-development feedback contracts by bounded subdomain:
  - `observation`: host observation intake, workspace observation design, inventory metadata.
  - `evidence-handoff`: bridge plan, pointer descriptors, handoff bundles.
  - `binding-readiness`: candidate classification, dry-run, approval gate.
  - `shadow-binding`: shadow records, shadow ledger preview, sidecar shadow artifact metadata.
  - `guarded-entry`: guarded loop entry and guarded command entry DTOs.
  - `agent-work`: runtime admission envelope, agent work packet, prompt projection, agent result intake, and post-work reconciliation DTOs.
  - `admission`: proof-owned evidence admission set metadata for later controlled proof re-evaluation input.
  - `controlled-scaffold`: scaffold, intake, runtime-run, resume, metadata verifier, dry-run packet, review summary.
  - `source-alignment`: profile source alignment and link audit.
- Inside each bounded subdomain, separate pure type declarations from validation, parsing, building, and audit functions.

### Controller And API Boundaries

- Treat current adapter CLI files as controllers.
- Later, introduce stable command wrappers that call adapter-owned functions without moving proof logic into command entry files.
- Keep public sidecar file-run behavior under the existing sidecar contract. Do not change artifact names or command output semantics.
- Prefer domain barrels for internal imports, but keep `src/contracts/index.ts` as a compatibility public surface.

### Data Access Abstraction

- Keep file access in adapters and explicit runtime readers.
- Preserve containment checks for sidecar evidence paths.
- Keep evidence content lazy, scoped, and error-preserving.
- Do not let metadata readers become proof evidence readers.
- For future project-development feedback adapters, define ports for:
  - workspace inventory metadata;
  - selected evidence reading;
  - command observation;
  - diff observation;
  - Continuous Integration status observation.
- These ports should return compact metadata until a future approved proof-owned rule changes the proof path.

### Dependency Injection And Inversion Of Control

- Prefer explicit function parameters over a container.
- Pass filesystem readers, command runners, clocks, and output writers as small interfaces when needed.
- Keep dependency direction inward: adapters depend on runtime/contracts/utilities, runtime composes core/engine/policy/manifest, core does not depend on runtime or adapters.
- Avoid framework-level dependency injection. The current project does not need a large inversion-of-control library.

### Configuration Management

- Keep task configuration in `task.json` and manifest parsing under `src/manifest`.
- Keep package scripts as public convenience commands until a later command-wrapper migration is approved.
- Document precedence in one place: command flags, manifest fields, then legacy defaults.
- Do not encode proof behavior in environment variables.

### Logging

- Keep `src/utils/event-logger.ts` as a small utility.
- Keep traces bounded and structured.
- Never log raw evidence content, command output bodies, report bodies, host final answer bodies, secrets, tokens, or large arbitrary strings.
- Prefer event names, ids, status codes, and byte counts.

### Exceptions And Errors

- Preserve contract validators that return explicit messages.
- Preserve evidence read failure causes: missing, unreadable, denied, oversized, invalid, or stale.
- Avoid converting failed content reads into empty strings.
- Prefer typed result objects for public command errors and proof gaps.

### Validation

- Keep validation at contract boundaries and artifact write boundaries.
- Keep unknown-field rejection for public input and compact context contracts.
- Split large validators into field-level helpers only after test coverage pins current error behavior.
- Continue rejecting raw-content carrier fields in compact metadata outputs.

### Transactions

- NormProof currently writes deterministic artifacts rather than database transactions.
- Treat artifact writes as an output unit: validate object shape, write JSON/text, validate public artifact map, then expose result.
- If multi-file atomicity is needed later, add temp-file plus rename behavior in adapters or runtime artifact writers, not in core proof logic.

### Audit

- Keep `ledger.json` as proof accounting.
- Keep `norm-review-result.json`, feedback proposals, source alignment audits, and scaffold verifier results as audit or metadata surfaces, not proof evidence.
- Add an architecture audit document or generated report for dependency graph review before source moves.

### Test Directory Structure

- Preserve existing tests during Phase 1.
- After source grouping stabilizes, move project-development feedback tests under mirrored subdirectories.
- Keep focused doc tests for `current-implementation-system-map.md` and `project-development-feedback-capability-map.md`.
- Keep benchmark totals unchanged and do not regenerate fixtures as part of architecture cleanup.

### Build And Continuous Integration / Continuous Delivery Scripts

- Keep `npm run typecheck`, `npm test`, `npm run benchmark:run`, and `npm run benchmark:cross-domain` as release-quality gates.
- For cleanup-specific gates, also run focused architecture/doc tests and `git diff --check`.
- Do not add package scripts during diagnosis.
- In a later approved phase, consider a script that runs boundary tests plus dependency graph checks, using existing TypeScript/Vitest first.

## Migration Roadmap

### Phase 1: Low-risk inventory and internal module seams

- **Scope:** 1 to 2 weeks. No behavior changes. No public artifact changes. No package script changes.
- **Tasks:**
  - Create an architecture inventory for project-development feedback modules, exports, tests, and direct import paths.
  - Refresh docs that map existing project-development feedback subdomains to current files.
  - Identify 3 to 5 remaining largest contract modules and propose internal splits without moving code yet.
  - Add optional focused structure tests only if they lock current boundaries without forcing file moves.
- **Benefits:** Reduces uncertainty before refactor. Establishes a shared map for reviewers.
- **Risk control:** Keep all code in place. Avoid import changes. Use tests only as observational locks.
- **Verification commands:**
  - `npm run typecheck`
  - `npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`
  - `git diff --check`

### Phase 2: Contract subdomain modularization

- **Scope:** Split the remaining large project-development feedback contract modules internally while preserving public exports and validator behavior. The current tree already has a project-development feedback module map, a domain barrel, and split modules for selected candidate, guarded loop entry, guarded command entry, runtime admission envelope, agent work packet, agent result intake, and evidence admission set surfaces.
- **Tasks:**
  - Choose one bounded subdomain at a time, starting with the largest unsplit files in evidence handoff, shadow binding, binding readiness, and readiness policies.
  - Split `index.ts` into `types.ts`, `constants.ts`, `validators.ts`, `parsers.ts`, `builders.ts`, and `audits.ts` only where those responsibilities currently coexist.
  - Keep existing `index.ts` files as re-export barrels.
  - Update tests only for import paths if needed; do not weaken assertions.
  - Compare generated public export list before and after each split.
- **Benefits:** Smaller files, clearer ownership, safer validator review, less conflict in the central barrel.
- **Risk control:** One subdomain per change. Run the full test suite after each group. Do not change JSON shapes, artifact names, error semantics, benchmark expectations, or proof boundaries.
- **Verification commands:**
  - `npm run typecheck`
  - `npm test`
  - `npm run benchmark:run`
  - `npm run benchmark:cross-domain`
  - `git diff --check`

### Phase 3: Adapter and test mirror cleanup

- **Scope:** Thin adapter entry files and mirror tests to stable source ownership.
- **Tasks:**
  - Continue adapter cleanup where files remain large or IO-adjacent, starting with selected evidence reading and controlled scaffold summary packaging.
  - Keep the already split minimal feedback loop and guarded loop entry adapter internals as the pattern for future adapter modules.
  - Group project-development feedback adapter tests under mirrored subdirectories.
  - Introduce command-wrapper modules only if approved, then update package scripts in a separate change.
  - Add dependency graph documentation or a small architecture audit command if existing tests are not enough.
- **Benefits:** Easier adapter review, lower future expansion risk, clearer distinction between external-state observation and proof truth.
- **Risk control:** Keep script changes separate. Keep adapter output snapshots and contract validators unchanged. Run benchmarks and inspect benchmark fixture residue before final diff checks.
- **Verification commands:**
  - `npm run typecheck`
  - `npm test`
  - `npm run benchmark:run`
  - `npm run benchmark:cross-domain`
  - `git diff --check`
  - `git diff --cached --check`

## Key Refactor Examples

### Example 1: Evidence handoff contract module split

Current shape:

```text
src/contracts/proof/project-development-feedback/
  proof-owned-evidence-pointer-handoff-contracts/
    index.ts
  evidence-adapter-bridge-plan-contracts/
    index.ts
```

Recommended shape:

```text
src/contracts/proof/project-development-feedback/
  evidence-handoff/
    pointer-handoff/
      index.ts
      types.ts
      constants.ts
      validators.ts
      parsers.ts
      builders.ts
      audits.ts
    bridge-plan/
      index.ts
      types.ts
      constants.ts
      validators.ts
      parsers.ts
      builders.ts
      audits.ts
```

Organization example:

```ts
// index.ts
export * from "./types.js";
export * from "./constants.js";
export * from "./validators.js";
export * from "./parsers.js";
export * from "./builders.js";
export * from "./audits.js";
```

The old import path can remain as a compatibility barrel during migration:

```ts
export * from "../evidence-handoff/pointer-handoff/index.js";
```

### Example 2: Guarded adapter entry split

Current transitional shape:

```text
src/adapters/project-development-feedback/
  guarded-project-development-loop-entry/
    index.ts
    input.ts
    observed-metadata.ts
    stages.ts
    repairs.ts
    blocked-reasons.ts
    result.ts
```

Recommended stable bounded shape:

```text
src/adapters/project-development-feedback/
  guarded-entry/
    loop-entry/
      index.ts
      input.ts
      stages.ts
      repairs.ts
      audit.ts
      result.ts
```

Organization example:

```ts
// index.ts
export { runGuardedProjectDevelopmentLoopEntry } from "./result.js";
export type {
  GuardedProjectDevelopmentLoopEntryInput,
  GuardedProjectDevelopmentLoopEntryOutput
} from "./types.js";
```

The entry module should stay a thin adapter orchestrator. Stage modules should still return metadata only and must not bind proof evidence, write ledger entries, or close obligations.

### Example 3: Test mirror grouping

Current shape:

```text
test/contracts/
  project-development-feedback-proof-owned-evidence-binding-candidate-contracts.test.ts
  project-development-feedback-proof-owned-binding-dry-run-contracts.test.ts
  project-development-feedback-proof-owned-binding-approval-gate-contracts.test.ts
```

Recommended shape:

```text
test/contracts/project-development-feedback/
  binding-readiness/
    evidence-binding-candidate.test.ts
    binding-dry-run.test.ts
    binding-approval-gate.test.ts
```

This should happen only after source grouping is stable. Test assertions should remain behavior-equivalent and should continue checking that metadata cannot become proof evidence.

## Best Practices And Tooling

- **Naming rules:** Use lowercase kebab-case for files and directories. Keep public artifact names unchanged. Prefer short names once directory context carries the domain.
- **Directory rules:** Split a directory when it exceeds the preferred flat count, mixes bounded subdomains, or causes unrelated files to change together. Keep compatibility barrels during migrations.
- **Architecture checks:** Keep `test/core/architecture-boundaries.test.ts` and `test/structure.test.ts` as primary guards. Add dependency graph review with existing `tsc`, `rg`, and small local scripts before considering a new dependency.
- **Dependency injection choice:** Use explicit function parameters and small TypeScript interfaces for clocks, readers, writers, and command runners. Avoid a container library.
- **Code quality:** Preserve strict TypeScript checks, unknown-field validation, compact metadata guards, raw-content exclusion, and explicit validator tests.
- **Test quality:** Keep success and negative tests for every proof behavior and boundary rule. For metadata-only project-development feedback, keep tests that assert no proof evidence binding, no ledger writing, no obligation closure, and no completion finalization.
- **Dependency tooling:** If current tests become insufficient, consider a small dev-only dependency graph checker after proving value with `rg` and TypeScript. Do not add a large framework for architecture checks.
- **Review practice:** Refactor one bounded subdomain per change. Compare public exports and run focused tests before full tests.

## Core Value Summary

- Keeps proof truth in `verdict.json` and `ledger.json` while making metadata-heavy feedback code easier to inspect.
- Reduces risk from large contract files by separating types, validators, parsers, builders, and audits.
- Preserves the existing layered architecture instead of replacing it with a broad replacement.
- Gives project-development feedback a bounded-module structure that matches its current capability chain.
- Makes future adapter expansion safer by keeping external observation separate from terminal proof truth.
- Improves test discoverability by aligning test layout with stable source ownership.
