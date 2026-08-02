import type { EventEmitter } from "node:events";
import type { Readable, Writable } from "node:stream";
import {
  inspectLinuxProcessVisibility,
  type ProcessVisibilityInspection
} from "../lease.js";

export type TerminalPreflightErrorCode =
  | "terminal_unsupported_platform"
  | "terminal_unsupported_architecture"
  | "terminal_input_not_tty"
  | "terminal_output_not_tty"
  | "terminal_error_not_tty"
  | "terminal_raw_mode_unavailable"
  | "terminal_dimensions_unavailable"
  | "terminal_process_visibility_unavailable";

export class TerminalPreflightError extends Error {
  readonly code: TerminalPreflightErrorCode;

  constructor(code: TerminalPreflightErrorCode, message: string) {
    super(message);
    this.name = "TerminalPreflightError";
    this.code = code;
  }
}

type TerminalInput = Readable & {
  isTTY?: boolean;
  isRaw?: boolean;
  setRawMode?: (enabled: boolean) => unknown;
};

type TerminalOutput = Writable & {
  isTTY?: boolean;
  columns?: number;
  rows?: number;
};

export type TerminalDimensions = {
  columns: number;
  rows: number;
};

export type TerminalRestoration =
  | { status: "restored" }
  | { status: "failed"; error: string };

export class TerminalActivationError extends Error {
  readonly restoration: TerminalRestoration;

  constructor(message: string, restoration: TerminalRestoration) {
    super(message);
    this.name = "TerminalActivationError";
    this.restoration = restoration;
  }
}

function dimensions(output: TerminalOutput): TerminalDimensions {
  if (
    !Number.isSafeInteger(output.columns)
    || !Number.isSafeInteger(output.rows)
    || (output.columns ?? 0) < 1
    || (output.rows ?? 0) < 1
  ) {
    throw new TerminalPreflightError(
      "terminal_dimensions_unavailable",
      "terminal dimensions are unavailable"
    );
  }
  return { columns: output.columns!, rows: output.rows! };
}

export function inspectOuterTerminal(
  input: TerminalInput,
  output: TerminalOutput,
  errorOutput?: Writable & Pick<TerminalOutput, "isTTY">,
  inspectProcessVisibility: () => ProcessVisibilityInspection = inspectLinuxProcessVisibility
): TerminalDimensions {
  if (process.platform !== "linux") {
    throw new TerminalPreflightError(
      "terminal_unsupported_platform",
      "terminal attachment is supported only on Linux"
    );
  }
  if (process.arch !== "x64" && process.arch !== "arm64") {
    throw new TerminalPreflightError(
      "terminal_unsupported_architecture",
      `terminal attachment is unavailable on Linux ${process.arch}`
    );
  }
  if (input.isTTY !== true) {
    throw new TerminalPreflightError("terminal_input_not_tty", "terminal input is not a TTY");
  }
  if (output.isTTY !== true) {
    throw new TerminalPreflightError("terminal_output_not_tty", "terminal output is not a TTY");
  }
  if (errorOutput !== undefined && errorOutput.isTTY !== true) {
    throw new TerminalPreflightError(
      "terminal_error_not_tty",
      "terminal diagnostic output is not a TTY"
    );
  }
  if (typeof input.setRawMode !== "function") {
    throw new TerminalPreflightError(
      "terminal_raw_mode_unavailable",
      "terminal input cannot enter raw mode"
    );
  }
  const terminalDimensions = dimensions(output);
  if (inspectProcessVisibility().status !== "available") {
    throw new TerminalPreflightError(
      "terminal_process_visibility_unavailable",
      "Linux procfs visibility is insufficient to settle the controlled process session"
    );
  }
  return terminalDimensions;
}

export function createOuterTerminalLifecycle(input: {
  input: TerminalInput;
  output: TerminalOutput;
  resizeEvents?: Pick<EventEmitter, "on" | "off">;
  writeInput: (data: Buffer) => void;
  resize: (columns: number, rows: number) => void;
  onFailure?: (error: Error) => void;
}): {
  initialDimensions: TerminalDimensions;
  dispose: () => TerminalRestoration;
} {
  const initialDimensions = inspectOuterTerminal(input.input, input.output);
  const originalRaw = input.input.isRaw === true;
  const originalFlowing = input.input.readableFlowing;
  const resizeEvents = input.resizeEvents ?? process;
  let restoration: TerminalRestoration | null = null;

  const reportFailure = (error: unknown): void => {
    try {
      input.onFailure?.(error instanceof Error ? error : new Error(String(error)));
    } catch {
      // The terminal lifecycle must not throw from an asynchronous handler.
    }
  };

  const onData = (data: string | Buffer): void => {
    try {
      input.writeInput(Buffer.isBuffer(data) ? data : Buffer.from(data));
    } catch (error) {
      reportFailure(error);
    }
  };
  const onResize = (): void => {
    try {
      const next = dimensions(input.output);
      input.resize(next.columns, next.rows);
    } catch (error) {
      reportFailure(error);
    }
  };
  const onInputError = (error: Error): void => reportFailure(error);

  try {
    input.input.setRawMode!(true);
  } catch (error) {
    let activationRestoration: TerminalRestoration;
    try {
      input.input.setRawMode!(originalRaw);
      if (originalFlowing !== true) input.input.pause();
      activationRestoration = { status: "restored" };
    } catch (restorationError) {
      activationRestoration = {
        status: "failed",
        error: restorationError instanceof Error
          ? restorationError.message
          : String(restorationError)
      };
    }
    throw new TerminalActivationError(
      error instanceof Error ? error.message : String(error),
      activationRestoration
    );
  }
  input.input.on("data", onData);
  input.input.on("error", onInputError);
  resizeEvents.on("SIGWINCH", onResize);

  return {
    initialDimensions,
    dispose: () => {
      if (restoration !== null) return restoration;
      input.input.off("data", onData);
      input.input.off("error", onInputError);
      resizeEvents.off("SIGWINCH", onResize);
      try {
        input.input.setRawMode!(originalRaw);
        if (originalFlowing !== true) input.input.pause();
        restoration = { status: "restored" };
      } catch (error) {
        restoration = {
          status: "failed",
          error: error instanceof Error ? error.message : String(error)
        };
      }
      return restoration;
    }
  };
}
