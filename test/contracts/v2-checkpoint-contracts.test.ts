import { describe, expect, it } from "vitest";
import {
  CHECKPOINT_CONTRACT_NAME,
  CHECKPOINT_CONTRACT_VERSION,
  CHECKPOINT_KINDS,
  parseCheckpointRecordText,
  validateCheckpointRecord,
  type CheckpointKind
} from "../../src/contracts/v2/checkpoint/index.js";
import { V2ContractError } from "../../src/contracts/v2/common.js";

const REVISION = {
  headSha: "abcdef1",
  dirtyDiffHash: "1234567890abcdef"
};

function baseCheckpoint(kind: CheckpointKind, overrides: Record<string, unknown> = {}) {
  return {
    contract: CHECKPOINT_CONTRACT_NAME,
    version: CHECKPOINT_CONTRACT_VERSION,
    runId: "run_1",
    checkpointId: `ckpt_${kind}`,
    parentCheckpointId: kind === "before" ? "root" : "ckpt_before",
    kind,
    workspaceRevision: REVISION,
    taskManifestHash: "deadbeef",
    createdAt: "2026-07-09T00:00:00.000Z",
    changedFileSummary: {
      changedCount: 1,
      pathIds: ["src/contracts/v2/common.ts"]
    },
    evidencePointerIds: ["changed_files"],
    stalePolicy: {
      bindCheckpointId: true,
      bindWorkspaceRevision: true
    },
    ...overrides
  };
}

describe("v2 checkpoint contracts", () => {
  it("accepts valid checkpoint records for all five kinds through real validators", () => {
    for (const kind of CHECKPOINT_KINDS) {
      const record = validateCheckpointRecord(baseCheckpoint(kind));
      expect(record.kind).toBe(kind);
      expect(record.workspaceRevision).toEqual(REVISION);
      expect(record.stalePolicy.bindCheckpointId).toBe(true);
      expect(record.stalePolicy.bindWorkspaceRevision).toBe(true);
    }

    const parsed = parseCheckpointRecordText(JSON.stringify(baseCheckpoint("final")));
    expect(parsed.kind).toBe("final");
    expect(parsed.contract).toBe(CHECKPOINT_CONTRACT_NAME);
  });

  it("requires identity, kind, parent or root marker, and workspace revision fields", () => {
    expect(() => validateCheckpointRecord(baseCheckpoint("turn_end", { checkpointId: "" }))).toThrow(
      /checkpointId must be a non-empty string/
    );
    expect(() => validateCheckpointRecord(baseCheckpoint("turn_end", { kind: "middle" }))).toThrow(
      /kind must be one of/
    );
    expect(() => validateCheckpointRecord(baseCheckpoint("before", { parentCheckpointId: "" }))).toThrow(
      /parentCheckpointId must be a non-empty string/
    );
    expect(() =>
      validateCheckpointRecord(
        baseCheckpoint("verification", {
          workspaceRevision: { headSha: "abcdef1" }
        })
      )
    ).toThrow(/dirtyDiffHash/);
    expect(() =>
      validateCheckpointRecord(
        baseCheckpoint("repair", {
          workspaceRevision: undefined
        })
      )
    ).toThrow(/workspaceRevision/);
  });

  it("rejects unknown fields and raw content carriers", () => {
    expect(() =>
      validateCheckpointRecord(
        baseCheckpoint("final", {
          unexpected: true
        })
      )
    ).toThrow(/unknown keys: unexpected/);

    expect(() =>
      validateCheckpointRecord(
        baseCheckpoint("turn_end", {
          rawContent: "diff body"
        })
      )
    ).toThrow(/forbidden carriers/);

    expect(() =>
      validateCheckpointRecord(
        baseCheckpoint("turn_end", {
          changedFileSummary: {
            changedCount: 1,
            pathIds: ["a.ts"],
            fileBody: "code"
          }
        })
      )
    ).toThrow(/forbidden carriers|unknown keys/);
  });

  it("keeps changed-file summary compact and consistent", () => {
    expect(() =>
      validateCheckpointRecord(
        baseCheckpoint("turn_end", {
          changedFileSummary: {
            changedCount: 2,
            pathIds: ["a.ts"]
          }
        })
      )
    ).toThrow(/pathIds length must match changedCount/);
  });

  it("returns a controlled contract error for invalid JSON parse input", () => {
    expect(() => parseCheckpointRecordText("{broken")).toThrow(V2ContractError);
    expect(() => parseCheckpointRecordText("{broken")).toThrow(/CheckpointRecord contains invalid JSON/);
  });
});
