import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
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

  it("uses fixed code-unit ordering independent of insertion order and locale", () => {
    const keys = ["a", "A", "ä", "中"];
    const first = Object.fromEntries(keys.map((key, index) => [key, index]));
    const second = Object.fromEntries([...keys].reverse().map((key) => [key, keys.indexOf(key)]));
    const localeCompare = vi.spyOn(String.prototype, "localeCompare").mockImplementation(() => {
      throw new Error("locale ordering must not participate");
    });

    expect(canonicalJsonText(first)).toBe('{"A":1,"a":0,"ä":2,"中":3}');
    expect(canonicalJsonText(second)).toBe(canonicalJsonText(first));
    expect(localeCompare).not.toHaveBeenCalled();
    localeCompare.mockRestore();
  });

  it("accepts null-prototype plain objects", () => {
    const value = Object.create(null) as Record<string, unknown>;
    value.z = 2;
    value.a = 1;
    expect(canonicalJsonText(value)).toBe('{"a":1,"z":2}');
  });

  it.each([
    ["JSON-parsed", JSON.parse('{"__proto__":{"polluted":true},"a":1}')],
    ["null-prototype", Object.assign(Object.create(null), {
      __proto__: undefined,
      a: 1
    })]
  ])("preserves an own __proto__ key from a %s object", (_label, input) => {
    if (Object.getPrototypeOf(input) === null) {
      Object.defineProperty(input, "__proto__", {
        value: { polluted: true },
        enumerable: true,
        configurable: true,
        writable: true
      });
    }
    expect(canonicalJsonText(input)).toBe('{"__proto__":{"polluted":true},"a":1}');
  });

  it.each([
    ["leading", [, 1]],
    ["internal", [1, , 2]],
    ["trailing", Array(2).fill(1, 0, 1)]
  ])("rejects a %s sparse array hole", (_label, input) => {
    expect(() => canonicalJsonText(input)).toThrow(/sparse array/);
  });

  it.each([
    ["undefined array entry", [1, undefined]],
    ["non-finite number", { value: Number.POSITIVE_INFINITY }],
    ["bigint", { value: 1n }],
    ["function", { value: () => undefined }]
  ])("rejects %s", (_label, value) => {
    expect(() => canonicalJsonText(value)).toThrow(/canonical JSON/);
  });

  it.each([
    ["symbol value", { value: Symbol("value") }],
    ["symbol key", { [Symbol("key")]: true }],
    ["Date", new Date("2026-07-19T00:00:00.000Z")],
    ["Map", new Map([["key", "value"]])],
    ["Set", new Set(["value"])],
    ["typed container", new Uint8Array([1, 2])],
    ["custom class", new (class Example { value = 1; })()]
  ])("rejects %s", (_label, value) => {
    expect(() => canonicalJsonText(value)).toThrow(/canonical JSON/);
  });

  it("rejects cyclic data", () => {
    const value: Record<string, unknown> = {};
    value.self = value;
    expect(() => canonicalJsonText(value)).toThrow(/cyclic/);
  });

  it("deeply freezes nested objects and arrays", () => {
    const value = deepFreeze({ outer: [{ inner: "value" }] });

    expect(Object.isFrozen(value)).toBe(true);
    expect(Object.isFrozen(value.outer)).toBe(true);
    expect(Object.isFrozen(value.outer[0])).toBe(true);
  });
});
