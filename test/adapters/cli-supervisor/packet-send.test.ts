import { EventEmitter } from "node:events";
import { PassThrough, type Writable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { writePacketToChild } from "../../../src/adapters/cli-supervisor/packet-delivery/send.js";

afterEach(() => {
  vi.useRealTimers();
});

describe("controlled packet child input", () => {
  it("writes the exact projection and settles from the write callback", async () => {
    const stdin = new PassThrough();
    let written = "";
    stdin.on("data", (chunk) => { written += chunk.toString(); });

    const result = await writePacketToChild({ stdin, projection: "packet\n" });

    expect(result).toEqual({ status: "sent" });
    expect(written).toBe("packet\n");
  });

  it("rejects unavailable or closed child input", async () => {
    expect(await writePacketToChild({ stdin: null, projection: "packet\n" })).toMatchObject({
      status: "failed",
      reason: "child_input_closed"
    });
    const stdin = new PassThrough();
    stdin.end();
    expect(await writePacketToChild({ stdin, projection: "packet\n" })).toMatchObject({
      status: "failed",
      reason: "child_input_closed"
    });
  });

  it("converts synchronous and callback stream errors into controlled failures", async () => {
    const synchronous = new EventEmitter() as Writable;
    Object.assign(synchronous, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: () => { throw new Error("sync write failed"); }
    });
    expect(await writePacketToChild({ stdin: synchronous, projection: "packet\n" })).toMatchObject({
      status: "failed",
      reason: "child_input_error",
      message: expect.stringContaining("sync write failed")
    });

    const callback = new EventEmitter() as Writable;
    Object.assign(callback, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: (_text: string, done: (error?: Error) => void) => {
        queueMicrotask(() => done(new Error("callback write failed")));
        return true;
      }
    });
    expect(await writePacketToChild({ stdin: callback, projection: "packet\n" })).toMatchObject({
      status: "failed",
      reason: "child_input_error",
      message: expect.stringContaining("callback write failed")
    });
  });

  it("waits for drain after backpressure before reporting sent", async () => {
    const stdin = new EventEmitter() as Writable;
    let callback: (() => void) | undefined;
    Object.assign(stdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: (_text: string, done: () => void) => {
        callback = done;
        return false;
      }
    });
    let settled = false;
    const pending = writePacketToChild({ stdin, projection: "packet\n" }).then((result) => {
      settled = true;
      return result;
    });
    callback?.();
    await Promise.resolve();
    expect(settled).toBe(false);
    stdin.emit("drain");
    await expect(pending).resolves.toEqual({ status: "sent" });
  });

  it("fails exactly once when child settlement begins during a write", async () => {
    const stdin = new EventEmitter() as Writable;
    Object.assign(stdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: () => false
    });
    const settlement = new AbortController();
    const pending = writePacketToChild({
      stdin,
      projection: "packet\n",
      settlementSignal: settlement.signal
    });
    settlement.abort();
    stdin.emit("drain");
    await expect(pending).resolves.toMatchObject({
      status: "failed",
      reason: "child_settlement_started"
    });
  });

  it("returns unknown when the write deadline expires before callback or drain", async () => {
    vi.useFakeTimers();
    const stdin = new EventEmitter() as Writable;
    Object.assign(stdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: () => false
    });
    const pending = writePacketToChild({
      stdin,
      projection: "packet\n",
      writeDeadlineMs: 25
    });
    await vi.advanceTimersByTimeAsync(25);
    await expect(pending).resolves.toMatchObject({
      status: "unknown",
      reason: "write_outcome_unknown",
      message: expect.stringContaining("partial child input cannot be ruled out")
    });
    // Late events after deadline must not change the settled outcome.
    stdin.emit("drain");
    stdin.emit("close");
    await expect(pending).resolves.toMatchObject({ status: "unknown" });
  });

  it("still reports sent when callback and drain complete before the deadline", async () => {
    vi.useFakeTimers();
    const stdin = new EventEmitter() as Writable;
    let callback: (() => void) | undefined;
    Object.assign(stdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: (_text: string, done: () => void) => {
        callback = done;
        return false;
      }
    });
    const pending = writePacketToChild({
      stdin,
      projection: "packet\n",
      writeDeadlineMs: 100
    });
    callback?.();
    stdin.emit("drain");
    await expect(pending).resolves.toEqual({ status: "sent" });
    await vi.advanceTimersByTimeAsync(100);
    await expect(pending).resolves.toEqual({ status: "sent" });
  });

  it("still reports failed for definitive stream failure before the deadline", async () => {
    vi.useFakeTimers();
    const stdin = new EventEmitter() as Writable;
    Object.assign(stdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: () => false
    });
    const pending = writePacketToChild({
      stdin,
      projection: "packet\n",
      writeDeadlineMs: 100
    });
    stdin.emit("error", new Error("stream failed"));
    await expect(pending).resolves.toMatchObject({
      status: "failed",
      reason: "child_input_error"
    });
  });

  it("removes deadline timers after every settled result", async () => {
    vi.useFakeTimers();
    const stdin = new PassThrough();
    const pending = writePacketToChild({
      stdin,
      projection: "packet\n",
      writeDeadlineMs: 50
    });
    await expect(pending).resolves.toEqual({ status: "sent" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("settles an active write once when stdin errors and ignores a second error", async () => {
    const stdin = new EventEmitter() as Writable;
    Object.assign(stdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: () => false
    });
    // Lifecycle-style absorber remains after the write-scoped listener is removed.
    stdin.on("error", () => undefined);
    const pending = writePacketToChild({
      stdin,
      projection: "packet\n",
      writeDeadlineMs: 500
    });
    stdin.emit("error", new Error("first write error"));
    await expect(pending).resolves.toMatchObject({
      status: "failed",
      reason: "child_input_error",
      message: expect.stringContaining("first write error")
    });
    // Second error must not re-settle the write outcome.
    stdin.emit("error", new Error("second write error"));
    await expect(pending).resolves.toMatchObject({ reason: "child_input_error" });
  });
});
