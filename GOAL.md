Project Milestone: v0.11.2 - Purging Core Residue and Technical Debt

Goal:
Eradicate architectural residue from the src/core directory. The Truth Kernel must remain absolutely pure, handling only quaternary verdict states and proof gaps. This involves relocating misaligned modules, decoupling policy actions, mitigating dual-engine redundancy, and mirroring the test directory structure. Zero core algorithms or business logic should be modified. The test suite must remain 100 percent green.

Execution Steps:
1. Intent Isolation: Move norm-profile.ts to src/manifest. Move schema-validation.ts to src/utils.
2. Policy Decoupling: Create a new src/policy directory. Move repair-plan.ts, repair-actions.ts, enforcement-policy.ts, enforcement-mode.ts, and enforcement-result.ts into src/policy. This separates truth derivation from intervention actions.
3. Engine Artifacts: Move compiled-obligations.ts to src/engine.
4. Dual-Engine Debt: Isolate the legacy truth-kernel.ts by moving it to a new src/legacy directory. Ensure no active src/core files depend on it.
5. Test Alignment: Restructure the flat test directory to strictly mirror the src directory layout (e.g., move test files into test/contracts, test/utils, test/policy, test/engine, etc.).
6. Barrel Files: Update index.ts exports in all affected directories to maintain clear boundaries.
7. Safety Net: Use Superpowers Plugin to run npm run typecheck and npm test iteratively after each file move.
8. Tooling: Utilize the serena MCP tool to safely perform all file system operations and monitor directory states.
9. Commit: Once all files are correctly mapped, type safety is absolute, and vitest reports a 100 percent pass rate, locally commit the changes with a clear structural refactoring message.
