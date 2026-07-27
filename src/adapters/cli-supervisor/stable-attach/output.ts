import { Writable } from "node:stream";
import { StringDecoder } from "node:string_decoder";
import type { ControlActionResult } from "../control-actions.js";
import { resolvePublicationOperatorGuidance } from "../proof-publication/operator-guidance.js";

export const STABLE_ATTACH_SCHEMA = "normproof.attach.event";

export type StableAttachEvent = {
  schema: typeof STABLE_ATTACH_SCHEMA;
  event:
    | "attach_started"
    | "child_stdout"
    | "child_stderr"
    | "supervisor_output"
    | "command_result"
    | "child_exit"
    | "attach_exit"
    | "attach_error";
  code?: string;
  reason?: string;
  data: Readonly<Record<string, unknown>>;
};

export type StableEventWriter = {
  emit: (event: Omit<StableAttachEvent, "schema">) => void;
  stream: (event: "child_stdout" | "child_stderr" | "supervisor_output") => Writable;
  commandResult: (result: ControlActionResult) => void;
  finishStreams: () => Promise<void>;
  flush: () => Promise<void>;
  dispose: () => void;
};

function publicCommandResult(result: ControlActionResult): Omit<StableAttachEvent, "schema" | "event"> {
  if (result.operation === "publish" || result.operation === "recover_publication") {
    const publication = result.result;
    const guidance = resolvePublicationOperatorGuidance(publication);
    return {
      ...(publication.storeReason === null ? {} : { reason: publication.storeReason }),
      data: {
        operation: publication.operation,
        outcome: publication.operationOutcome,
        storeStatus: publication.storeStatus,
        storeReason: publication.storeReason,
        inspectionStatus: publication.inspectionStatus,
        mutationRestriction: publication.mutationRestriction,
        recoveryRequired: publication.recoveryRequired,
        durableMutationPerformed: publication.durableMutationPerformed,
        operatorCondition: guidance.condition,
        operatorAction: guidance.operatorAction,
        proofAuthorityExists: guidance.proofAuthorityExists,
        mutationsBlocked: guidance.mutationsBlocked,
        durableMutationMayHaveOccurred: guidance.durableMutationMayHaveOccurred,
        allowedPublicationCommand: guidance.allowedPublicationCommand,
        retrySafety: guidance.retrySafety,
        manualIntervention: guidance.manualIntervention
      }
    };
  }
  return {
    data: {
      operation: result.operation,
      outcome: result.output
    }
  };
}

export function createStableEventWriter(
  output: Writable,
  onFailure: (error: Error) => void = () => undefined
): StableEventWriter {
  let failure: Error | null = null;
  const pending = new Set<{ promise: Promise<void>; resolve: () => void }>();
  const streams = new Set<Writable>();
  const fail = (error: Error): void => {
    if (failure !== null) return;
    failure = error;
    onFailure(error);
    for (const item of pending) item.resolve();
  };
  const onOutputError = (error: Error): void => fail(error);
  output.on("error", onOutputError);

  const writeEvent = (event: Omit<StableAttachEvent, "schema">): Promise<void> => {
    if (failure !== null) return Promise.resolve();
    let resolveWrite!: () => void;
    const item = {
      promise: new Promise<void>((resolve) => { resolveWrite = resolve; }),
      resolve: (): void => undefined
    };
    item.resolve = () => {
      if (!pending.delete(item)) return;
      resolveWrite();
    };
    pending.add(item);
    try {
      output.write(
        `${JSON.stringify({ schema: STABLE_ATTACH_SCHEMA, ...event })}\n`,
        (error) => {
          if (error) fail(error);
          item.resolve();
        }
      );
    } catch (error) {
      fail(error instanceof Error ? error : new Error(String(error)));
      item.resolve();
    }
    return item.promise;
  };
  const emit = (event: Omit<StableAttachEvent, "schema">): void => {
    void writeEvent(event);
  };
  return {
    emit,
    stream: (event) => {
      const decoder = new StringDecoder("utf8");
      const stream = new Writable({
        highWaterMark: 1,
        write(chunk, encoding, callback) {
          try {
            const text = decoder.write(
              Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding)
            );
            if (text.length === 0) callback();
            else void writeEvent({ event, data: { text } }).then(() => callback());
          } catch (error) {
            callback(error instanceof Error ? error : new Error(String(error)));
          }
        },
        final(callback) {
          const text = decoder.end();
          if (text.length === 0) callback();
          else void writeEvent({ event, data: { text } }).then(() => callback());
        }
      });
      streams.add(stream);
      return stream;
    },
    commandResult: (result) => emit({ event: "command_result", ...publicCommandResult(result) }),
    finishStreams: async () => {
      await Promise.all([...streams].map((stream) => new Promise<void>((resolve) => {
        if (stream.destroyed || stream.writableEnded) resolve();
        else stream.end(resolve);
      })));
    },
    flush: async () => {
      await Promise.all([...pending].map(({ promise }) => promise));
    },
    dispose: () => {
      for (const stream of streams) stream.destroy();
      streams.clear();
      output.off("error", onOutputError);
      for (const item of pending) item.resolve();
    }
  };
}
