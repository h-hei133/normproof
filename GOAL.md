Project Milestone: v0.14.2 - Architecture Hardening, Lazy Evidence Access, and Legacy Eradication

1. Version Completion Requirements

- Legacy Input Eradication:
  Completely remove legacy flat evidence fields from the core execution contract. The core must not know field names such as verificationExitCode, verificationOutput, packageScriptsJson, dataAnalysisAssertionsJson, or claimMapJson.
  The old normalizeRunInputs function must be deleted from src/legacy/truth-kernel.ts. Any backward compatibility conversion must live only at the outer boundary, such as test setup or adapter input normalization.

- Evidence Pointer Model:
  Replace eager evidence text injection with a pointer based evidence map.
  The central evidence structure must be shaped around:
  Record<string, EvidencePointer>
  where EvidencePointer contains only lightweight file state:
  id, path, present, byteSize, contentLoaded, and optional hash or modified time.
  Full file text must never be stored in the normal run input object.

- Lazy Evidence Content Access:
  Introduce an async evidence content reader interface and implementation.
  The contract layer may define the type, but filesystem access must stay outside the pure core.
  Core logic may receive a reader capability only when a closure rule explicitly requires text parsing.
  Content loading must be opt in, obligation scoped, and auditable.

- Trace Payload Protection:
  Event logging must never serialize full evidence file contents.
  The run trace must include only lightweight evidence facts such as evidence id, path, present flag, byte size, hash, and obligation binding status.
  Any full text payload inside run-trace.jsonl is a release blocker.

- Domain Neutral Core:
  The truth kernel, verdict aggregation, obligation evaluation, and evidence binding logic must operate on generic evidence keys and evidence pointers.
  Domain meaning belongs to norm packs, closure rules, verifiers, adapters, and test fixtures, not to the core state machine.

2. Development Constraints

- Initial Scan Must Be Metadata Only:
  The adapter initial evidence scan must use directory listing and file stat operations.
  It must not call readFile or otherwise load full content during initial evidence discovery.
  Missing or empty evidence directories must produce an empty evidence map without crashing.

- Content Loading Must Be Explicit:
  readEvidenceContent may be called only from code paths that genuinely need text inspection.
  Examples include checking whether a final answer is non empty, checking whether a final answer mentions a verifier outcome, or parsing a small structured evidence file.
  Presence checks, size checks, and simple existence obligations must not load content.

- Boundary Ownership:
  Adapters own filesystem discovery.
  Contracts own shared types.
  Core owns obligation state, evidence binding, proof gaps, and verdict aggregation.
  Verifiers own semantic parsing and command result interpretation.
  Event logging owns safe serialization.
  No layer may silently promote host text, report text, or model text into terminal proof.

- Backward Compatibility Location:
  If old tests or old fixtures still provide legacy flat inputs, conversion must happen in test helpers or adapter level compatibility wrappers.
  The core and truth kernel must receive only the new evidence pointer map.

- Asynchronous Safety:
  Lazy content reading must be asynchronous.
  If a file disappears between scan time and read time, the reader must return a safe missing state instead of throwing an unhandled error.
  Permission errors, oversized files, invalid encoding, and deleted files must degrade into explicit proof gaps.

3. Project Structure Constraints

- Shared Types:
  Define EvidencePointer, EvidenceMap, EvidenceContentReader, and EvidenceContentResult in the shared contracts area.

- Filesystem Implementation:
  Put the filesystem backed reader implementation outside the pure core.
  The implementation may live in an adapter or evidence IO module.
  The pure core must not import fs, path scanning utilities, or adapter files.

- Legacy Area:
  src/legacy may remain as an entry point compatibility shell, but it must not contain domain specific evidence mappings.
  It must not recreate normalizeRunInputs under a different name.

- No Circular Dependency:
  The engine, adapters, contracts, event logger, and lazy reader must have one way dependency flow.
  Contracts must not import implementation modules.
  Core must not import adapters.
  Adapters may call core, not the reverse.

4. Execution Methodology

- Step 1:
  Define the new evidence pointer types in the shared contract layer.
  Replace the old run input shape with an evidenceMap based shape.

