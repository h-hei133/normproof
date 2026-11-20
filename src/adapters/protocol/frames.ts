import type { Readable, Writable } from "node:stream";

export class FrameError extends Error {}

/** Retain at most one bounded frame while streaming, independent of chunk boundary and size. */
export async function* readFrames(
  input: Readable, maxBytes: number, allowUnterminated = false
): AsyncGenerator<string> {
  let buffer: Buffer | undefined;
  let used = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  for await (const chunk of input) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8");
    let start = 0;
    while (start < bytes.length) {
      const newline = bytes.indexOf(0x0a, start);
      const end = newline === -1 ? bytes.length : newline;
      const segment = bytes.subarray(start, end);
      const size = used + segment.length;
      if (size > maxBytes) throw new FrameError("Frame byte limit exceeded");
      if (used === 0 && newline !== -1) {
        yield decodeFrame(decoder, segment);
      } else {
        if (!buffer || buffer.length < size) {
          const expanded = Buffer.allocUnsafe(Math.min(maxBytes, Math.max(size, (buffer?.length ?? 4096) * 2)));
          if (buffer) buffer.copy(expanded, 0, 0, used);
          buffer = expanded;
        }
        segment.copy(buffer, used);
        used = size;
        if (newline !== -1) {
          const text = decodeFrame(decoder, buffer.subarray(0, used));
          used = 0;
          if (buffer.length > 64 * 1024) buffer = undefined;
          yield text;
        }
      }
      start = end + 1;
    }
  }
  if (used !== 0 && buffer) {
    if (!allowUnterminated) throw new FrameError("Frame ended before its newline");
    yield decodeFrame(decoder, buffer.subarray(0, used));
  }
}

function decodeFrame(decoder: TextDecoder, data: Buffer): string {
  try { return decoder.decode(data); }
  catch { throw new FrameError("Frame is not valid UTF-8"); }
}

export function writeFrame(output: Writable, text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    output.write(`${text}\n`, (error?: Error | null) => error ? reject(error) : resolve());
  });
}
