import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  canonicalJsonArtifact,
  canonicalJsonText,
  identityFromCanonicalValue
} from "../../src/core/canonical-json.js";
import { deepFreeze } from "../../src/utils/deep-freeze.js";

describe("canonical JSON", () => {
  it("orders keys recursively, excludes undefined object fields, and preserves array order", () => {
    expect(canonicalJsonText({
      z: { y: 2, x: 1 },
      missing: undefined,
      a: [3, { b: 2, a: 1 }]
    })).toBe('{"a":[3,{"a":1,"b":2}],"z":{"x":1,"y":2}}');
  });

  it("returns exact newline-terminated UTF-8 bytes, size, and hash", () => {
    const encoded = canonicalJsonArtifact({ z: "汉", a: 1, missing: undefined });

    expect(encoded.bytes).toBe('{"a":1,"z":"汉"}\n');
    expect(encoded.bytes.endsWith("\n\n")).toBe(false);
    expect(encoded.byteSize).toBe(Buffer.byteLength(encoded.bytes, "utf8"));
    expect(encoded.byteSize).toBeGreaterThan(encoded.bytes.length);
    expect(encoded.sha256).toBe(
      createHash("sha256").update(encoded.bytes, "utf8").digest("hex")
    );
    expect(Object.isFrozen(encoded)).toBe(true);
  });

  it("is deterministic and namespaces canonical identities", () => {
    const left = identityFromCanonicalValue("candidate", { z: 2, a: 1 });
    const right = identityFromCanonicalValue("candidate", { a: 1, z: 2 });

    expect(left).toBe(right);
    expect(left).toMatch(/^[a-f0-9]{64}$/u);
    expect(identityFromCanonicalValue("input", { a: 1, z: 2 })).not.toBe(left);
  });

  it.each([
    ["undefined array entry", [1, undefined]],
    ["non-finite number", { value: Number.POSITIVE_INFINITY }],
    ["bigint", { value: 1n }],
    ["function", { value: () => undefined }]
  ])("rejects %s", (_label, value) => {
    expect(() => canonicalJsonText(value)).toThrow(/canonical JSON/);
  });

  it("deeply freezes nested objects and arrays", () => {
    const value = deepFreeze({ outer: [{ inner: "value" }] });

    expect(Object.isFrozen(value)).toBe(true);
    expect(Object.isFrozen(value.outer)).toBe(true);
    expect(Object.isFrozen(value.outer[0])).toBe(true);
  });
});
