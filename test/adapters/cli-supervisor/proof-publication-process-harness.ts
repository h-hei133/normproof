import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { fileURLToPath } from "node:url";

export type PublicationProcessMode = "publish" | "recover" | "inspect";
export type PublicationProcessBoundary =
  | "pending_ready"
  | "mutation_acquired"
  | "committed_ready"
  | "current_created"
  | "uncertainty_durable"
  | "current_durable"
  | "settlement_durable"
  | "recovery_ready";

export type PublicationProcessEvent = Readonly<{
  type: "ready" | "boundary" | "result" | "error";
  mode?: PublicationProcessMode;
  boundary?: PublicationProcessBoundary;
  message?: string;
  [key: string]: unknown;
}>;

const WORKER_PATH = fileURLToPath(
  new URL("../../fixtures/proof-publication-process-worker.ts", import.meta.url)
);
const STARTUP_DEADLINE_MS = 30_000;
const EVENT_DEADLINE_MS = 20_000;
const EXIT_DEADLINE_MS = 10_000;

type ExitStatus = Readonly<{
  code: number | null;
  signal: NodeJS.Signals | null;
}>;

export class PublicationProcess {
  readonly child: ChildProcessWithoutNullStreams;
  readonly events: PublicationProcessEvent[] = [];
  #stderr = "";
  #stdoutRemainder = "";
  #waiters = new Set<{
    predicate: (event: PublicationProcessEvent) => boolean;
    resolve: (event: PublicationProcessEvent) => void;
  }>();
  #exited = false;
  #exitStatus: ExitStatus | null = null;
  #resolveExit!: (status: ExitStatus) => void;
  #exitPromise: Promise<ExitStatus>;

  constructor(input: {
    mode: PublicationProcessMode;
    manifestPath: string;
    profileResourceRoot: string;
    boundaries?: readonly Exclude<PublicationProcessBoundary, "recovery_ready">[];
  }) {
    const encoded = Buffer.from(JSON.stringify(input), "utf8").toString("base64url");
    this.child = spawn(process.execPath, ["--import", "tsx", WORKER_PATH, encoded], {
      cwd: process.cwd(),
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.#exitPromise = new Promise((resolve) => {
      this.#resolveExit = resolve;
    });
    this.child.stdout.setEncoding("utf8");
    this.child.stderr.setEncoding("utf8");
    this.child.stdout.on("data", this.#onStdout);
    this.child.stderr.on("data", this.#onStderr);
    this.child.once("close", this.#onClose);
    this.child.once("error", this.#onError);
  }

  get stderr(): string {
    return this.#stderr;
  }

  async waitForReady(): Promise<PublicationProcessEvent> {
    return this.waitForEvent(
      (event) => event.type === "ready",
      STARTUP_DEADLINE_MS,
      "worker startup"
    );
  }

  async waitForBoundary(boundary: PublicationProcessBoundary): Promise<PublicationProcessEvent> {
    return this.waitForEvent(
      (event) => event.type === "boundary" && event.boundary === boundary,
      EVENT_DEADLINE_MS,
      `boundary ${boundary}`
    );
  }

  async waitForResult(): Promise<PublicationProcessEvent> {
    return this.waitForEvent(
      (event) => event.type === "result",
      EVENT_DEADLINE_MS,
      "worker result"
    );
  }

  sendStart(): void {
    this.#send({ type: "start" });
  }

  release(boundary: PublicationProcessBoundary): void {
    this.#send({ type: "release", boundary });
  }

  async killAt(boundary: Exclude<PublicationProcessBoundary, "recovery_ready">): Promise<ExitStatus> {
    await this.waitForBoundary(boundary);
    if (!this.child.kill("SIGKILL")) throw new Error(`failed to send SIGKILL at ${boundary}`);
    const status = await this.waitForExit(EXIT_DEADLINE_MS);
    if (status.signal !== "SIGKILL") {
      throw new Error(`expected SIGKILL exit at ${boundary}, received ${JSON.stringify(status)}`);
    }
    return status;
  }

  async waitForExit(deadlineMs = EXIT_DEADLINE_MS): Promise<ExitStatus> {
    if (this.#exitStatus !== null) return this.#exitStatus;
    return this.#bounded(this.#exitPromise, deadlineMs, "worker exit");
  }

  async dispose(): Promise<void> {
    this.#waiters.clear();
    if (!this.#exited) this.child.kill("SIGKILL");
    await this.waitForExit(EXIT_DEADLINE_MS).catch(() => undefined);
    if (!this.child.stdin.destroyed) this.child.stdin.end();
    this.child.stdout.off("data", this.#onStdout);
    this.child.stderr.off("data", this.#onStderr);
    this.child.off("close", this.#onClose);
    this.child.off("error", this.#onError);
    this.child.stdout.destroy();
    this.child.stderr.destroy();
    this.child.stdin.destroy();
  }

  async waitForEvent(
    predicate: (event: PublicationProcessEvent) => boolean,
    deadlineMs: number,
    label: string
  ): Promise<PublicationProcessEvent> {
    const existing = this.events.find(predicate);
    if (existing !== undefined) return existing;
    const eventPromise = new Promise<PublicationProcessEvent>((resolve) => {
      this.#waiters.add({ predicate, resolve });
    });
    const beforeExit = Promise.race([
      eventPromise,
      this.#exitPromise.then((status) => {
        throw new Error(`${label} unavailable after worker exit ${JSON.stringify(status)}; stderr=${this.#stderr}`);
      })
    ]);
    return this.#bounded(beforeExit, deadlineMs, label);
  }

  #send(message: object): void {
    if (this.#exited || this.child.stdin.destroyed) {
      throw new Error(`cannot send to exited worker: ${JSON.stringify(this.#exitStatus)}`);
    }
    this.child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  #bounded<T>(promise: Promise<T>, deadlineMs: number, label: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`${label} exceeded ${deadlineMs}ms; stderr=${this.#stderr}`));
      }, deadlineMs);
      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          clearTimeout(timer);
          reject(error);
        }
      );
    });
  }

  #recordEvent(event: PublicationProcessEvent): void {
    this.events.push(event);
    for (const waiter of this.#waiters) {
      if (!waiter.predicate(event)) continue;
      this.#waiters.delete(waiter);
      waiter.resolve(event);
    }
  }

  #onStdout = (chunk: string): void => {
    this.#stdoutRemainder += chunk;
    for (;;) {
      const newline = this.#stdoutRemainder.indexOf("\n");
      if (newline < 0) break;
      const line = this.#stdoutRemainder.slice(0, newline);
      this.#stdoutRemainder = this.#stdoutRemainder.slice(newline + 1);
      if (line.length === 0) continue;
      try {
        this.#recordEvent(JSON.parse(line) as PublicationProcessEvent);
      } catch {
        this.#recordEvent({ type: "error", message: `invalid worker event: ${line}` });
      }
    }
  };

  #onStderr = (chunk: string): void => {
    this.#stderr += chunk;
  };

  #onClose = (code: number | null, signal: NodeJS.Signals | null): void => {
    this.#exited = true;
    this.#exitStatus = { code, signal };
    this.#resolveExit(this.#exitStatus);
  };

  #onError = (error: Error): void => {
    this.#recordEvent({ type: "error", message: error.message });
  };
}
