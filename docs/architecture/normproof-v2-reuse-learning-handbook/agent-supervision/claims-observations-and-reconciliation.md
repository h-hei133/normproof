# Claims, Observations, and Reconciliation

## The Central Supervision Problem

An external agent can report which instructions it completed, which files it changed, which evidence it returned, which checks it believes passed, whether it is blocked, and whether it considers the task complete.

These statements are useful structured claims. They are not independent observations.

NormProof supervision should use a three-part model:

```text
agent claim
+ NormProof-controlled observation
+ deterministic reconciliation
```

## Claim Intake

A claim intake capability should validate:

- contract type and version;
- run identity;
- packet identity;
- checkpoint identity where applicable;
- allowed status values;
- instruction or evidence identifiers;
- absence of prohibited raw or secret carriers;
- binding to a known sent packet.

A repair result can state that repair instructions were applied. A completion claim can state that the agent considers the task complete. Both remain claim-only records.

## Existing NormProof Knowledge to Reuse

NormProof already contains a compatibility implementation that separates:

- structured agent result;
- post-work inventory observation;
- selected evidence read observation;
- reconciliation result;
- reconciliation audit;
- proof-boundary flags.

The reusable semantic rules are more important than the legacy DTO shape:

1. Agent output is claim metadata.
2. Post-work observation is required.
3. Claimed changed paths must match allowed paths and observed workspace state.
4. Claimed evidence returns must match controlled selected reads.
5. Claimed verification success must match controlled verification records.
6. Reconciliation may identify missing observation, blocking conditions, repair needs, or review readiness.
7. Reconciliation does not itself admit proof evidence or close obligations.

## Reconciliation Inputs

A general reconciliation input should include:

```text
source packet
sent delivery record
agent claim
pre-work checkpoint
post-work checkpoint
workspace observations
verification results
current gate inputs
policy and norm references
```

The exact input differs between repair result and completion claim reconciliation, but the authority model is the same.

## Reconciliation Status Model

A useful capability-level model includes:

- `failed` — intake, observation, or reconciliation could not be completed safely;
- `needs_observation` — required controlled observation is missing or incomplete;
- `blocked` — an external condition or scope violation prevents continuation;
- `needs_repair` — observed state does not satisfy the current gate;
- `accepted_for_review` — claims and observations are consistent enough to proceed to controlled evidence admission or proof preview.

`accepted_for_review` is deliberately not `proven`.

## Changed Path Reconciliation

For every claimed changed path, compare:

- normalized path;
- allowed mutation scope;
- prohibited path scope;
- checkpoint changed-file observation;
- physical path containment;
- symlink and repository-root rules;
- whether the file state belongs to the expected workspace revision.

A claim that omits a changed path is not corrected by trusting the claim. The observed checkpoint remains authoritative for workspace mutation.

## Verification Claim Reconciliation

An agent may say that tests passed. NormProof should instead match the claim to:

- an allowlisted command ID;
- a controlled invocation;
- an exit code;
- bounded stdout and stderr pointers;
- output hashes;
- a checkpoint and workspace revision;
- a freshness interval;
- the required verifier or command configuration.

A claim can help explain intent, but only the controlled verification record can support strong evidence.

## Evidence Return Reconciliation

When an agent returns an evidence pointer or artifact claim, validate:

- requested evidence requirement ID;
- claimed artifact identity;
- controlled path normalization;
- observed file identity;
- hash and byte size;
- expected artifact schema;
- checkpoint binding;
- evidence authority candidate.

Reconciliation should produce an admission candidate, not directly mutate proof inputs.

## Repair Reconciliation

For a repair result:

```text
repair packet
→ sent delivery
→ agent repair result
→ new checkpoint
→ required re-verification
→ new gate
→ reconciliation record
```

The new gate is based on real observed state, not on `status: applied`.

## Completion Reconciliation

For a completion claim:

```text
completion claim
→ final-candidate checkpoint
→ freshness validation
→ required verification completion
→ evidence admission candidate
→ proof preview
```

The completion claim provides a trigger and explanatory summary. It does not determine the preview result.

## Audit Requirements

A reconciliation audit should confirm:

- all identities match;
- all boundary flags remain non-proof;
- no raw content escaped the allowed boundary;
- no claim-only field was accepted as observation;
- no stale record was used;
- no proof artifact was written;
- deterministic serialization and ordering were preserved.

## Learning Outcome

The reusable lesson is not a particular command name. It is the durable separation:

```text
what the agent says
≠ what NormProof observes
≠ what evidence is admitted
≠ what the proof kernel concludes
```
