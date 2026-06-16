Project Milestone: v0.11.1 - Progressive Structural Refactoring

Goal:
Reorganize the monolithic src/core directory into a strictly layered physical structure. This is a pure physical file movement and import update operation. Zero core algorithms or business logic should be modified. The test suite must remain 100 percent green throughout the process.

Target Structure:
1. src/contracts : Move interface-contracts.ts, artifact-contracts.ts, and types.ts here. This forms the boundary data definitions.
2. src/manifest : Move task-manifest.ts here. This isolates configuration parsers.
3. src/utils : Move wildcard-matcher.ts and scope-control.ts here. These are stateless, pure function helpers.
4. src/engine : Move norm-engine.ts here. This isolates the obligation compilation step.
5. src/core : Retain proof-ledger.ts, evidence-binding.ts, verdict-aggregator.ts, and open-obligations-summary.ts. This remains the pure Truth Kernel and Evidence layer.

Execution Steps:
1. Create the new directories (contracts, manifest, utils, engine) under src/.
2. Move the files to their respective target directories.
3. Create index.ts barrel files in each directory to cleanly export their members.
4. Update all import paths across the entire project (including src/adapters/ and test/ files) to match the new barrel exports.
5. Utilize the serena MCP tool to safely perform file system operations and monitor directory states.
6. Use the Superpowers Plugin to run npm run typecheck and npm test iteratively after each file move to guarantee zero breakages.
7. Ensure no prohibited terminology is used in any new file paths, names, or code comments.
8. Once all files are correctly mapped, type safety is absolute, and vitest reports 100 percent pass rate, locally commit the changes with a clear structural refactoring message.
