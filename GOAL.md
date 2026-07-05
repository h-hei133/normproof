# Goal: Current Implementation System Map

NormProof needs a current implementation system map.

This is a documentation and verification task.

This is not a feature version.

Do not assign a new project version number.

The goal is to inspect the current repository implementation and produce one durable architecture document that explains what already exists, how the pieces connect, what each layer owns, and what is explicitly not implemented.

1. Purpose

Create a clear implementation map for the current project.

The document should help future agents understand the existing system before making changes.

It should prevent duplicate work.

It should separate proven implementation from proposal-only, source-pack, metadata-only, and test-harness layers.

It should describe current behavior, not future plans.

2. Required Document

Create one new document:

docs/architecture/current-implementation-system-map.md

The document should include these sections:

- Project identity
- Proof truth surfaces
- Core sidecar proof kernel
- Run input and sidecar boundaries
- Evidence authority model
- Host feedback loop implementation
- Project-development feedback profile
- Packet builder
- Exchange harness
- Loop harness
- Adapter boundary contracts
- Evidence handoff contracts
- Adapter shell harness
- Self-development dogfood scenario
- Active integration decision and design chain
- Controlled scaffold chain
- Context budget and compact delta policy
- Norm source contracts
- Data-analysis source pack
- Software-development source pack
- Project-development profile source alignment
- Alignment link audit
- Source-backed dogfood scenario v2
- Capability map status
- Tests and benchmark guards
- What is explicitly not implemented
- Safe next-use rules

3. Required Accuracy

Use the current repository files as the source of truth.

Do not rely on memory alone.

Inspect README.md, STRUCTURE.md, GOAL.md, docs under docs/architecture, source files under src/contracts, src/policy, src/runtime, src/adapters, norm-packs, norm-sources, test fixtures, and focused tests.

The document must distinguish:

- proof-runtime behavior
- contract-level behavior
- metadata-only behavior
- test-harness behavior
- source-pack behavior
- proposal-only behavior
- documentation-lock behavior
- not-implemented behavior

4. Required Implementation Coverage

The document must cover at least these existing pieces:

- RunInputs frozen shape
- verdict and ledger as proof truth surfaces
- host claim is not proof
- evidence authority A0 through A4
- blocking obligations cannot be satisfied by host final answer alone
- HostStepRequest
- GateFeedbackPacket
- ProjectDevelopmentFeedbackProfile
- ProjectDevelopmentFeedbackPacketBuilder
- ProjectDevelopmentFeedbackExchangeHarness
- ProjectDevelopmentFeedbackLoopHarness
- HostFeedbackSession
- HostFeedbackStepSubmission
- HostFeedbackStepResult
- HostFeedbackRetrySubmission
- EvidenceHandoffBundle
- ProjectDevelopmentFeedbackAdapterShell
- ProjectDevelopmentDogfoodScenario
- active integration decision gate
- active integration design proposal
- host adapter invocation contract
- active integration replay harness
- runtime safety readiness gate
- controlled active integration scaffold
- controlled scaffold intake
- controlled scaffold runtime run
- controlled scaffold resume
- controlled scaffold dry run packet
- controlled scaffold review summary
- context budget policy
- project-development profile source alignment
- profile source alignment link audit
- source-backed dogfood scenario v2
- data-analysis source pack
- software-development source pack
- capability map guard

5. Explicitly Not Implemented Section

The document must list current non-implemented areas clearly.

Include at least:

- production active runtime loop
- real host resume protocol
- real command execution adapter
- real file scanning adapter
- real file reading adapter
- real diff validation adapter
- real Continuous Integration invocation
- runtime verifier for controlled scaffold
- feedback metadata as proof evidence
- controlled scaffold metadata as proof evidence
- source-pack metadata as proof evidence
- alignment metadata as proof evidence
- dogfood v2 metadata as proof evidence
- full database-development source pack
- full academic-research source pack
- full reverse-research source pack

6. Boundaries

Do not change product behavior.

Do not change contracts.

Do not change validators.

Do not change fixtures unless a test requires only a document path update.

Do not change benchmark expected totals.

Do not change RunInputs.

Do not change sidecar input shape.

Do not change sidecar result shape.

Do not change verdict semantics.

Do not change ledger semantics.

Do not change proof gap semantics.

Do not change repair request semantics.

Do not add production runtime integration.

Do not add active host loop execution.

Do not add active runtime verifier behavior.

Do not add active project-development enforcement.

Do not execute commands inside product code.

Do not scan directories inside product code.

Do not read or write project files inside product code.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not add a server, daemon, data store service, user interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

7. Required Tests

Add or update focused documentation tests only if the repository already has a suitable docs or capability-map test pattern.

Tests should prove:

- the new document exists
- the document names the main implemented surfaces
- the document names proof truth surfaces
- the document names metadata-only and test-harness boundaries
- the document names source-pack and proposal-only boundaries
- the document names explicitly not implemented areas
- the document does not imply source-pack, alignment, dogfood, context budget, feedback, or scaffold metadata is proof evidence
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

8. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

9. Commit

Commit only after the document and any focused tests are complete and all verification commands pass.

Use a concise documentation commit message.
