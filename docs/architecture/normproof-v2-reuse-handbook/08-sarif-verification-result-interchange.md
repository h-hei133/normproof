# SARIF Verification Result Interchange

## 1. Purpose

Many software-development analysis tools already produce SARIF, the Static Analysis Results Interchange Format.

Using SARIF can reduce tool-specific parsing for:

- static analysis;
- security findings;
- lint findings;
- code scanning;
- file locations;
- rule metadata;
- severity levels.

NormProof should reuse the format, not the .NET SARIF SDK runtime.

## 2. Correct architectural position

```text
allowlisted verifier execution
        ↓
raw SARIF artifact
        ↓
SARIF adapter validation
        ↓
NormalizedVerifierResult
        ↓
requirement-specific closure evaluation
```

The raw SARIF file is a candidate observation artifact. It is not automatically proof evidence.

## 3. SARIF fields useful to NormProof

Useful data includes:

- tool driver name and version;
- rules;
- result rule IDs;
- messages;
- levels;
- physical locations;
- artifact URIs;
- invocation status;
- execution notifications;
- partial fingerprints;
- result properties.

NormProof should consume only an allowlisted subset and reject or ignore fields that could introduce raw secret-bearing content into compact records.

## 4. Additional NormProof envelope

SARIF does not know the NormProof run or checkpoint. Store a separate envelope.

```ts
type SarifObservationEnvelope = {
  runId: string;
  checkpointId: string;
  workspaceRevision: WorkspaceRevision;
  verificationRecordId: string;
  sarifPointer: string;
  sarifHash: string;
  byteSize: number;
  toolName: string;
  toolVersion: string | null;
  invocationHash: string;
  configHashes: Record<string, string>;
  normalizationVersion: string;
};
```

The SARIF file and envelope must agree on tool identity where the format provides it.

## 5. Path normalization

SARIF artifact locations may contain:

- relative paths;
- absolute paths;
- URI-encoded paths;
- `file:` URIs;
- generated artifact paths;
- paths outside the workspace.

NormProof must:

1. decode safely;
2. normalize separators;
3. resolve against the controlled workspace root;
4. enforce physical containment;
5. classify generated or external paths;
6. avoid following unsafe symlinks;
7. record the normalized path separately.

A finding outside the permitted workspace must not be silently treated as a project finding.

## 6. Stable finding identity

Tool-generated result ordering may vary.

A stable normalized finding ID can hash:

```text
provider ID
rule ID
normalized path
region
message category or stable fingerprint
configuration hash
```

Avoid hashing the entire human-readable message when tools include nondeterministic details.

```ts
type NormalizedFinding = {
  findingId: string;
  ruleId: string;
  level: "error" | "warning" | "note" | "none" | "unknown";
  path: string | null;
  startLine: number | null;
  startColumn: number | null;
  messageSummary: string;
  fingerprints: Record<string, string>;
};
```

## 7. Exit status versus findings

Do not assume:

```text
exit code 0 = no findings
exit code nonzero = findings
```

The verifier provider must define:

- expected tool exit codes;
- whether findings affect exit code;
- whether parse errors use the same code;
- whether baseline-suppressed findings are included;
- whether warnings are blocking.

The normalized result should distinguish:

```text
execution failed
output invalid
valid run with findings
valid run without findings
```

## 8. Rule-to-obligation mapping

SARIF `ruleId` should map through a controlled registry.

Example:

```yaml
provider: semgrep
ruleId: normproof.adapter-writes-proof-truth
mapsTo:
  - architecture_boundary_preserved
  - proof_ownership_preserved
blockingWhen:
  - result.level == "error"
```

A rule ID supplied by an arbitrary SARIF producer must not be trusted to select a closure automatically. The mapping is provider- and configuration-specific.

## 9. Configuration binding

A SARIF result is meaningful only relative to the ruleset that produced it.

Store hashes for:

- Semgrep rule files;
- Spectral ruleset;
- CodeQL query suite;
- tool configuration;
- suppression/baseline files.

Changing the ruleset makes a prior result stale for proof purposes.

## 10. Bounded storage

SARIF can be large. Store:

- the raw file behind a bounded pointer;
- compact normalized findings in process records;
- counts by level and rule;
- truncation status;
- content hash.

If truncation prevents complete analysis, the result cannot support a no-findings conclusion.

## 11. Negative tests

- invalid SARIF version;
- missing runs;
- malformed artifact URI;
- path escaping workspace;
- symlink escape;
- tool identity mismatch;
- config hash mismatch;
- duplicate finding IDs;
- nondeterministic result ordering;
- oversized SARIF;
- truncated no-findings result;
- invocation reports failure while results exist;
- workspace changed after scan;
- foreign checkpoint envelope;
- unregistered rule-to-obligation mapping.

## 12. Reuse decision

Reuse SARIF as a standardized interchange format for compatible verifiers. Keep:

- execution;
- workspace binding;
- freshness;
- path containment;
- configuration binding;
- authority;
- closure;
- proof truth

under NormProof ownership.
