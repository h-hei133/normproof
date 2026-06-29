# v0.30 Goal: Task IR and Artifact Requirement Compiler

This milestone starts the executable front half of the Norm Engineering Runtime.

It must build on the accepted Gate Engine v0.29.1.
It must keep the Norm-Proof Kernel as the owner of proof semantics.

Core outcome:

NormProof can build a compact Task IR and compile artifact requirements from existing task metadata and norm profile obligations.
Task IR and artifact requirements are runtime planning artifacts.
They are not proof sources.
They do not decide terminal truth.

Pre-work: GateResult compact text guard

Before adding Task IR work, harden GateResult text safety.

Add a small deterministic guard for compact gate text.

It must apply to:

- GateResult.description
- GateResult.reason
- GateResult.source.detail when present

Rules:

- keep compact text short
- reject or cap overly long text
- do not copy raw evidence body
- do not copy raw command output
- do not copy raw diff body
- do not copy host final answer body
- do not copy report body
- do not copy context bundle body
- preserve short controlled reasons used by current tests

Add tests proving long or unsafe text cannot appear in GateResult.

Required work:

1. Add Task IR contract.

Create a focused contract module for Task IR.

Task IR must include:

- task id
- domain
- mode
- risk level
- mutation allowance
- norm profile id
- required evidence ids
- required artifact ids
- required gate ids
- human review requirement
- non-goals
- compact source metadata

Task IR must not include:

- raw task body beyond compact task id or compact labels
- raw evidence body
- raw command output
- report body
- host final answer body
- adapter-local state

2. Add deterministic Task IR builder.

Create a focused engine module that builds Task IR from compact inputs.

Rules:

- no model classifier
- no natural language classification
- no external calls
- no file system scan
- no host tool call
- no raw evidence loading
- no change to RunInputs
- no change to terminal verdict behavior

The builder may use existing manifest-like metadata, norm profile id, task mode, mutation allowance, and compact evidence ids.

3. Add Artifact Requirement contract and compiler.

Create a focused contract or engine type for artifact requirements.

Each artifact requirement must include:

- artifact id
- kind
- required evidence id
- required authority
- related gate ids
- related obligation ids
- status
- reason

Supported statuses:

- required
- present
- missing
- invalid

Compiler rules:

- derive artifact requirements from compact Task IR and existing norm profile obligation metadata
- treat required evidence ids as artifact ids for v0.30 unless a stricter mapping already exists
- present evidence pointer means present
- missing or present false evidence pointer means missing
- invalid is allowed only for compact validation failure metadata
- artifact requirements are not proof sources
- artifact requirements do not close obligations

4. Keep Gate Engine separate.

Gate Engine evaluates gates.
Task IR builder builds task structure.
Artifact Requirement Compiler derives required artifact diagnostics.
Proof kernel still derives verdict.

Do not merge these layers.

5. Tests required.

Add focused tests proving:

- GateResult compact text guard caps or rejects long description
- GateResult compact text guard caps or rejects long reason
- GateResult compact text guard caps or rejects long source detail
- GateResult compact text guard excludes raw content sentinels
- Task IR builds from compact metadata
- Task IR includes required evidence ids
- Task IR includes required artifact ids
- Task IR includes required gate ids
- Task IR preserves mutation allowance
- Task IR preserves norm profile id
- Task IR does not contain raw evidence body
- Task IR does not contain RunInputs fields as embedded state
- Artifact Requirement Compiler marks present evidence as present
- Artifact Requirement Compiler marks missing evidence as missing
- Artifact Requirement Compiler preserves required authority
- Artifact Requirement Compiler links related obligation ids
- Artifact Requirement Compiler output remains metadata-only
- Task IR and artifact requirements do not change terminal verdict

6. Preserve boundaries.

Do not change:

- RunInputs
- sidecar input contract
- sidecar output contract
- verdict semantics
- proof ledger semantics
- closure rule semantics
- norm pack semantics
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark artifacts

7. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts
- src/engine
- test/contracts
- test/engine
- README.md only if a short current-behavior note is needed
- docs/architecture/NER_ARCHITECTURE.md only if a short current-behavior note is needed

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter work.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

8. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.30 Task IR and Artifact Requirement Compiler.
