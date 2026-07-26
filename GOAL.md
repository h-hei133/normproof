# Publication Preflight Side-Effect Boundary

## Objective

Ensure publication and publication recovery reject incomplete or inapplicable requests before performing child settlement or any other externally visible side effect.

Static request validation must happen before operations that can close child input, send signals, wait for child exit, alter ownership state, mutate publication storage, or place the session into a new recovery state.

## Required behavior

For ordinary publication:

1. Preserve the existing early rejection for an already valid publication and an existing recovery restriction.
2. Before calling any settlement-capable gate, validate all statically available required inputs:
   - configured run root;
   - manifest path;
   - task manifest;
   - task manifest hash;
   - run norm context;
   - command applicability and other side-effect-free request conditions.
3. An incomplete request must return the existing stable reason and must not:
   - close child input;
   - send SIGTERM or SIGKILL;
   - invoke child settlement hooks;
   - mutate ownership;
   - write publication artifacts;
   - alter the session projection.
4. After successful child settlement, revalidate every condition that may have become stale, including ownership, child absence, workspace state, manifest identity, task identity, norm context, and canonical publication inputs.
5. A stale or blocked post-settlement condition must fail closed without entering publication storage with invalid authority.

For publication recovery:

1. Inspect lifecycle state without mutation.
2. For recovery branches requiring reconstructed application inputs, validate those inputs before settlement.
3. Missing recovery inputs must return the existing stable reason and preserve the existing recovery restriction without invoking settlement hooks.
4. Recovery branches that do not require application reconstruction must not be forced through unrelated configuration checks.
5. After settlement, revalidate ownership and reconstructed identities before any recovery mutation or current-record creation.

## Design constraints

Keep pure validation separate from settlement and mutation.

Prefer small, domain-named functions located beside the supervisor publication command flow. Reuse existing ownership, freshness, manifest, canonical-input, settlement, and authority mechanisms. Do not create a generic utility module or duplicate existing validation logic.

Make the distinction explicit between:

- static request validation;
- settlement-capable preflight;
- post-settlement authority and freshness validation;
- publication or recovery mutation.

Do not weaken existing settlement requirements. Do not treat successful static validation as proof that post-settlement state remains current.

Preserve existing public result shapes, stable reason strings, lifecycle classifications, proof authority rules, artifact formats, durability ordering, platform behavior, and fail-closed semantics.

## Tests

Add focused regression coverage proving at least:

1. Ordinary publication with each required configuration input missing performs zero settlement actions and returns the existing reason.
2. Durability recovery with incomplete reconstruction inputs performs zero settlement actions, performs no storage mutation, and preserves recovery restriction.
3. Settlement hooks are invoked only after static validation succeeds.
4. A child or ownership state that changes during settlement is detected by post-settlement validation.
5. Manifest, task, norm context, workspace, or canonical input staleness detected after settlement blocks publication before store mutation.
6. Valid publication and valid recovery still settle the child exactly once and retain current behavior.
7. Recovery branches not requiring reconstructed application inputs remain usable without unrelated configuration.
8. Failure results accurately report whether durable mutation occurred.
9. Existing authority projection, recovery restriction, attachment ownership, publication store, and durability tests continue to pass.

Use explicit spies or event traces to verify ordering. Assertions must distinguish validation, settlement, post-settlement revalidation, and storage mutation rather than relying only on final status.

## Scope control

Do not modify the proof-publication platform backend, artifact schema, proof kernel, ledger construction, lifecycle reason vocabulary, operator documentation, package configuration, or support for additional operating systems.

Do not redesign the entire supervisor gate system. Extract or adjust shared logic only where needed to make the publication command ordering explicit and reusable.

Keep file placement, names, exports, imports, and test organization cohesive with the existing project structure. Avoid broad renames and unrelated cleanup.

## Validation

Run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Review the final diff for:

- settlement occurring before static validation;
- missing post-settlement revalidation;
- duplicated foundational validation;
- accidental session mutation on static rejection;
- widened public or internal authority surfaces;
- changed reason strings or result semantics.
