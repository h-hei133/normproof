import { describe, expect, it } from "vitest";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import { classifyInputLine } from "../../../src/adapters/cli-supervisor/input-classifier.js";
import {
  createSession,
  markAttached,
  markLaunchFailed,
  recordPlaceholderCheckpoint
} from "../../../src/adapters/cli-supervisor/session.js";

function control(line: string) {
  const classified = classifyInputLine(line);
  if (classified.kind !== "control") {
    throw new Error("expected control classification");
  }
  return classified;
}

describe("cli-supervisor session state", () => {
  it("tracks attach status and placeholder checkpoints without proof writes", () => {
    let session = createSession({
      sessionId: "session_test",
      runId: "run_test",
      agentCommand: ["node", "echo-agent.js"]
    });
    expect(session.status).toBe("created");
    expect(session.proofArtifactsWritten).toBe(false);

    session = markAttached(session);
    expect(session.status).toBe("attached");

    session = recordPlaceholderCheckpoint(session, "2026-07-09T00:00:00.000Z");
    expect(session.checkpointCount).toBe(1);
    expect(session.lastCheckpoint).toEqual({
      id: "ckpt_placeholder_1",
      createdAt: "2026-07-09T00:00:00.000Z",
      placeholderOnly: true
    });
    expect(session.proofArtifactsWritten).toBe(false);
  });

  it("handles /np status, /np checkpoint, and /np exit as control-only actions", () => {
    let session = markAttached(
      createSession({
        sessionId: "session_test",
        runId: "run_test",
        agentCommand: ["node", "echo-agent.js"]
      })
    );

    const status = handleControlCommand(session, control("/np status"));
    expect(status.forwardToAgent).toBe(false);
    expect(status.messages.join("\n")).toContain("status=attached");
    expect(status.messages.join("\n")).toContain("proofArtifactsWritten=false");
    session = status.session;

    const checkpoint = handleControlCommand(session, control("/np checkpoint"));
    expect(checkpoint.forwardToAgent).toBe(false);
    expect(checkpoint.messages.join("\n")).toContain("placeholderOnly=true");
    expect(checkpoint.session.checkpointCount).toBe(1);
    session = checkpoint.session;

    const exit = handleControlCommand(session, control("/np exit"));
    expect(exit.forwardToAgent).toBe(false);
    expect(exit.shouldStopInput).toBe(true);
    expect(exit.session.status).toBe("exiting");
    expect(exit.session.proofArtifactsWritten).toBe(false);
  });

  it("returns controlled errors for unknown /np commands", () => {
    const session = markAttached(
      createSession({
        agentCommand: ["node", "echo-agent.js"]
      })
    );
    const result = handleControlCommand(session, control("/np gate"));
    expect(result.forwardToAgent).toBe(false);
    expect(result.messages.join("\n")).toMatch(/unknown \/np command: \/np gate/);
    expect(result.session.lastControlMessage).toMatch(/unknown \/np command/);
  });

  it("records launch failure without claiming proof artifacts", () => {
    const session = markLaunchFailed(
      createSession({ agentCommand: ["missing-binary"] }),
      "spawn ENOENT"
    );
    expect(session.status).toBe("failed");
    expect(session.lastError).toBe("spawn ENOENT");
    expect(session.proofArtifactsWritten).toBe(false);
  });
});