- Step 2:
  Delete normalizeRunInputs from src/legacy/truth-kernel.ts.
  Remove all legacy flat field reads from the core path.
  Update truth kernel logic to query evidenceMap entries and their pointer state.

- Step 3:
  Refactor evidence registry and evidence binding to consume EvidencePointer entries.
  Evidence presence and size must be derived from the pointer map, not from loaded text.

- Step 4:
  Implement the async content reader contract and filesystem backed implementation.
  Apply it only to closure checks that explicitly require content.
  Every call site must state which obligation or closure rule requested the content.

- Step 5:
  Refactor adapter evidence discovery to scan the evidence directory with metadata operations only.
  Populate evidenceMap with id, path, present, byteSize, contentLoaded false, and optional hash or modified time.

- Step 6:
  Harden EventLogger serialization.
  Ensure trace events record only evidence identifiers and lightweight pointer facts.
  Add a guard or sanitizer that rejects or strips content fields before writing run-trace.jsonl.

- Step 7:
  Update all unit and integration fixtures to construct the new evidenceMap shape.
  If compatibility helpers are needed, keep them outside the core.
  Do not weaken assertions to make tests pass.

- Step 8:
  Add focused negative tests:
  core cannot read legacy flat fields;
  initial scan does not read full file contents;
  missing evidence file during lazy read becomes a proof gap;
  trace output contains no full evidence payload;
  large evidence files do not inflate run input memory or trace size.

5. End and Exit Criteria

- Type Strictness:
  npm run typecheck must pass with zero errors.
  The new EvidencePointer and EvidenceMap types must be used consistently.

- Test Integrity:
  npm test must pass with all existing tests.
  All 133 unit and integration tests must remain green or be updated honestly to the new input contract.
  New negative tests for lazy loading and trace protection must pass.

- Core Purity:
  The core path must not contain legacy flat evidence property reads.
  The truth kernel must not contain domain specific evidence field mappings.
  The core must not import filesystem APIs or adapter implementations.

- Metadata Footprint:
  Initial evidence scan must store only metadata.
  contentLoaded must remain false after scan.
  Full content may appear only inside explicit lazy read results and must not be stored back into the long lived run input state.

- Trace Purity:
  Manual or automated inspection must confirm run-trace.jsonl does not contain full evidence text.
  Trace entries may include id, path, present, byteSize, hash, authority, status, and obligation linkage only.

- Not Proven Discipline:
  If lazy content is missing, unreadable, too large, or invalid, the affected obligation must become not_proven or failed with an explicit proof gap.
  The system must not substitute final answer text, report text, or host claims for missing terminal evidence.

- Commit Permission:
  After typecheck passes, tests pass, and trace purity is verified, a local commit is authorized.
  Use a concise commit message that states the v0.14.2 architecture hardening result.

6. Structural Clarity Rules

- Separate metadata from content.
  Metadata is allowed in run state, trace state, ledger state, and event summaries.
  Content is transient and loaded only for a specific semantic check.

- Separate discovery from judgment.
  Adapter discovery only tells the system what evidence pointers exist.
  Core judgment decides whether obligations are satisfied, failed, or not proven.

- Separate compatibility from purity.
  Old input shapes may be converted at the outer boundary, but the core must only see the new shape.

- Separate evidence existence from evidence proof.
  A present file does not automatically prove an obligation.
  It only supplies a pointer that a closure rule may inspect or bind.

7. Risk Mitigation

- Token and Memory Protection:
  Pointer based evidence state prevents large evidence files from entering prompts, traces, run inputs, or long lived memory by default.

- Sensitive Data Protection:
  Trace logs must never contain raw file payloads.
  This reduces accidental leakage through diagnostics and black box logs.

- Race Safety:
  If the host deletes or changes evidence between scan and lazy read, the system must produce a safe proof gap instead of crashing.

- Expansion Safety:
  Adding a new domain must not require adding new fields to RunInputs or new branches in truth-kernel.ts.
  A new domain should add norm pack definitions, verifier logic, evidence files, and fixtures without changing the core evidence input contract.

- Regression Safety:
  Do not use broad rewrites that obscure behavior changes.
  Keep the migration mechanical, typed, and fixture backed.
