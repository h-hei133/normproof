import { describe, expect, it } from "vitest";
import { EventLogger } from "../../src/utils/event-logger.js";

describe("EventLogger", () => {
  it("logs messages and accumulates them in memory", async () => {
    const logger = new EventLogger();
    expect(logger.getEvents()).toEqual([]);

    logger.info("core", "Testing info log", { present: true });
    logger.warn("binding", "Testing warn log");
    logger.error("check-run", "Testing error log");

    const events = logger.getEvents();
    expect(events.length).toBe(3);

    expect(events[0]).toMatchObject({
      level: "info",
      source: "core",
      message: "Testing info log",
      metadata: { present: true }
    });

    expect(events[1]).toMatchObject({
      level: "warn",
      source: "binding",
      message: "Testing warn log"
    });

    expect(events[2]).toMatchObject({
      level: "error",
      source: "check-run",
      message: "Testing error log"
    });

    logger.clear();
    expect(logger.getEvents()).toEqual([]);
  });

  it("strips banned evidence content keys from metadata", () => {
    const logger = new EventLogger();
    logger.info("test", "Event with evidence content", {
      evidenceId: "verification_exit_code",
      path: "evidence/verification-exit-code.txt",
      present: true,
      byteSize: 2,
      content: "0\n",
      text: "some long string",
      value: { nested: "data" },
      output: "verification output text",
      command: "npm run trace-command-fixture",
      finalAnswer: "simulated final answer",
      blocking: true
    });

    const events = logger.getEvents();
    expect(events).toHaveLength(1);
    const metadata = events[0].metadata!;
    expect(metadata).not.toHaveProperty("content");
    expect(metadata).not.toHaveProperty("text");
    expect(metadata).not.toHaveProperty("value");
    expect(metadata).not.toHaveProperty("output");
    expect(metadata).not.toHaveProperty("command");
    expect(metadata).not.toHaveProperty("finalAnswer");
    expect(metadata).toHaveProperty("evidenceId");
    expect(metadata).toHaveProperty("path");
    expect(metadata).toHaveProperty("present");
    expect(metadata).toHaveProperty("byteSize");
    expect(metadata).toHaveProperty("blocking");
  });

  it("truncates long string values in metadata", () => {
    const logger = new EventLogger();
    const longReason = "x".repeat(500);
    const longPath = "y".repeat(500);
    logger.info("test", "Event with long data", { reason: longReason, path: longPath });

    const events = logger.getEvents();
    expect(events).toHaveLength(1);

    // Prose key (reason) should be truncated to 100 chars
    const reasonField = events[0].metadata!.reason as string;
    expect(reasonField.length).toBeLessThanOrEqual(115); // 100 + "... (truncated)"
    expect(reasonField).toContain("(truncated)");

    // Allowed non-prose key (path) should be truncated to 200 chars
    const pathField = events[0].metadata!.path as string;
    expect(pathField.length).toBeLessThanOrEqual(215); // 200 + "... (truncated)"
    expect(pathField).toContain("(truncated)");
  });

  it("strips newlines from prose keys in metadata", () => {
    const logger = new EventLogger();
    logger.info("test", "Event with newlines", {
      reason: "Line1\nLine2\rLine3\r\nLine4"
    });

    const events = logger.getEvents();
    expect(events).toHaveLength(1);
    const reasonField = events[0].metadata!.reason as string;
    expect(reasonField).toBe("Line1 Line2 Line3 Line4");
  });

  it("writes JSONL trace without banned content keys", async () => {
    const { mkdtemp, rm } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const { tmpdir } = await import("node:os");

    const logger = new EventLogger();
    logger.info("test", "Trace event", {
      evidenceId: "large_file",
      path: "evidence/large.txt",
      present: true,
      byteSize: 10000,
      content: "x".repeat(5000),
      finalAnswer: "simulated answer"
    });

    const tmpDir = await mkdtemp(join(tmpdir(), "normproof-trace-test-"));
    const traceFile = join(tmpDir, "run-trace.jsonl");
    try {
      await logger.writeTraceFile(traceFile);
      const { readFile } = await import("node:fs/promises");
      const traceContent = await readFile(traceFile, "utf8");

      expect(traceContent).not.toContain("x".repeat(5000));
      expect(traceContent).not.toContain("simulated answer");
      expect(traceContent).not.toContain('"content"');
      expect(traceContent).not.toContain('"finalAnswer"');
      expect(traceContent).toContain('"evidenceId"');
      expect(traceContent).toContain('"large_file"');
      expect(traceContent).toContain('"byteSize"');
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("does not inflate trace output for large evidence", () => {
    const logger = new EventLogger();
    const largeEvidence = "y".repeat(20000);
    logger.info("test", "Large evidence metadata", {
      byteSize: largeEvidence.length,
      path: "evidence/large.txt",
      present: true,
      content: largeEvidence
    });

    const jsonlLine = JSON.stringify(logger.getEvents()[0]);
    // Trace line should be small regardless of input size
    expect(jsonlLine.length).toBeLessThan(500);
    expect(jsonlLine).not.toContain(largeEvidence);
  });

  it("sanitizes top-level messages by removing newlines and truncating long texts", () => {
    const logger = new EventLogger();
    const longMessage = "a".repeat(500);
    logger.info("test", "Line1\nLine2\rLine3\r\n" + longMessage);

    const events = logger.getEvents();
    expect(events).toHaveLength(1);
    const msg = events[0].message;

    // Check length limit (200 + "... (truncated)" = 215)
    expect(msg.length).toBeLessThanOrEqual(215);
    expect(msg).toContain("(truncated)");
    // Check newlines are replaced by spaces
    expect(msg).toContain("Line1 Line2 Line3");
    expect(msg).not.toContain("\n");
    expect(msg).not.toContain("\r");
  });
});
