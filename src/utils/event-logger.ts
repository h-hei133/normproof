import type { EventStreamMessage } from "../contracts/interface-contracts.js";

export class EventLogger {
  private events: EventStreamMessage[] = [];

  log(
    level: "info" | "warn" | "error",
    source: string,
    message: string,
    metadata?: Record<string, unknown>
  ): void {
    const event: EventStreamMessage = {
      timestamp: new Date().toISOString(),
      level,
      source,
      message,
      metadata
    };
    this.events.push(event);

    if (level === "error") {
      console.error(`[${event.timestamp}] [${source}] [${level.toUpperCase()}] ${message}`);
    } else {
      console.log(`[${event.timestamp}] [${source}] [${level.toUpperCase()}] ${message}`);
    }
  }

  info(source: string, message: string, metadata?: Record<string, unknown>): void {
    this.log("info", source, message, metadata);
  }

  warn(source: string, message: string, metadata?: Record<string, unknown>): void {
    this.log("warn", source, message, metadata);
  }

  error(source: string, message: string, metadata?: Record<string, unknown>): void {
    this.log("error", source, message, metadata);
  }

  getEvents(): EventStreamMessage[] {
    return [...this.events];
  }

  clear(): void {
    this.events = [];
  }
}

export const logger = new EventLogger();
