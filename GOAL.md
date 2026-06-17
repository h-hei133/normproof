Project Milestone: v0.13.1 - Core Engine Purity Restoration and Structured Causal Verification

1. Version Completion Requirements (版本完成要求)
- Core Engine Cleanup: Completely remove all domain-specific hardcoded keywords (e.g., "causes", "p-value", statistical indicators) and NLP text-scanning logic from src/engine/norm-engine.ts.
- Structured Artifact Verification: Implement the requirement for a structured assertion map (e.g., causal-validation.json or claim_map artifact) in the Data Analysis profile.
- External Verifier Delegation: Ensure the Truth Kernel only evaluates whether the external data analysis static verification script has outputted a successful terminal evidence (like exit code 0 or a valid verification JSON artifact), without inspecting the semantic content itself.

2. Development Constraints (开发约束)
- Architectural Purity: The Truth Kernel and Norm Engine must return to absolute domain neutrality. They evaluate the binding between compiled obligations and provided evidence, nothing more.
- Deterministic Evidence: Drop all reliance on scanning pi-final-answer.md for causal logic blocks. Rely strictly on structural artifacts defined in artifact-contracts.ts.

3. Project Structure Constraints (项目结构约束)
- Modify norm-packs/data-analysis/v0/profile.json to demand the new structured causal map as a required evidence artifact.
- Update test/fixtures/v0.13-data-analysis/ to reflect the new external-verifier paradigm (mocking the output of a data reviewer script rather than pure text).

4. Execution Methodology (如何完成该版本)
- Step 1: Revert/refactor evaluateCompiledObligation in norm-engine.ts to strip out the causal verification hacks.
- Step 2: Define the schema for the causal assertion map in artifact-contracts.ts or related schema validation layers.
- Step 3: Update the Data Analysis Norm Pack profile.json to hook into this new structured evidence requirement.
- Step 4: Refactor the 3 e2e test snapshots in test/fixtures/v0.13-data-analysis/ to provide structured JSON evidence mimicking an external reviewer script.

5. End/Exit Limitations (结束限制)
- Type Safety: npm run typecheck must pass with 0 errors.
- Regression Safety: All 130 tests (including the newly refactored data analysis tests) must remain 100 percent green.
- Commit to local repository with a clear message indicating the removal of technical debt.
