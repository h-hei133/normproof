import { readFile, rm, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import {
  restoreRepairControlLoop
} from "../../../src/runtime/repair-control/store.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import { createInitializedRepairControlLoop } from "./fixture.js";

const roots: string[] = [];
const policy: RepairControlPolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never"
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function activeMarker(loopId: string) {
  const stat = process.platform === "linux" ? await readFile(`/proc/${process.pid}/stat`, "utf8") : null;
  const closing = stat?.lastIndexOf(")") ?? -1;
  return {
    loopId,
    acquisitionToken: "a".repeat(64),
    holderProcessId: process.pid,
    holderProcessStartIdentity: stat?.slice(closing + 2).trim().split(/\s+/)[19] ?? null,
    acquiredAt: "2026-07-13T00:00:00.000Z",
    operational: true,
    recoveryRequired: false
  };
}

describe("repair control marker-aware restoration", () => {
  it.each([
    { kind: "active", expected: process.platform === "linux" ? "repair_control_busy" : "repair_control_recovery_required" },
    { kind: "abandoned", expected: "repair_control_recovery_required" },
    { kind: "changed_instance", expected: "repair_control_recovery_required" },
    { kind: "malformed", expected: "repair_control_recovery_required" }
  ] as const)("classifies a $kind marker without removing it", async ({ kind, expected }) => {
    const fixture = await createInitializedRepairControlLoop(`run_restore_marker_${kind}`, policy);
    roots.push(fixture.workspace);
    const markerPath = `${fixture.runRoot}/repair-control/${fixture.definition.loopId}/.admission.json`;
    const marker = await activeMarker(fixture.definition.loopId);
    const content = kind === "malformed"
      ? "{}\n"
      : `${JSON.stringify(
          kind === "abandoned"
            ? { ...marker, holderProcessId: 2147483647 }
            : kind === "changed_instance"
              ? { ...marker, holderProcessStartIdentity: "different-process-instance" }
              : marker
        )}\n`;
    await writeFile(markerPath, content);
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: fixture.definition.loopId }))
      .toMatchObject({ status: "failed", reason: expected });
    expect(await readFile(markerPath, "utf8")).toBe(content);
  });
});
