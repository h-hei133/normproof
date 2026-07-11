# Code Analysis and SARIF Normalization

## Purpose

Code-level norms require more than dependency-graph checks. NormProof can reuse Semgrep for structural code analysis and SARIF for findings interoperability.

These capabilities should be separated:

- Semgrep is a verification engine;
- SARIF is an interchange format;
- NormProof normalization and evidence admission remain internal.

## Semgrep as a Verifier Provider

Semgrep supports custom structural rules across many programming languages.

Potential NormProof self-development rules include:

- adapters must not write proof truth artifacts;
- agent claims must not be passed directly to closure functions;
- shell execution must use controlled argv rather than untrusted command strings;
- path handling must use approved containment helpers;
- verification errors must not be silently converted into passing results;
- runtime records must not include prohibited raw content;
- database queries must use parameterized APIs;
- secret-bearing fields must not be serialized into packets or diagnostics.

## Rule Provenance

Each Semgrep rule should identify:

- NormProof requirement ID;
- rule ID and version;
- language;
- applicability;
- severity;
- expected false-positive limitations;
- repair guidance;
- source rationale.

A passing Semgrep scan should be interpreted only within the scope of enabled rules and supported analysis.

## Analysis Limits

Static analysis has limits:

- some properties require cross-file or runtime context;
- rule coverage may be incomplete;
- generated code may require exclusions;
- no findings does not prove general software security.

The provider's authority ceiling and closure mapping should reflect these limits.

## SARIF

SARIF standardizes static-analysis results.

Reusable concepts include:

- tool driver and version;
- rule metadata;
- invocation;
- result;
- location;
- artifact URI;
- severity or level;
- properties;
- notifications.

NormProof should consume SARIF through a bounded TypeScript parser based on the official JSON Schema rather than importing a platform-specific SDK unnecessarily.

## SARIF Adapter Flow

```text
tool-specific execution
        ↓
SARIF log
        ↓
schema validation
        ↓
supported-field projection
        ↓
path normalization
        ↓
rule-to-requirement mapping
        ↓
NormalizedVerificationResult
```

## Path and Artifact Safety

SARIF may contain absolute paths, URI schemes, code snippets, large message bodies, and embedded artifacts.

The adapter should:

- accept only supported URI forms;
- normalize paths relative to the controlled workspace;
- reject or redact external paths;
- exclude snippets from default normalized records;
- enforce byte and result-count limits;
- store raw logs only through bounded pointers;
- preserve truncation state.

## Rule Mapping

A SARIF rule ID is not automatically a NormProof obligation ID.

```yaml
providerId: semgrep-security-verifier
toolRuleId: normproof.no-adapter-proof-write
requirementId: normproof.proof.adapters_do_not_write_truth
evidenceId: code_analysis_result
```

Unknown tool rules can remain diagnostic findings without closing or failing an obligation unless policy explicitly maps them.

## Invocation Integrity

Validate:

- tool name and version;
- expected command;
- configuration digest;
- successful SARIF generation;
- invocation exit status;
- result completeness;
- checkpoint and workspace revision.

A copied SARIF file without controlled invocation metadata should not receive strong authority.

## Multiple Tools

SARIF allows NormProof to support multiple analyzers behind one normalization boundary while retaining tool identity.

## Learning Outcome

Semgrep provides reusable code-level analysis. SARIF provides reusable result interoperability. NormProof still decides which findings matter, what authority they carry, and how they participate in obligation closure.
