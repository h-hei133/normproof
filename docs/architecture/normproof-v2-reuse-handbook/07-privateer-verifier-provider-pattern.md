# Privateer Verifier Provider Pattern

## 1. Why Privateer is relevant

Privateer is a validation framework with:

- community and private plugins;
- validation of different resource types;
- standardized machine-readable results;
- plugin scaffolding generated from Gemara control catalogs.

NormProof should not embed Privateer's Go runtime during v2. The valuable reuse is its architectural pattern:

```text
machine-readable requirement catalog
→ generated or declared verifier capability
→ resource-specific scan
→ normalized result
```

This pattern aligns with NormProof's goal of converting norms into executable, evidence-backed constraints.

## 2. NormProof-specific provider boundary

A verifier provider must not own obligation closure. It provides controlled observations.

```ts
interface VerifierProvider {
  descriptor: VerifierDescriptor;

  plan(input: VerifierPlanningInput): Promise<VerifierInvocationPlan>;

  execute?(
    plan: VerifierInvocationPlan,
    runtime: ControlledExecutionRuntime
  ): Promise<RawVerifierExecution>;

  normalize(
    execution: RawVerifierExecution
  ): Promise<NormalizedVerifierResult>;
}
```

The optional `execute` method allows two integration modes:

- provider builds a plan and existing NormProof verification runtime executes it;
- trusted in-process provider performs a non-command check through a controlled adapter.

For v2, external command providers should prefer the first mode.

## 3. Provider descriptor

```ts
type VerifierDescriptor = {
  providerId: string;
  providerVersion: string;
  toolName: string;
  supportedRequirementIds: string[];
  supportedEvidenceKinds: string[];
  supportedLanguages: string[];
  resultFormats: string[];
  executionMode: "external-cli" | "in-process-read-only";
  deterministicNormalizationVersion: string;
};
```

A provider's support declaration is not itself proof that a requirement is satisfied. It only states that the provider can produce a relevant observation.

## 4. Invocation plan

```ts
type VerifierInvocationPlan = {
  providerId: string;
  requirementIds: string[];
  checkpointId: string;
  workspaceRevision: WorkspaceRevision;
  argv: string[];
  cwd: string;
  environmentProjection: Record<string, string>;
  configPaths: string[];
  configHashes: Record<string, string>;
  timeoutMs: number;
  stdoutByteLimit: number;
  stderrByteLimit: number;
  expectedResultFormat: string;
};
```

The plan must be validated before process spawn.

No shell-string execution should be needed. Use argv.

## 5. Normalized result

```ts
type NormalizedVerifierResult = {
  providerId: string;
  providerVersion: string;
  toolVersion: string | null;
  checkpointId: string;
  workspaceRevision: WorkspaceRevision;
  invocationHash: string;
  configHashes: Record<string, string>;
  executionStatus:
    | "passed"
    | "findings"
    | "failed"
    | "timed_out"
    | "invalid_output";
  findings: NormalizedFinding[];
  outputPointers: string[];
  normalizationVersion: string;
  resultHash: string;
  isProof: false;
};
```

A closure rule may later use this result as evidence when all required bindings are valid.

## 6. Generated provider scaffolding

Privateer's catalog-to-plugin generation suggests a useful future NormProof capability.

Given an imported requirement:

```text
OSPS-QA-05.02
The repository must not contain unreviewable binary artifacts.
```

A generator could create:

```text
provider descriptor skeleton
fixture input
expected normalized result
required config fields
negative test placeholders
closure mapping placeholder
```

Generation must not fabricate verifier logic. It creates a reviewable scaffold.

## 7. Separation of concerns

### Norm source

Defines the requirement and provenance.

### Provider

Defines how a tool can inspect the relevant resource.

### Verification runtime

Controls command execution, timeout, output limits, and storage.

### Normalizer

Maps tool output to stable NormProof findings.

### Closure rule

Decides whether the normalized observation satisfies an obligation.

### Proof kernel

Derives the terminal verdict and ledger.

This separation prevents a scanner plugin from becoming a proof authority.

## 8. Provider capability selection

Provider selection should be deterministic.

Inputs may include:

- applicable obligation IDs;
- repository languages;
- changed paths;
- manifest allowlist;
- available tool versions;
- project configuration.

Selection output should record why a provider was chosen.

Example:

```json
{
  "obligationId": "architecture_boundary_checked",
  "providerId": "dependency-cruiser",
  "reason": "TypeScript dependency graph changed",
  "configPath": ".dependency-cruiser.cjs"
}
```

## 9. Provider failure semantics

| Failure | NormProof meaning |
| --- | --- |
| Tool missing | blocked or failed according to requirement policy |
| Unsupported version | blocked |
| Timeout | failed verification observation |
| Invalid output | failed |
| Findings reported | requirement-specific evaluation required |
| Exit code nonzero | not automatically equivalent to findings |
| Config hash mismatch | stale/invalid observation |
| Workspace changed during run | stale observation |
| Partial pointer files | fail closed |

Different tools use exit codes differently; normalization must be provider-specific.

## 10. Provider test kit

A common test kit should require:

- descriptor validation;
- deterministic invocation planning;
- no shell interpolation;
- bounded environment projection;
- deterministic normalization;
- valid empty result;
- malformed result rejection;
- timeout classification;
- version mismatch;
- config hash mismatch;
- checkpoint mismatch;
- workspace revision mismatch;
- output truncation behavior;
- no write to proof artifacts;
- stable finding IDs.

## 11. Reuse decision

Reuse Privateer's:

- catalog-to-plugin mental model;
- explicit plugin descriptors;
- standardized output goal;
- generated plugin scaffold idea;
- separation between framework and resource-specific validation.

Implement a TypeScript-native provider contract within existing NormProof ownership boundaries.
