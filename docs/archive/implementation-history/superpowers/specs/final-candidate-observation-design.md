# Final Candidate Observation Design

## Purpose

Add a non-proof process boundary between a current CompletionClaim and any later evidence admission. The capability freezes the run norm context before lease acquisition, then performs one final checkpoint, a complete fresh verification pass, a final Gate, and one immutable FinalCandidateObservation.

## Boundaries

Two focused modules own the new behavior:

- `src/runtime/run-norm-context/` resolves, validates, stores, loads, and confirms the immutable run norm context.
- `src/runtime/final-candidate-observation/` validates final candidacy, orchestrates existing runtime capabilities, and stores the final non-proof record.

The Supervisor adapter adds one narrow execution module for `/np observe final`. Existing task, completion, repair-control, command-handler, and durable-projection files receive only the fields or delegation needed to connect these modules.

The capability does not admit evidence, evaluate obligations, close proof gaps, write verdict or ledger artifacts, publish proof artifacts, change CompletionClaim records, or advance repair control.

## Immutable Run Norm Context

Preflight performs the following read-only work before lease acquisition:

1. Parse exact manifest bytes with the existing parser.
2. Select the manifest norm profile or the existing default.
3. Load the profile with the existing loader and hash its exact source bytes.
4. Compile obligations with the existing compiler.
5. Derive verification command mappings with the existing task helper.
6. Build the required final verification command set.
7. Compute fingerprints for compiled obligations, required evidence, and the verification plan.
8. Compute one context identity from the run id, manifest hash, profile identity, and those fingerprints.

The stored context contains the compiled obligation document and exact verification plan, not only their fingerprints. Enforcement policy is kept outside the context identity and does not alter compiled obligation identity.

After lease acquisition, task initialization atomically stores the context or reuses byte-equivalent canonical content. Existing different content is a conflict. Startup loads and confirms the stored context before child spawn. Reattach performs the same validation against current manifest and profile bytes.

## Final Observation Operation

The operation requires live ownership, current task and manifest bindings, a canonical `completion_candidate` state, and exactly one current candidate-bound CompletionClaim.

The runtime operation executes this order:

1. Load and confirm the stored run norm context.
2. Load the current completion candidate and CompletionClaim.
3. Reuse an existing valid observation only when its complete canonical content still binds the same current state and workspace.
4. Create a checkpoint with existing kind `final`; checkpoint creation captures the bounded workspace observation.
5. Execute every command in the frozen verification plan with the existing allowlist and bind every record to the final checkpoint.
6. Build one Gate from that checkpoint and its fresh verification records.
7. Confirm that the workspace, norm context, candidate, claim, task, and manifest stayed unchanged.
8. Store one deterministic FinalCandidateObservation.

A command exit failure is a valid fresh verification record and produces an ineligible final Gate. An inability to execute, load, or validate a required record stops the operation without storing an observation. Verification records from earlier checkpoints cannot be selected by the final Gate.

## FinalCandidateObservation Record

The record binds:

- run id and manifest hash;
- norm context identity;
- CompletionClaim record id;
- repair-control loop id, committed sequence, round storage id, round number, source Gate id, and candidate identity;
- source candidate checkpoint id;
- final checkpoint id and workspace revision;
- ordered final verification record ids;
- final Gate id and status;
- eligibility for later admission;
- deterministic observation fingerprint;
- `proofEvidence: false`;
- `proofTruth: false`;
- `admissionAllowed: false`;
- `proofArtifactsWritten: false`.

The store uses a candidate-bound contained path. It writes the complete record atomically, validates it after writing, reuses exact canonical content, and rejects different content for the same candidate. Missing pairs, unexpected files, invalid fields, tampering, ambiguity, and cross-run content fail closed.

## Durable State

The canonical durable snapshot loads the final observation store once and includes its bounded fingerprint. Snapshot confirmation verifies the same files and content hashes. The durable projection exposes only safe status fields: current observation id, eligibility, final checkpoint id, final Gate id, and final Gate status.

Live refresh and reattach use the same projection builder. The shared mutation finalizer performs the single refresh after the operation. A projection or confirmation failure invalidates durable state and preserves existing quarantine behavior.

## Supervisor Contract

The command model recognizes only `/np observe final` and returns one typed `observe_final` operation. The matching control action calls the dedicated adapter execution module. The command handler consumes only the matching discriminated result and delegates finalization to the shared mutation finalizer. Output contains compact identities and fixed non-proof flags; it never contains command output, claim text, or proof content.

## Failure Behavior

All input, ownership, storage, freshness, and binding errors fail closed. A failed or stale final Gate does not reopen repair control, change a generation, modify the CompletionClaim, admit evidence, or write proof artifacts. There are no retries, polling loops, background execution, or automatic approval.

## Tests

Focused tests cover context identity and restoration, enforcement separation, manifest and profile mismatch, final checkpoint freshness, complete final verification, earlier-checkpoint exclusion, final Gate binding, workspace stability, deterministic reuse, conflict and malformed storage, durable fingerprint confirmation, live and reattach projection equality, typed command parsing, ownership, shared finalization, safe output, and proof-boundary guards.

Completion requires focused tests, typecheck, the full suite, both benchmarks, diff checks, dependency and proof-authority guards, duplicate-capability scans, hidden I/O scans, proof-writer scans, retry and polling scans, and forbidden-content scans.
