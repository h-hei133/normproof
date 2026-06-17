Project Milestone: v0.14.1 - Dynamic Evidence Collection and Core Purity Restoration

1. Version Completion Requirements
- Core Purity Restoration: Completely eradicate all domain-specific hardcoded terminology from src/core/evidence-registry.ts, src/legacy/truth-kernel.ts, and adapter lifecycle files.
- Dynamic Evidence Collection: Implement a dynamic directory scanning mechanism inside the adapters. Adapters must iterate through the entire evidence directory and automatically register all present files as evidence items.
- Open Type Definitions: Transform closed literal union types for evidence kinds into an open string type to support infinite future domain expansions without core code modifications.
- Evidence Map Injection: Consolidate RunInputs to utilize a generic evidenceMap dictionary (mapping file names to content or existence flags) rather than explicitly named string fields.

2. Development Constraints
- Architectural Decoupling: The Truth Kernel must remain completely blind to the domain it is evaluating. It must only check if an obligation requires a certain key and if that key exists in the dynamically generated evidenceMap.
- Output Only Verification: The dynamic loader must not alter the contents of the loaded evidence. It purely acts as an agnostic transport layer from the file system to the core engine.
- Asynchronous Safety: All directory scanning and file loading operations in the adapters must be fully asynchronous to prevent blocking the execution loop.

3. Project Structure Constraints
- The dynamic loading logic must strictly reside in the adapter layer (e.g., src/adapters/pi-shadow/check-run.ts and virtual-runner.ts). The core layer (src/core) must never directly interact with the file system.
- Ensure zero cross-domain dependencies. The engine must not import any profile-specific configurations to understand evidence logic.

4. Execution Methodology
- Step 1: Cleanse the core registry and truth kernel by removing the explicit types and validation branches introduced during the previous academic milestone.
- Step 2: Refactor the type definitions to replace closed evidence unions with a flexible string-based system. Add an evidenceMap property to the execution inputs.
- Step 3: Upgrade the adapter implementations. Replace explicit file read calls with an asynchronous loop that reads the evidence directory, strips file extensions, and populates the evidenceMap dynamically.
- Step 4: Update all 133 testing fixtures to ensure their mock adapter calls properly construct and pass the new evidenceMap structure instead of legacy fixed fields.

5. End/Exit Limitations
- Type Safety: npm run typecheck must pass cleanly with 0 errors. Open string types must still be strictly handled in mapping interfaces.
- Regression Safety: All 133 unit and integration tests must pass, confirming that both software engineering and data analysis pipelines operate flawlessly under the new dynamic evidence injection model.
- Commit Authorization: Upon meeting all structural and passing criteria, a local commit is explicitly authorized.

6. How to Maintain Project Structural Clarity
- Enforce a strict one-way dependency boundary. Adapters handle input/output and dynamic discovery, while the core strictly processes the resulting memory dictionaries. Never allow the core engine to dictate how files are named or discovered on disk.

7. How to Mitigate Potential Risks
- Missing Directory Handling: Ensure the dynamic scanner gracefully handles scenarios where the evidence directory is missing or empty, returning an empty dictionary rather than throwing an unhandled exception.
- Unsanitized Keys: When dynamically generating evidence keys from filenames, strictly enforce lowercase mapping and extension stripping to avoid mismatch errors during the evaluation phase.
