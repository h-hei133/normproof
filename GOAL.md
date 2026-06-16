Project Milestone: v0.12 - Asynchronous Verification Loops and Structured Event Logging

Goal:
Upgrade the harness from a synchronous execution model to an asynchronous event-driven architecture. Implement structured event logging to capture traces of all lifecycle events, evidence bindings, and gate evaluations without blocking the external host execution loop.

Execution Steps:
1. Async Contracts: Update src/contracts/interface-contracts.ts to define asynchronous payload structures (e.g., AsyncVerifyRequest, AsyncCheckResponse) and event stream definitions.
2. Event Logger: Create src/utils/event-logger.ts to output structured traces capturing timestamps, active profiles, gate results, and evidence bounds.
3. Async Core Upgrades: Modify the core truth kernel and evidence registry functions in src/core/ to operate asynchronously (returning Promises) to handle IO-bound verification tasks without freezing the host.
4. Adapter Event Stream: Upgrade the pi-shadow check-run.ts adapter to consume and emit asynchronous event streams instead of strictly synchronous file reads.
5. Tooling and Validation: Utilize the serena MCP tool to inspect directory states. Use Superpowers Plugin to iteratively run npm run typecheck and npm test after each asynchronous function refactor.
6. Ensure the test suite is updated to support async matchers. Wait for 100 percent pass rates before moving forward.
7. Commit locally upon zero errors and full backward compatibility with v0.11 manifests.
