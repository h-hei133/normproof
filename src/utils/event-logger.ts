import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { EventStreamMessage } from "../contracts/base/interface-contracts.js";

function sanitizeMetadata(metadata?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!metadata) return undefined;
  const sanitized: Record<string, unknown> = {};
  const allowedKeys = new Set([
    "evidenceId", "path", "present", "byteSize", "hash", "authority", "status",
    "obligationId", "proofGap", "kind", "id", "message", "source", "level", "timestamp",
    "model", "normProfile", "contextVolume", "tools", "gateStatus", "mode", "exitCode",
    "openObligationsCount", "didBlock", "wouldBlock", "runId", "title",
    "blocking", "evidenceIds", "reason", "summary", "createdBy", "actual", "required", "closureId"
  ]);

  for (const [key, value] of Object.entries(metadata)) {
    if (!allowedKeys.has(key)) {
      continue;
    }
    if (typeof value === "string") {
      const isProseKey = key === "reason" || key === "summary" || key === "message" || key === "title";
      const maxLen = isProseKey ? 100 : 200;
      let cleanValue = value;
      if (isProseKey) {
        cleanValue = value.replace(/\r?\n|\r/g, " ").trim();
      }
      if (cleanValue.length > maxLen) {
        sanitized[key] = cleanValue.slice(0, maxLen) + "... (truncated)";
      } else {
        sanitized[key] = cleanValue;
      }
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map((item) => {
        if (typeof item === "string") {
          const isProseKey = key === "reason" || key === "summary" || key === "message" || key === "title";
          const maxLen = isProseKey ? 100 : 200;
          let cleanValue = item;
          if (isProseKey) {
            cleanValue = item.replace(/\r?\n|\r/g, " ").trim();
          }
          return cleanValue.length > maxLen ? cleanValue.slice(0, maxLen) + "... (truncated)" : cleanValue;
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
    const cleanMessage = message.replace(/\r?\n|\r/g, " ").trim();
    const sanitizedMessage = cleanMessage.length > 200 ? cleanMessage.slice(0, 200) + "... (truncated)" : cleanMessage;

    const event: EventStreamMessage = {
      timestamp: new Date().toISOString(),
      level,
      source,
      message: sanitizedMessage,
      metadata: sanitizeMetadata(metadata)
    };
    this.events.push(event);

    // Every level goes to stderr, never stdout. Stdout is a wire: the judge CLI writes its result
    // document there and a hook writes its decision there, and a host parses that stream. A log line
    // interleaved with a `decision: "block"` body makes the host's parse fail, which silently
    // degrades a block into an allow — a gate that does not gate. Diagnostics belong beside the
    // stream, not in it.
    console.error(`[${event.timestamp}] [${source}] [${level.toUpperCase()}] ${event.message}`);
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
