import { spawn } from "node:child_process";
import { once } from "node:events";
import { describe, expect, it } from "vitest";
import { createPipeAgentSession } from "../../../src/adapters/cli-supervisor/session-lifecycle/agent-session/pipe.js";

describe("pipe Agent session", () => {
  it("declares only the capabilities owned by the current line session", async () => {
    const child = spawn(process.execPath, ["-e", "process.stdin.resume()"], {
      stdio: ["pipe", "pipe", "pipe"]
    });
    const session = createPipeAgentSession(child);
    expect(session.transport).toEqual({
      kind: "pipe",
      inputOwnership: "supervisor_line_input",
      capabilities: {
        lineInput: true,
        explicitPacketDelivery: true,
        signalRequests: true,
        stdout: true,
        stderr: true,
        resize: false
      }
    });
    session.sendSignal("SIGKILL");
    await once(child, "close");
  });

  it("owns ordinary child input without changing line bytes", async () => {
    const child = spawn(process.execPath, ["-e", [
      "process.stdin.setEncoding('utf8')",
      "process.stdin.once('data', value => process.stdout.write(value))"
    ].join(";")], { stdio: ["pipe", "pipe", "pipe"] });
    const session = createPipeAgentSession(child);
    const output = once(child.stdout, "data");
    session.writeInput("hello\n");
    expect(String((await output)[0])).toBe("hello\n");
    session.closeInput();
    await once(child, "close");
  });
});
