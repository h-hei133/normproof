# v2 Reuse Adoption Sequence

## 1. Principle

The v2 critical path is the completion of the supervisor-to-proof loop. External reuse should reduce work without increasing the number of truth surfaces.

Use two parallel tracks:

```text
Track A — v2 closure
v2.9 → v2.10 → v2.11 → v2.12

Track B — bounded reuse experiments
Codex adapter
Norm-source import
Verifier provider boundary
First verifier integrations
```

Track B must not redefine or delay Track A proof semantics.

## 2. v2.9 — Repair result intake and one reconciliation

### Reuse

- existing v2 `RepairResult` validator;
- existing canonical packet and delivery binding;
- older internal project-development claim/reconciliation semantics;
- current checkpoint, verification, gate, storage, ownership, and recovery helpers.

### Study documents

- `01-reuse-scope-and-proof-boundaries.md`
- `02-internal-reuse-repair-intake-and-reconciliation.md`

### Do not introduce

- a general workflow engine;
- a new evidence format;
- a new proof evaluator;
- automatic next-round repair;
- a new command execution abstraction;
- external norm importer changes in the same implementation slice.

### Completion questions

- Can every accepted result be bound to a sent canonical repair packet?
- Can the runtime independently observe the post-repair workspace?
- Can it build one new gate?
- Can it recover from every durable intermediate state?
- Are all Agent fields still claim-only?

## 3. Codex adapter experiment during v2.9/v2.10

This may proceed as an isolated adapter experiment.

### Reuse

- Codex App Server stdio JSONL transport;
- generated TypeScript/JSON Schema;
- initialization and thread/turn lifecycle;
- structured turn and item notifications.

### Boundaries

- no Codex type imported into core or engine;
- no Codex event admitted as proof;
- canonical NormProof packets stored separately;
- delivery unknown remains unknown;
- adapter fixtures pinned to a Codex version.

### Exit criterion

A deterministic test must show:

```text
canonical repair packet
→ Codex adapter projection
→ App Server request
→ settled send
→ structured repair result candidate
→ NormProof validator
```

without writing proof artifacts.

## 4. v2.10 — Bounded repair loop

### Reuse

- v2.9 single-round operations;
- XState statechart vocabulary and transition-testing discipline;
- current ownership and shutdown semantics.

### Implementation preference

Start with:

```text
pure TypeScript states
pure transition function
explicit effects
durable-state derivation
```

### Required bounds

- maximum rounds;
- maximum elapsed time;
- repeated gate fingerprint;
- no-progress fingerprint;
- human-approval stop;
- blocked/failed stop;
- unknown-delivery quarantine;
- stale-workspace stop.

### Completion questions

- Is every loop state derivable from durable records?
- Can no transition skip checkpoint, verification, or gate?
- Does meaningful progress have a deterministic definition?
- Does restart preserve the same next action?
- Can finalization never occur from a repair-required state?

## 5. v2.11 — Completion claim and proof preview

### Reuse

- existing v2 completion-claim validator;
- existing controlled proof re-evaluation semantics;
- existing proof evaluator;
- existing ledger builder;
- current checkpoint and evidence-admission boundaries.

### Required preview properties

- no final artifact write;
- baseline input unchanged;
- candidate input cloned;
- explicit delta;
- bound checkpoint and workspace revision;
- stale after mutation;
- same evaluator as final proof.

### Completion questions

- Is the completion claim still low-authority metadata?
- Can preview be reproduced from durable inputs?
- Does preview state clearly say it is not final proof?
- Are all candidate pointers proof-owned?
- Can v2.12 independently re-check freshness?

## 6. v2.12 — Final proof

### Reuse

- existing proof kernel;
- existing ledger builder;
- v2.11 candidate preparation;
- current atomic storage patterns;
- current path-containment and pointer-integrity helpers.

### Final sequence

```text
final candidate selected
→ ownership confirmed
→ final checkpoint/freshness confirmed
→ final evidence admission confirmed
→ proof evaluation
→ ledger derivation
→ atomic publication
→ final proof summary
```

### Completion questions

- Are `verdict.json` and `ledger.json` produced only by proof-owned code?
- Are they derived from the same immutable final snapshot?
- Can partial publication be detected and rejected?
- Is the final summary only a pointer to proof truth?
- Does a workspace mutation after preview force re-evaluation?

## 7. Software norm-source track during v2

### Step 1 — Gemara/OSPS import study

Build a read-only importer experiment outside the proof-critical runtime.

Output:

```text
pinned source metadata
imported stable requirement IDs
source hashes
applicability tags
recommendations
no compiled blocking obligation yet
```

### Step 2 — Tailor a small OSPS subset

Select only requirements relevant to software/project development and currently available evidence.

### Step 3 — Verifier provider contract

Use the Privateer pattern to define a TypeScript-native provider descriptor, invocation plan, and normalized result.

### Step 4 — dependency-cruiser

Enforce NormProof's documented dependency direction.

### Step 5 — Spectral

Validate imported source snapshots, Norm Packs, and protocol/config documents.

### Step 6 — Semgrep

Add code-level proof-ownership and process-boundary rules.

### Step 7 — SARIF adapter

Normalize compatible scanner output through a common interchange path.

## 8. Cross-cutting artifact set

Each reuse integration should maintain:

```text
source-lock metadata
pinned upstream revision
adapter/provider descriptor
schema or format fixture
positive fixture
negative fixture
normalization version
integration tests
boundary tests
```

## 9. Review gate for each reuse

Before merging a reuse integration:

- layer ownership is documented;
- trust classification is documented;
- upstream revision is pinned;
- output and timing are bounded;
- canonical binding is tested;
- stale behavior is tested;
- unknown settlement is tested where relevant;
- no proof artifact writes occur outside proof-owned code;
- provider/adapter removal does not break the proof kernel;
- a real reduction in duplicated implementation is demonstrated.

## 10. Final v2 reuse picture

```text
Codex App Server
    → Agent adapter and structured claims

Internal reconciliation semantics
    → v2.9 repair result comparison

XState modeling discipline
    → v2.10 bounded loop design

Internal controlled proof re-evaluation
    → v2.11 proof preview

Existing proof kernel
    → v2.12 final truth

Gemara + OSPS Baseline
    → machine-readable software norm sources

Privateer pattern
    → verifier provider architecture

dependency-cruiser + Spectral + Semgrep
    → first controlled software verifiers

SARIF
    → normalized scanner result interchange
```

This is the reuse set that contributes to v2 while preserving NormProof's defining separation between Agent claims, controlled observations, and terminal proof truth.
