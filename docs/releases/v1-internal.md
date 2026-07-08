# NormProof v1.0 Internal Release

Status: v1.0 internal release

Audience: single-maintainer internal use

Public command: `project-development:self-dev`

Internal command surface: `ProjectDevelopmentSelfDevelopmentWorkflowCommand` v0.99

## Supported Workflow

The supported internal workflow is:

1. `prepare_agent_work`
2. external agent work outside NormProof
3. `intake_agent_result`
4. `admit_evidence`
5. `reevaluate_proof` with explicit `localPreviewInput`

NormProof v1.0-internal is an agent-assisted self-development proof workflow bridge for single-maintainer internal use. It prepares agent work packets, accepts structured agent results, reconciles post-work observation metadata, admits selected evidence pointers for controlled preview input, and runs controlled proof preview through existing proof runtime paths.

## Truth And Metadata Boundaries

Proof truth surfaces: `verdict.json` and `ledger.json`

Self-development command output is metadata.

Controlled preview output is metadata.

Admission does not make evidence proof.

Only the existing proof runtime can determine proof effect.

The first real dogfood run is required before future feature work.

## Release Limits

This is not a general product release.

This is not an autonomous agent runner.

This is not a command executor.

This is not a proof artifact writer.

v1.0-internal closes the current v1 workflow for internal use. It does not add command modes, dependencies, package scripts, runtime behavior, proof behavior, command behavior, proof artifact names, proof artifact writes, ledger patches, or obligation closure by command logic.
