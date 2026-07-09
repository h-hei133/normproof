import { describe, expect, it } from "vitest";
import { checkCheckpointStale } from "../../../src/runtime/checkpoint/stale-check.js";

const REV_A = {
  headSha: "abcdef1234567890",
  dirtyDiffHash: "1111111111111111111111111111111111111111111111111111111111111111"
};

const REV_B = {
  headSha: "abcdef1234567890",
  dirtyDiffHash: "2222222222222222222222222222222222222222222222222222222222222222"
};

describe("checkpoint stale check", () => {
  it("reports current when checkpoint id and revision match", () => {
    const result = checkCheckpointStale({
      boundCheckpointId: "ckpt_turn_end_1",
      boundWorkspaceRevision: REV_A,
      currentCheckpointId: "ckpt_turn_end_1",
      currentWorkspaceRevision: REV_A
    });
    expect(result.stale).toBe(false);
    expect(result.reason).toBe("current");
    expect(result.proofEvidence).toBe(false);
  });

  it("reports stale when workspace revision changes", () => {
    const result = checkCheckpointStale({
      boundCheckpointId: "ckpt_turn_end_1",
      boundWorkspaceRevision: REV_A,
      currentCheckpointId: "ckpt_turn_end_1",
      currentWorkspaceRevision: REV_B
    });
    expect(result.stale).toBe(true);
    expect(result.reason).toBe("workspace_revision_changed");
  });

  it("reports stale when checkpoint id binding mismatches", () => {
    const result = checkCheckpointStale({
      boundCheckpointId: "ckpt_turn_end_1",
      boundWorkspaceRevision: REV_A,
      currentCheckpointId: "ckpt_turn_end_2",
      currentWorkspaceRevision: REV_A
    });
    expect(result.stale).toBe(true);
    expect(result.reason).toBe("checkpoint_id_mismatch");
  });
});
