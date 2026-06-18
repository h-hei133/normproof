import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { EventStreamMessage } from "../contracts/interface-contracts.js";

function sanitizeMetadata(metadata?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!metadata) return undefined;
  const sanitized: Record<string, unknown> = {};
  const allowedKeys = new Set([
    "evidenceId", "path", "present", "byteSize", "hash", "authority", "status",
    "obligationId", "proofGap", "kind", "id", "message", "source", "level", "timestamp",
    "model", "normProfile", "contextVolume", "tools", "gateStatus", "mode", "exitCode",
    "openObligationsCount", "didBlock", "wouldBlock", "command", "runId", "title",
    "blocking", "evidenceIds", "reason", "summary", "createdBy", "actual", "required"
  ]);

  for (const [key, value] of Object.entries(metadata)) {
    if (!allowedKeys.has(key)) {
      continue;
    }
    if (typeof value === "string") {
      if (value.length > 200) {
        sanitized[key] = value.slice(0, 200) + "... (truncated)";
      } else {
        sanitized[key] = value;
      }
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map((item) => {
        if (typeof item === "string") {
          return item.length > 200 ? item.slice(0, 200) + "... (truncated)" : item;
        }
        if (typeof item === "object" && item !== null) {
          return sanitizeMetadata(item as Record<string, unknown>);
        }
        return item;
      });
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizeMetadata(value as Record<string, unknown>);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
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
      metadata: sanitizeMetadata(metadata)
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
