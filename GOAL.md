# v0.28 Goal: Norm Engineering Runtime Identity Reconciliation

This is a narrow identity and architecture boundary milestone.

NormProof must not be reduced to only a completion-proof harness.
The current completion-proof harness is the first working kernel inside the larger Norm Engineering Runtime direction.

Core positioning:

NormProof is a Norm Engineering Runtime.
It turns domain work norms into executable, verifiable, auditable, and evolvable runtime constraints for agent work.

The existing detachable completion-proof harness remains the proof kernel.
It must stay host-neutral and evidence-owned.
It must continue to prevent false completion claims.
It must continue to enforce missing proof as not_proven.

Required work:

1. Update active project identity.

Update AGENTS.md so Project Identity states both:

- NormProof is a Norm Engineering Runtime
- The current detachable completion-proof harness is the proof kernel inside that runtime

Keep existing invariants:
- host does execution
- NormProof owns proof semantics
- host claims are not proof
- A3 and A4 cannot close blocking deterministic obligations
- RunInputs remains frozen
- adapters cannot decide terminal truth

2. Update documentation status.

Update docs/DOCS_STATUS.md so archived implementation plans remain historical, but recovered Norm Engineering Runtime identity material can be treated as active directional architecture when it is promoted into docs/architecture.

Do not make archived version numbers or old file layouts current requirements.
Do not treat old implementation plans as active milestone instructions.

3. Add one active architecture document.

Create a focused active document under docs/architecture with a clean name.

It must define:

- Norm Engineering Runtime
- Norm-Proof Kernel
- Host Adapter Surface
- Gate Engine
- Task IR
- Artifact Requirement Compiler
- Context Selection
- Controlled Executor
- Trace and Replay
- Feedback-to-Norm Proposal

Keep it concise.
Do not copy stale version numbers.
Do not copy old product names.
Do not copy old directory plans as requirements.

4. Update README only if needed.

README should continue to describe current public behavior accurately.
If updated, it must say the current public implementation is the sidecar proof kernel and cross-domain review benchmark, not a full executor.

5. Keep code untouched unless a failing test proves a small wording-related contract update is required.

This milestone should primarily touch:
- GOAL.md
- AGENTS.md
- docs/DOCS_STATUS.md
- docs/architecture
- README.md only if needed

Do not change:
- RunInputs
- sidecar input contract
- sidecar output contract
- norm packs
- closure rules
- proof ledger logic
- verifier logic
- benchmark cases
- generated benchmark summaries
- package scripts

6. Clean wording rule.

New file names and new content must not contain the user-specified development-only wording.
Do not add those words in comments, docs, tests, commit message, or generated text.

7. Verification.

Before claiming completion, run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.

Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.28 identity reconciliation.
