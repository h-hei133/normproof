# Local Control Status and Controlled Exit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Completed steps are marked with `[x]`.

**Goal:** Preserve complete bounded local-control status and make Supervisor-requested native exit cleanly terminate only the managed session.

**Architecture:** Keep `renderStatus`, the local-control frame protocol, `createShutdownController`, terminal process-group ownership, and stable attach as the existing owners. Make only the local-control response projection operation-aware, add an explicit encoded-response failure fallback, and classify only the signal issued by a controlled `/np exit` as Supervisor-owned clean settlement.

**Tech Stack:** TypeScript, Node.js 24, Vitest, Unix sockets, Linux PTY via `@lydell/node-pty`, installed npm archive acceptance.

---

### Task 1: Lock the local-control status and response-boundary contract

**Files:**
- Modify: `test/adapters/cli-supervisor/local-control-protocol.test.ts`
- Modify: `test/adapters/cli-supervisor/local-control-server.test.ts`
- Modify: `test/package/package-acceptance.ts`
- Modify: `test/dogfood/installed-workflow-acceptance.ts` if the shared installed status assertion is used there

- [x] **Step 1: Write failing protocol and installed assertions**

Add assertions that a complete status message containing Unicode and complete
hashes is retained beyond 4096 bytes, that a response near the 32 KiB frame
limit still encodes or fails deterministically, and that a response which
cannot fit produces `response_delivery_failed` rather than a completed partial
message. In `verifyInstalledTerminal`, after the task and repair handoffs are
confirmed and reconciliation reaches the completion candidate, request both
human status and `--json` status. Assert the message is over 4096 bytes,
contains the complete task and repair packet hashes, contains every mandatory
durable-state and authority field, and ends with the complete `note=` line.

```ts
expect(Buffer.byteLength(String(status.message), "utf8")).toBeGreaterThan(4096);
expect(String(status.message)).toContain(`operatorHandoffTaskPacketHash=${taskPacketHash}`);
expect(String(status.message)).toContain(`operatorHandoffRepairPacketHash=${repairPacketHash}`);
expect(String(status.message)).toContain("operatorHandoffProofEvidence=false");
expect(String(status.message)).toContain("durableStateValid=true");
expect(String(status.message)).toMatch(/\nnote=[^\n]+$/);
```

- [x] **Step 2: Run the focused tests and confirm the expected red failures**

Run:

```bash
npx vitest --run test/adapters/cli-supervisor/local-control-protocol.test.ts test/adapters/cli-supervisor/local-control-server.test.ts
npm run verify:package-archive
```

The status assertion must show the current 4096-byte truncation, and the
server boundary assertion must show that an oversized complete response is
not returned as an explicit server response.

### Task 2: Implement operation-aware complete status projection

**Files:**
- Modify: `src/adapters/cli-supervisor/supervisor.ts:boundedLocalControlMessage,projectLocalControlResult`
- Modify: `src/adapters/cli-supervisor/local-control/server.ts:writeResponse`
- Test: `test/adapters/cli-supervisor/local-control-protocol.test.ts`
- Test: `test/adapters/cli-supervisor/local-control-server.test.ts`

- [x] **Step 1: Preserve the current short bound for diagnostics and remove it only for status**

Change `boundedLocalControlMessage` to select the complete joined message when
`result.operation === "status"`; keep `truncateLocalControlText` with
`MAX_LOCAL_CONTROL_TEXT_BYTES` for all other operations. Do not change the
request argument bound or the 32 KiB response frame constant.

```ts
function boundedLocalControlMessage(result: ControlExecutionResult): string {
  const message = result.messages.join("\n") || "normproof control request completed";
  return result.operation === "status"
    ? message
    : truncateLocalControlText(message, MAX_LOCAL_CONTROL_TEXT_BYTES);
}
```

- [x] **Step 2: Add the explicit encoded-response failure fallback**

In `writeResponse`, catch an encoding failure for the original response and
encode one short `response_delivery_failed` response using the original
operation and mutation. For status, force `mutation: "not_started"`; for all
other operations preserve the known mutation outcome. If the fallback itself
cannot be encoded, close the socket and let the existing client classify the
delivery failure.

```ts
const fallback: LocalControlResponse = {
  schema: LOCAL_CONTROL_RESPONSE_SCHEMA,
  status: "response_delivery_failed",
  mutation: result.operation === "status" ? "not_started" : result.mutation,
  operation: result.operation,
  message: "local control response exceeds bounded frame size"
};
bytes = encodeLocalControlResponse(fallback);
```

- [x] **Step 3: Run the focused tests and confirm green behavior**

Run:

```bash
npx vitest --run test/adapters/cli-supervisor/local-control-protocol.test.ts test/adapters/cli-supervisor/local-control-server.test.ts
```

Expected: all protocol round trips pass, complete status is not truncated,
and the over-bound case returns one closed failure response with
`mutation: "not_started"` for status.

### Task 3: Make controlled SIGTERM Supervisor-owned

**Files:**
- Modify: `src/adapters/cli-supervisor/session-lifecycle/shutdown.ts:createShutdownController`
- Test: `test/adapters/cli-supervisor/shutdown.test.ts`
- Test: `test/adapters/cli-supervisor/supervisor-shell.test.ts`
- Test: `test/adapters/cli-supervisor/stable-attach-entry.test.ts`

- [x] **Step 1: Add a failing shutdown test for `/np exit` SIGTERM**

