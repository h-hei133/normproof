import { describe, expect, it } from "vitest";
import {
  TASK_WORKSPACE_CONTRACT_NAME,
  TASK_WORKSPACE_CONTRACT_VERSION,
  validateTaskWorkspace
} from "../../src/contracts/artifacts/task-workspace-contracts.js";

const rawCommandOutputSentinel = String.fromCodePoint(
  82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76
);

function validWorkspace() {
  return {
    contract: TASK_WORKSPACE_CONTRACT_NAME,
    version: TASK_WORKSPACE_CONTRACT_VERSION,
    workspaceId: "workspace-run-1",
    rootPolicy: "relative",
    allowedPrefixes: ["artifacts/", "evidence/"],
    deniedPrefixes: ["secrets/", "private/"],
    artifactIndex: [
      {
        artifactId: "verification_output",
        kind: "evidence",
        relativePath: "evidence/verification_output.txt",
        required: true,
        present: false,
        status: "missing",
        reason: "Required evidence is missing"
      }
    ],
    metadata: {
      source: "norm-review",
      profileId: "software-completion-v0"
    }
  };
}

describe("v0.40 - Task Workspace contract", () => {
  it("validates a compact task workspace", () => {
    expect(validateTaskWorkspace(validWorkspace())).toEqual(validWorkspace());
  });

  it("rejects unknown fields", () => {
    expect(() => validateTaskWorkspace({ ...validWorkspace(), extra: true })).toThrow("unknown field");
  });

  it("rejects empty strings", () => {
    const bad = validWorkspace();
    bad.artifactIndex[0].reason = "";
    expect(() => validateTaskWorkspace(bad)).toThrow("non-empty string");
  });

  it("rejects duplicate artifact ids", () => {
    const bad = validWorkspace();
    bad.artifactIndex.push({ ...bad.artifactIndex[0] });
    expect(() => validateTaskWorkspace(bad)).toThrow("duplicate artifact id");
  });

  it("rejects absolute paths", () => {
    const bad = validWorkspace();
    bad.artifactIndex[0].relativePath = "/tmp/output.txt";
    expect(() => validateTaskWorkspace(bad)).toThrow("absolute path");
  });

  it("rejects parent traversal", () => {
    const bad = validWorkspace();
    bad.artifactIndex[0].relativePath = "evidence/../secret.txt";
    expect(() => validateTaskWorkspace(bad)).toThrow("parent traversal");
  });

  it("rejects denied prefixes", () => {
    const bad = validWorkspace();
    bad.artifactIndex[0].relativePath = "secrets/token.txt";
    expect(() => validateTaskWorkspace(bad)).toThrow("denied prefix");
  });

  it("rejects invalid status", () => {
    const bad = validWorkspace();
    bad.artifactIndex[0].status = "unknown";
    expect(() => validateTaskWorkspace(bad)).toThrow("status must be one of");
  });

  it("rejects invalid kind", () => {
    const bad = validWorkspace();
    bad.artifactIndex[0].kind = "database";
    expect(() => validateTaskWorkspace(bad)).toThrow("kind must be one of");
  });

  it("rejects raw sentinel text", () => {
    const bad = validWorkspace();
    bad.artifactIndex[0].reason = rawCommandOutputSentinel;
    expect(() => validateTaskWorkspace(bad)).toThrow("raw content sentinel");
  });
});
