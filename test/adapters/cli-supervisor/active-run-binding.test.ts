import { afterEach, describe, expect, it } from "vitest";
import { rm } from "node:fs/promises";
import {
  createActiveRunBinding
} from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import {
  DURABLE_PROJECTION_FIELD_KEYS,
  durableProjectionFromSession
} from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { renderStatus } from "../../../src/adapters/cli-supervisor/control-output.js";
import { validateRunInputs } from "../../../src/contracts/index.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("active run binding", () => {
  it("freezes the complete startup identity outside durable projection fields", async () => {
    const fixture = await createFinalObservationFixture("run_active_binding_contract");
    roots.push(fixture.workspace);

    const binding = createActiveRunBinding({
      runId: fixture.input.runId,
      manifestHash: fixture.input.manifestHash,
      normContext: fixture.input.expectedNormContext
    });

    expect(binding).toEqual({
      runId: fixture.input.runId,
      manifestHash: fixture.input.manifestHash,
      normContextIdentity: fixture.input.expectedNormContext.normContextIdentity,
      profileSelector: fixture.input.expectedNormContext.profile.sourceSelector,
      profileSourceFingerprint: fixture.input.expectedNormContext.profile.sourceFingerprint,
      profileSourceIdentity: fixture.input.expectedNormContext.profile.sourceIdentity,
      allowedCommandIds: fixture.input.expectedNormContext.verificationPlan.commandIds,
      requiredFinalCommandIds:
        fixture.input.expectedNormContext.verificationPlan.requiredFinalCommandIds
    });
    expect(Object.isFrozen(binding)).toBe(true);
    expect(Object.isFrozen(binding.allowedCommandIds)).toBe(true);
    expect(Object.isFrozen(binding.requiredFinalCommandIds)).toBe(true);
    expect(DURABLE_PROJECTION_FIELD_KEYS).not.toContain("activeRunBinding");
    expect(DURABLE_PROJECTION_FIELD_KEYS).not.toContain("profileResourceRoot");
    const session = createSession({
      runId: fixture.input.runId,
      runRoot: fixture.input.runRoot,
      agentCommand: ["node", "agent.js"],
      activeRunBinding: binding,
      profileResourceRoot: fixture.input.profileResourceRoot
    });
    expect(durableProjectionFromSession(session)).not.toHaveProperty("activeRunBinding");
    expect(durableProjectionFromSession(session)).not.toHaveProperty("profileResourceRoot");
    expect(renderStatus(session)).not.toContain(binding.normContextIdentity);
    expect(renderStatus(session)).not.toContain(fixture.input.profileResourceRoot);
    const proofInput = {
      runId: fixture.input.runId,
      taskText: "Check lifecycle separation.",
      taskAllowsMutation: true,
      evidences: {}
    };
    expect(() => validateRunInputs({ ...proofInput, activeRunBinding: binding })).toThrow(
      /forbidden field/i
    );
    expect(() => validateRunInputs({
      ...proofInput,
      profileResourceRoot: fixture.input.profileResourceRoot
    })).toThrow(/forbidden field/i);
  }, 30_000);
});