Use the existing `controllerFixture` seam with a live child. When
`request("exit")` sends SIGTERM, invoke `notifyChildExit(null, "SIGTERM")` from
the signal callback and assert the returned outcome is normal with no signal,
while a signal observed before the Supervisor sends SIGTERM remains a signal
outcome.

```ts
await expect(fixture.controller.request("exit")).resolves.toMatchObject({
  kind: "normal",
  exitCode: null,
  signal: null
});
expect(fixture.outcomes[0]).toMatchObject({ kind: "normal" });
```

- [x] **Step 2: Run the shutdown and shell tests to verify the red failure**

Run:

```bash
npx vitest --run test/adapters/cli-supervisor/shutdown.test.ts test/adapters/cli-supervisor/supervisor-shell.test.ts
```

The new test must fail because the current controller ignores its shutdown
reason and returns a signal settlement.

- [x] **Step 3: Track shutdown reason and the Supervisor-issued signal**

Record the first `ShutdownReason` and set a local marker only when the
`request("exit")` path actually sends SIGTERM. In `notifyChildExit`, normalize
only that matching signal to `finishConfirmed("normal", null, null)`. Keep
child signals observed before the marker, signal-driven requests, SIGKILL
forced outcomes, cleanup failures, and uncertainty unchanged.

- [x] **Step 4: Verify clean and negative exit semantics**

Run the shutdown, stable-entry, shell, session-settlement, and existing child
signal tests. Assert a controlled local exit leaves `agentExitSignal` null and
the stable attach exit owner/code clean, while genuine child signals retain
their mapped status.

### Task 4: Extend installed PTY acceptance with shell and status evidence

**Files:**
- Modify: `test/package/package-acceptance.ts:verifyInstalledTerminal`
- Modify: `test/dogfood/installed-workflow-acceptance.ts:controlledExit` or its shared status workflow when required
- Modify: `docs/runbooks/internal-supervisor.md`
- Modify: `docs/dogfood/installed-workflow.md`

- [x] **Step 1: Add failing shell-survival and complete-status assertions**

Run the installed terminal-control scenario through `/bin/sh -c`, keep the
shell command after `np attach --terminal`, and emit `SHELL_ALIVE:<attach
status>` after attach returns. Send `/np exit` through the independent
installed `np control` client. Assert the PTY shell emits `SHELL_ALIVE:0`, the
attach process was not terminated with the shell's signal, the endpoint,
socket, lease, and managed process group disappear, and no `CONTROL_RAW` bytes
are written. Change the existing permissive 0/143/null assertion to exact
zero for this controlled path.

- [x] **Step 2: Run the installed acceptance and confirm the red baseline**

Run:

```bash
npm run test:package
npm run test:dogfood
```

The new status and shell assertions must fail before the production changes if
the installed archive preserves the current behavior.

- [x] **Step 3: Implement the installed harness using existing PTY helpers**

Reuse `spawnPty`, `InstalledProcess`, `leaseExists`, the existing manifest
writer, and the existing independent control command. Do not add a packaging
harness or source import at the final installed boundary.

- [x] **Step 4: Update only the owning documentation**

Document complete status, explicit oversized-response failure, expected
nonzero terminal handoff commands, avoiding unguarded `errexit` in smoke
shells, clean controlled exit returning to the shell, and the continued
non-proof meaning of handoff and exit observations.

### Task 5: Full verification and closeout

**Files:**
- Inspect: all tracked and untracked changes
- Preserve: `GOAL.md` exact bytes

- [x] **Step 1: Run focused regressions**

Run the protocol, local-control, shutdown, stable attach, terminal lifecycle,
and installed acceptance focused tests. Record every exit code and test count.

- [x] **Step 2: Run the complete required gates**

Run:

```bash
npm run typecheck
npm test
npm run build
npm run verify:package-archive
npm run verify:package-imports
npm run test:package
npm run test:dogfood
npm run benchmark:run
npm run benchmark:cross-domain
git diff --check
```

Also run all structure, documentation, naming, content, terminal, and
package guards affected by the changed files.

- [x] **Step 3: Audit the final tree and GOAL bytes**

Verify no generated archive, fixture, report, credential, or unrelated file is
staged; compare working-tree, staged, and committed `GOAL.md` bytes; inspect
the complete diff for status truncation, authority leakage, signal regression,
and PTY writes.

- [x] **Step 4: Commit after all gates pass**

```bash
git add GOAL.md src/adapters/cli-supervisor/local-control/server.ts src/adapters/cli-supervisor/supervisor.ts src/adapters/cli-supervisor/session-lifecycle/shutdown.ts test/adapters/cli-supervisor/local-control-protocol.test.ts test/adapters/cli-supervisor/local-control-server.test.ts test/adapters/cli-supervisor/shutdown.test.ts test/adapters/cli-supervisor/supervisor-shell.test.ts test/adapters/cli-supervisor/stable-attach-entry.test.ts test/package/package-acceptance.ts test/dogfood/installed-workflow-acceptance.ts docs/runbooks/internal-supervisor.md docs/dogfood/installed-workflow.md docs/superpowers/specs/2026-08-04-local-control-status-exit-design.md docs/superpowers/plans/2026-08-04-local-control-status-exit.md
git commit -m "fix: preserve local control status and controlled exit"
```

Expected: one focused commit containing the exact operator `GOAL.md` and no
generated residue. Report the commit identifier, local validation, push state,
remote CI state, and any manual acceptance still outstanding.
