import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { EventStreamMessage } from "../contracts/interface-contracts.js";

function scrubMetadata(metadata?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!metadata) return undefined;
  const scrubbed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (typeof value === "string") {
      if (value.length > 500) {
        scrubbed[key] = value.slice(0, 500) + `... (truncated, original length: ${value.length})`;
      } else {
        scrubbed[key] = value;
      }
    } else if (Array.isArray(value)) {
      scrubbed[key] = value.map((item) => {
        if (typeof item === "string" && item.length > 500) {
          return item.slice(0, 500) + `... (truncated, original length: ${item.length})`;
        }
        return item;
      });
    } else if (typeof value === "object" && value !== null) {
      scrubbed[key] = scrubMetadata(value as Record<string, unknown>);
    } else {
      scrubbed[key] = value;
    }
  }
  return scrubbed;
}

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
      metadata: scrubMetadata(metadata)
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

  async writeTraceFile(filePath: string): Promise<void> {
    const jsonlContent = this.events.map((e) => JSON.stringify(e)).join("\n") + "\n";
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, jsonlContent, "utf8");
  }

  clear(): void {
    this.events = [];
  }
}

export const logger = new EventLogger();
