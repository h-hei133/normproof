# Internal Semantic Reuse for Completion Claims and Proof Preview

## 1. Target v2 capability

v2.11 introduces:

- controlled completion-claim intake;
- proof preview as a terminal-supervisor result.

A completion claim remains an agent statement. A preview remains a non-terminal evaluation. Neither may publish final proof truth.

## 2. Existing reusable capability

The repository already contains controlled proof re-evaluation for the project-development compatibility flow.

Its important reusable properties are:

- baseline `RunInputs` remain unchanged;
- an explicitly admitted metadata projection can be evaluated separately;
- the same proof evaluator is used for baseline and integrated views;
- the same ledger builder is used;
- the output reports a delta in obligation status;
- no final artifacts are written.

This is a strong foundation for v2.11.

## 3. Completion claim intake

The existing v2 completion-claim validator already requires:

- the correct protocol type and version;
- run binding;
- claim ID;
- summary;
- `isProof: false`;
- `proofEvidence: false`.

The supervisor still needs controlled intake and durable storage.

Recommended binding:

```text
CompletionClaim
→ run
→ active agent session
→ latest accepted reconciliation
→ completion-candidate checkpoint
→ current workspace revision
```

The claim should be rejected or blocked when:

- a repair delivery is unresolved;
- the loop is quarantined;
- the latest gate requires repair;
- the workspace changed after the latest gate;
- required verification is incomplete;
- the claim references another run;
- the claim attempts to carry raw evidence.

## 4. Preview inputs

The preview should use a final-candidate snapshot, not mutable live references.

Input bundle:

```text
canonical task manifest
compiled obligations
candidate checkpoint
candidate workspace revision
accepted verification records
proof-owned evidence candidates
completion claim as low-authority metadata
```

The completion claim may prove only that an agent made a claim. It cannot satisfy task-completion obligations that require stronger evidence.

## 5. Baseline and candidate evaluation

A useful preview contains two evaluations:

### Baseline preview

Evaluate the currently admitted proof inputs without candidate additions produced by the final v2 supervisor reconciliation.

### Candidate preview

Evaluate a cloned input set containing only proof-owned, explicitly admissible candidate pointers.

Then derive a delta:

- newly satisfied obligations;
- newly failed obligations;
- obligations still open;
- newly resolved proof gaps;
- remaining proof gaps;
- candidate verdict status.

The preview must not mutate stored baseline input.

## 6. Preview record

A conceptual result:

```ts
type ProofPreviewRecord = {
  runId: string;
  previewId: string;
  completionClaimId: string;
  checkpointId: string;
  workspaceRevision: WorkspaceRevision;
  baselineVerdictStatus: string;
  candidateVerdictStatus: string;
  newlySatisfiedObligationIds: string[];
  remainingBlockingObligationIds: string[];
  remainingProofGapIds: string[];
  finalProofReady: boolean;
  noArtifactWrite: true;
  isFinalProof: false;
  verdictPathWritten: false;
  ledgerPathWritten: false;
  createdAt: string;
};
```

`finalProofReady` means only that the controlled preview found no known blocking problem under the candidate snapshot. v2.12 must still perform final freshness checks and final publication.

## 7. Freshness

The preview must be bound to a checkpoint and workspace revision.

If the workspace changes:

```text
preview becomes stale
```

A stale preview cannot be used as the input to final publication without a new final checkpoint and evaluation.

The preview record should include the hashes needed to detect:

- task manifest changes;
- Norm Pack changes;
- candidate evidence changes;
- verification-record changes;
- workspace changes.

## 8. Evidence admission boundary

The preview should consume only evidence that has passed a proof-owned admission decision.

Examples:

- a verification record produced by the allowlisted runner;
- a checkpoint observation produced by the workspace adapter;
- a selected evidence pointer validated by a closure rule.

Not admissible directly:

- an Agent statement that tests passed;
- a Codex command item;
- a pasted terminal summary;
- an unbound SARIF file;
- an external report with unknown invocation or workspace revision.

## 9. v2.12 handoff

The preview should create a finalization candidate, not publish proof.

v2.12 then performs:

1. final ownership check;
2. final checkpoint or final checkpoint confirmation;
3. final workspace freshness check;
4. final evidence-admission validation;
5. proof evaluation;
6. ledger construction;
7. atomic publication of `verdict.json` and `ledger.json`;
8. final proof summary.

The proof evaluator and ledger builder used in preview and final proof must be the same implementations. Different evaluators would create semantic drift.

## 10. Required tests

- completion claim while repair is still required;
- completion claim after unknown delivery;
- claim with proof flags set true;
- claim for another run;
- preview leaves baseline inputs unchanged;
- preview writes no final artifacts;
- candidate pointer accepted only after admission;
- candidate pointer hash mismatch;
- preview stale after workspace mutation;
- Norm Pack changed after preview;
- final proof cannot reuse stale preview;
- baseline and candidate use the same evaluator;
- ledger preview uses candidate inputs;
- preview cannot close obligations by claim summary text.

The key reuse lesson is:

> v2.11 should expose the existing proof engine through a controlled preview boundary, not create a second, weaker definition of completion.
