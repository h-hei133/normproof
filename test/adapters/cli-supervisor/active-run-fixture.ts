import { fileURLToPath } from "node:url";
import type { TaskManifest } from "../../../src/contracts/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { resolveRunNormContext } from "../../../src/runtime/run-norm-context/index.js";
import { storeRunNormContext } from "../../../src/runtime/run-norm-context/store.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import type { RunNormContext } from "../../../src/runtime/run-norm-context/index.js";

const profileResourceRoot = fileURLToPath(new URL("../../..", import.meta.url));

export function boundProjectionFields(input: {
  runId: string;
  manifestHash: string;
  expectedNormContext: Readonly<RunNormContext>;
  profileResourceRoot: string;
}) {
  return {
    activeRunBinding: createActiveRunBinding({
      runId: input.runId,
      manifestHash: input.manifestHash,
      normContext: input.expectedNormContext
    }),
    profileResourceRoot: input.profileResourceRoot
  };
}

export async function createBoundRunFixture(input: {
  runRoot: string;
  runId: string;
  manifestHash?: string;
  manifest?: TaskManifest;
}) {
  const manifestHash = input.manifestHash ?? "a".repeat(64);
  const manifest: TaskManifest = input.manifest ?? {
    version: "0.5",
    taskId: input.runId,
    mode: "software-dev",
    goal: "Exercise durable task delivery binding.",
    workspace: ".",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [["npm", "test"]]
    },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: [] }
  };
  const normContext = await resolveRunNormContext({
    rootDir: profileResourceRoot,
    manifest,
    manifestHash
  });
  const contextStored = await storeRunNormContext({
    runRoot: input.runRoot,
    context: normContext
  });
  if (contextStored.status !== "ok") throw new Error(contextStored.message);
  const taskStored = await initializeStoredTaskRecord({
    runRoot: input.runRoot,
    manifest,
    manifestHash
  });
  if (taskStored.status !== "ok") throw new Error(taskStored.message);
  return {
    activeRunBinding: createActiveRunBinding({
      runId: input.runId,
      manifestHash,
      normContext
    }),
    profileResourceRoot,
    normContext,
    manifestHash
  };
}
