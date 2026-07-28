import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { completeJsonRecords, parsePackRecord } from "./installed-package-support.js";

describe("installed package support", () => {
  it("extracts one npm pack record from bounded terminal output", () => {
    expect(parsePackRecord(`noise\n${JSON.stringify([{
      filename: "normproof.tgz",
      files: [{ path: "package.json", size: 10, mode: 0o644 }],
      entryCount: 1
    }])}\n`)).toMatchObject({
      filename: "normproof.tgz",
      entryCount: 1
    });
  });

  it("rejects incomplete npm pack output", () => {
    expect(() => parsePackRecord("not-json")).toThrow("npm pack did not emit JSON");
  });

  it("ignores an incomplete trailing stable-output record during live polling", () => {
    expect(completeJsonRecords('{"event":"ready"}\n{"event":"split"'))
      .toEqual([{ event: "ready" }]);
  });

  it("packs the already-built product without invoking lifecycle scripts again", async () => {
    const source = await readFile("test/package/package-acceptance.ts", "utf8");
    expect(source).toContain("npm pack --json --ignore-scripts --pack-destination");
  });
});
