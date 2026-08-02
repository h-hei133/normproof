import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import {
  createOuterTerminalLifecycle,
  inspectOuterTerminal
} from "../../../src/adapters/cli-supervisor/session-lifecycle/agent-session/outer-terminal.js";

type TestInput = PassThrough & {
  isTTY: boolean;
  isRaw: boolean;
  setRawMode: (enabled: boolean) => TestInput;
};

type TestOutput = PassThrough & {
  isTTY: boolean;
  columns: number;
  rows: number;
};

function terminalFixture() {
  const input = new PassThrough() as TestInput;
  input.isTTY = true;
  input.isRaw = false;
  input.setRawMode = vi.fn((enabled: boolean) => {
    input.isRaw = enabled;
    return input;
  });
  const output = new PassThrough() as TestOutput;
  output.isTTY = true;
  output.columns = 80;
  output.rows = 24;
  return { input, output };
}

describe("outer terminal lifecycle", () => {
  it("rejects missing TTY capabilities and dimensions before attachment", () => {
    const { input, output } = terminalFixture();
    input.isTTY = false;
    expect(() => inspectOuterTerminal(input, output)).toThrowError(
      expect.objectContaining({ code: "terminal_input_not_tty" })
    );

    input.isTTY = true;
    output.columns = 0;
    expect(() => inspectOuterTerminal(input, output)).toThrowError(
      expect.objectContaining({ code: "terminal_dimensions_unavailable" })
    );
  });

  it("rejects incomplete Linux process visibility before raw mode activation", () => {
    const { input, output } = terminalFixture();

    expect(() => inspectOuterTerminal(
      input,
      output,
      undefined,
      () => ({ status: "inspection_failed" })
    )).toThrowError(expect.objectContaining({
      code: "terminal_process_visibility_unavailable"
    }));
    expect(input.setRawMode).not.toHaveBeenCalled();
  });

  it("rejects Linux architectures without a packaged PTY runtime", () => {
    const { input, output } = terminalFixture();
    const architecture = vi.spyOn(process, "arch", "get").mockReturnValue("s390x");
    try {
      expect(() => inspectOuterTerminal(input, output)).toThrowError(
        expect.objectContaining({ code: "terminal_unsupported_architecture" })
      );
    } finally {
      architecture.mockRestore();
    }
  });

  it("owns raw bytes and resize until idempotent restoration", () => {
    const { input, output } = terminalFixture();
    const resizeEvents = new EventEmitter();
    const bytes: Buffer[] = [];
    const dimensions: Array<{ columns: number; rows: number }> = [];
    const lifecycle = createOuterTerminalLifecycle({
      input,
      output,
      resizeEvents,
      writeInput: (data) => bytes.push(Buffer.from(data)),
      resize: (columns, rows) => dimensions.push({ columns, rows })
    });

    expect(lifecycle.initialDimensions).toEqual({ columns: 80, rows: 24 });
    expect(input.setRawMode).toHaveBeenCalledWith(true);
    input.write(Buffer.from([0, 1, 2, 13, 255]));
    expect(Buffer.concat(bytes)).toEqual(Buffer.from([0, 1, 2, 13, 255]));

    output.columns = 132;
    output.rows = 43;
    resizeEvents.emit("SIGWINCH");
    expect(dimensions).toEqual([{ columns: 132, rows: 43 }]);

    expect(lifecycle.dispose()).toEqual({ status: "restored" });
    expect(lifecycle.dispose()).toEqual({ status: "restored" });
    expect(input.setRawMode).toHaveBeenLastCalledWith(false);
    expect(input.listenerCount("data")).toBe(0);
    expect(resizeEvents.listenerCount("SIGWINCH")).toBe(0);
  });

  it("reports restoration failure and never converts it to success", () => {
    const { input, output } = terminalFixture();
    const resizeEvents = new EventEmitter();
    input.setRawMode = vi.fn((enabled: boolean) => {
      if (!enabled) throw new Error("restore denied");
      input.isRaw = true;
      return input;
    });
    const lifecycle = createOuterTerminalLifecycle({
      input,
      output,
      resizeEvents,
      writeInput: () => undefined,
      resize: () => undefined
    });

    expect(lifecycle.dispose()).toEqual({ status: "failed", error: "restore denied" });
    expect(lifecycle.dispose()).toEqual({ status: "failed", error: "restore denied" });
    expect(input.listenerCount("data")).toBe(0);
    expect(resizeEvents.listenerCount("SIGWINCH")).toBe(0);
  });

  it("reports input, resize, and stream failures without throwing from handlers", () => {
    const { input, output } = terminalFixture();
    const resizeEvents = new EventEmitter();
    const failures: string[] = [];
    const lifecycle = createOuterTerminalLifecycle({
      input,
      output,
      resizeEvents,
      writeInput: () => { throw new Error("input forwarding denied"); },
      resize: () => { throw new Error("resize denied"); },
      onFailure: (error) => failures.push(error.message)
    });

    expect(() => input.write("bytes")).not.toThrow();
    expect(() => resizeEvents.emit("SIGWINCH")).not.toThrow();
    expect(() => input.emit("error", new Error("outer input failed"))).not.toThrow();
    expect(failures).toEqual([
      "input forwarding denied",
      "resize denied",
      "outer input failed"
    ]);
    expect(lifecycle.dispose()).toEqual({ status: "restored" });
    expect(input.listenerCount("error")).toBe(0);
  });

  it("restores a partially changed raw mode when activation throws", () => {
    const { input, output } = terminalFixture();
    input.setRawMode = vi.fn((enabled: boolean) => {
      input.isRaw = enabled;
      if (enabled) throw new Error("activation denied");
      return input;
    });

    expect(() => createOuterTerminalLifecycle({
      input,
      output,
      writeInput: () => undefined,
      resize: () => undefined
    })).toThrowError(expect.objectContaining({
      restoration: { status: "restored" }
    }));
    expect(input.isRaw).toBe(false);
    expect(input.listenerCount("data")).toBe(0);
    expect(input.listenerCount("error")).toBe(0);
  });

  it("preserves restoration failure from partial activation", () => {
    const { input, output } = terminalFixture();
    input.setRawMode = vi.fn((enabled: boolean) => {
      input.isRaw = enabled;
      throw new Error(enabled ? "activation denied" : "restoration denied");
    });

    expect(() => createOuterTerminalLifecycle({
      input,
      output,
      writeInput: () => undefined,
      resize: () => undefined
    })).toThrowError(expect.objectContaining({
      restoration: { status: "failed", error: "restoration denied" }
    }));
  });
});
