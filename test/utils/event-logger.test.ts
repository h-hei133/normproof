import { describe, expect, it } from "vitest";
import { EventLogger } from "../../src/utils/event-logger.js";

describe("EventLogger", () => {
  it("logs messages and accumulates them in memory", async () => {
    const logger = new EventLogger();
    expect(logger.getEvents()).toEqual([]);

    logger.info("core", "Testing info log", { test: true });
    logger.warn("binding", "Testing warn log");
    logger.error("check-run", "Testing error log");

    const events = logger.getEvents();
    expect(events.length).toBe(3);

    expect(events[0]).toMatchObject({
      level: "info",
      source: "core",
      message: "Testing info log",
      metadata: { test: true }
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
});
