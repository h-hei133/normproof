const MAX_ENTRIES = 256;
const MAX_SOURCE_BYTES = 4 * 1024 * 1024;

type Capture = { bytes: Buffer; hash: string };
type ParsedConfig = Record<string, unknown>;
type Parser = (text: string) => ParsedConfig | undefined;
type Entry = { value: ParsedConfig; size: number };
export type ConfigInput = Capture | { text: string };

export function configText(input: ConfigInput): string {
  return "text" in input ? input.text : input.bytes.toString("utf8");
}

export function parseConfig(
  parser: string, input: ConfigInput, read: Parser, cache?: ConfigParseCache
): ParsedConfig | undefined {
  return cache === undefined || "text" in input ? read(configText(input)) : cache.parse(parser, input, read);
}

/** Worker-local cache for successful parses of freshly captured base bytes. */
export class ConfigParseCache {
  private readonly entries = new Map<string, Entry>();
  private sourceBytes = 0;

  parse(
    parser: string,
    capture: Capture,
    read: Parser
  ): ParsedConfig | undefined {
    const key = `${parser}:${capture.hash}`;
    const hit = this.entries.get(key);
    if (hit !== undefined) {
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.value;
    }

    const value = read(capture.bytes.toString("utf8"));
    const size = capture.bytes.length;
    if (value === undefined || size > MAX_SOURCE_BYTES) return value;

    for (const [oldKey, oldEntry] of this.entries) {
      if (this.entries.size < MAX_ENTRIES && this.sourceBytes + size <= MAX_SOURCE_BYTES) break;
      this.entries.delete(oldKey);
      this.sourceBytes -= oldEntry.size;
    }
    this.entries.set(key, { value, size });
    this.sourceBytes += size;
    return value;
  }
}
