Project Milestone: v0.12.2 - Trace Persistence and Real-World Benchmark Integration

1. Version Completion Requirements
- Trace Persistence: The EventLogger must serialize all captured events and write them to a physical evidence/run-trace.jsonl file at the conclusion of every execution cycle.
- Real-World Sandbox: Replace or augment the synthetic benchmark fixtures with 15 to 30 authentic historical task snapshots derived from external real-world open-source projects.
- Metric Validation: Rerun the benchmark runner to output the final evaluation report, ensuring the False Completion Rate (FCR) remains strictly zero against these chaotic, authentic data streams.

2. Development Constraints
- Architectural Purity: Maintain the strict output-only nature of the logging system. Zero modifications to the Truth Kernel quaternary verdict algorithms.
- Asynchronous Safety: All file system writes for the JSONL trace must utilize non-blocking async operations to prevent host execution loops from freezing.

3. Project Structure Constraints
- The JSONL trace file must be placed strictly within the evidence/ directory of the respective run folder.
- Real-world fixtures must be organized cleanly within test/benchmark/real-world/.
- Do not introduce any circular dependencies between the utils, core, and adapters layers.

4. Execution Methodology
- Step 1: Upgrade the EventLogger to support async JSONL serialization and file system writing.
- Step 2: Inject the flush-to-disk invocation at the end of the check-run and virtual-runner pipelines.
- Step 3: Import authentic open-source task artifacts (actual patch diffs, actual terminal logs) into the benchmark suite.
- Step 4: Execute the upgraded benchmark runner and verify the metrics.

5. End/Exit Limitations
- Type Safety: npm run typecheck must report 0 errors.
- Regression Safety: All tests must pass cleanly.
- Evidence Verification: Automated checks must confirm that run-trace.jsonl physically exists after a run.
