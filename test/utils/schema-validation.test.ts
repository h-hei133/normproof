import { describe, expect, it } from "vitest";
import {
  isObject,
  isNonEmptyString,
  isStringArray,
  isNonEmptyStringArray,
  validationResult,
  parseJsonArtifact,
  fail,
  requireObject,
  requireString,
  requireMaybeEmptyString,
  requireBoolean,
  optionalBoolean,
  optionalString,
  optionalStringArray,
  requireInteger,
  requireStringArray,
  requireAllowedKeys
} from "../../src/utils/schema-validation.js";
import {
  requireObjectCollect,
  requireStringCollect,
  requireBooleanCollect,
  requireIntegerCollect,
  requireStringArrayCollect,
  requireArrayCollect
} from "../../src/utils/collecting-validation.js";

describe("src/utils/schema-validation", () => {
  describe("predicates", () => {
    it("isObject distinguishes plain objects from arrays, null, primitives", () => {
      expect(isObject({})).toBe(true);
      expect(isObject({ a: 1 })).toBe(true);
      expect(isObject([])).toBe(false);
      expect(isObject(null)).toBe(false);
      expect(isObject(undefined)).toBe(false);
      expect(isObject("str")).toBe(false);
      expect(isObject(123)).toBe(false);
    });

    it("isNonEmptyString requires string with length > 0", () => {
      expect(isNonEmptyString("hello")).toBe(true);
      expect(isNonEmptyString("")).toBe(false);
      expect(isNonEmptyString(123)).toBe(false);
      expect(isNonEmptyString(null)).toBe(false);
    });

    it("isStringArray requires array of strings", () => {
      expect(isStringArray(["a", "b"])).toBe(true);
      expect(isStringArray([])).toBe(true);
      expect(isStringArray(["a", ""])).toBe(true);
      expect(isStringArray(["a", 123])).toBe(false);
      expect(isStringArray("not an array")).toBe(false);
    });

    it("isNonEmptyStringArray requires non-empty array of non-empty strings", () => {
      expect(isNonEmptyStringArray(["a", "b"])).toBe(true);
      expect(isNonEmptyStringArray([])).toBe(false);
      expect(isNonEmptyStringArray(["a", ""])).toBe(false);
      expect(isNonEmptyStringArray(["a", 123])).toBe(false);
      expect(isNonEmptyStringArray(["a", 123])).toBe(false);
    });
  });

  describe("result and JSON artifact parsing", () => {
    it("validationResult builds pass and fail results", () => {
      const pass = validationResult("path.json", "schema:1", "1.0", []);
      expect(pass).toEqual({
        artifactPath: "path.json",
        schemaId: "schema:1",
        schemaVersion: "1.0",
        status: "pass",
        errors: []
      });

      const failRes = validationResult("path.json", "schema:1", "1.0", ["err1"]);
      expect(failRes.status).toBe("fail");
      expect(failRes.errors).toEqual(["err1"]);
    });

    it("parseJsonArtifact returns value on valid JSON and error result on invalid JSON", () => {
      const valid = parseJsonArtifact('{"a":1}', "p.json", "s:1", "1.0");
      expect(valid.value).toEqual({ a: 1 });
      expect(valid.result).toBeUndefined();

      const invalid = parseJsonArtifact("{broken json", "p.json", "s:1", "1.0");
      expect(invalid.value).toBeUndefined();
      expect(invalid.result?.status).toBe("fail");
      expect(invalid.result?.errors[0]).toContain("artifact must be valid JSON");
    });
  });

  describe("throwing validators", () => {
    it("fail throws Error with exact message", () => {
      expect(() => fail("custom error")).toThrow("custom error");
    });

    it("requireObject returns object and throws on non-object", () => {
      expect(requireObject({ a: 1 }, "root")).toEqual({ a: 1 });
      expect(() => requireObject([], "root")).toThrow("root must be an object");
      expect(() => requireObject(null, "root")).toThrow("root must be an object");
      expect(() => requireObject("str", "field")).toThrow("field must be an object");
    });

    it("requireString returns non-empty string and throws on empty or non-string", () => {
      expect(requireString("ok", "name")).toBe("ok");
      expect(() => requireString("", "name")).toThrow("name must be a non-empty string");
      expect(() => requireString(123, "name")).toThrow("name must be a non-empty string");
      expect(() => requireString(null, "name")).toThrow("name must be a non-empty string");
    });

    it("requireMaybeEmptyString allows empty string but rejects non-strings", () => {
      expect(requireMaybeEmptyString("", "desc")).toBe("");
      expect(requireMaybeEmptyString("text", "desc")).toBe("text");
      expect(() => requireMaybeEmptyString(123, "desc")).toThrow("desc must be a string");
    });

    it("requireBoolean returns boolean and throws otherwise", () => {
      expect(requireBoolean(true, "flag")).toBe(true);
      expect(requireBoolean(false, "flag")).toBe(false);
      expect(() => requireBoolean("true", "flag")).toThrow("flag must be a boolean");
      expect(() => requireBoolean(1, "flag")).toThrow("flag must be a boolean");
    });

    it("optional helpers return value or undefined, throwing on wrong type", () => {
      expect(optionalBoolean(undefined, "f")).toBeUndefined();
      expect(optionalBoolean(true, "f")).toBe(true);
      expect(() => optionalBoolean(123, "f")).toThrow("f must be a boolean");

      expect(optionalString(undefined, "s")).toBeUndefined();
      expect(optionalString("hi", "s")).toBe("hi");
      expect(() => optionalString("", "s")).toThrow("s must be a non-empty string");

      expect(optionalStringArray(undefined, "a")).toBeUndefined();
      expect(optionalStringArray(["x"], "a")).toEqual(["x"]);
      expect(() => optionalStringArray([""], "a")).toThrow("a must be a string array");
    });

    it("requireInteger enforces non-negative integers", () => {
      expect(requireInteger(0, "count")).toBe(0);
      expect(requireInteger(42, "count")).toBe(42);
      expect(() => requireInteger(-1, "count")).toThrow("count must be a non-negative integer");
      expect(() => requireInteger(3.14, "count")).toThrow("count must be a non-negative integer");
      expect(() => requireInteger("5", "count")).toThrow("count must be a non-negative integer");
    });

    it("requireStringArray enforces array of non-empty strings", () => {
      expect(requireStringArray(["a", "b"], "tags")).toEqual(["a", "b"]);
      expect(requireStringArray([], "tags")).toEqual([]); // empty array is array of strings
      expect(() => requireStringArray(["a", ""], "tags")).toThrow("tags must be a string array");
      expect(() => requireStringArray(["a", 1], "tags")).toThrow("tags must be a string array");
      expect(() => requireStringArray("not-array", "tags")).toThrow("tags must be a string array");
    });

    it("requireAllowedKeys throws on unexpected keys", () => {
      expect(() => requireAllowedKeys({ a: 1, b: 2 }, "root", ["a", "b"])).not.toThrow();
      expect(() => requireAllowedKeys({ a: 1, extra: 2 }, "root", ["a"])).toThrow(
        "root contains unknown field: extra"
      );
    });
  });

  describe("collecting validators", () => {
    it("requireObjectCollect appends error on failure", () => {
      const errs: string[] = [];
      expect(requireObjectCollect({ a: 1 }, "root", errs)).toBe(true);
      expect(errs).toEqual([]);

      expect(requireObjectCollect(null, "root", errs)).toBe(false);
      expect(errs).toEqual(["root must be an object."]);
    });

    it("requireStringCollect appends error on failure", () => {
      const errs: string[] = [];
      requireStringCollect("hello", "name", errs);
      expect(errs).toEqual([]);

      requireStringCollect("", "name", errs);
      expect(errs).toEqual(["name must be a non-empty string."]);
    });

    it("requireBooleanCollect appends error on failure", () => {
      const errs: string[] = [];
      requireBooleanCollect(true, "flag", errs);
      expect(errs).toEqual([]);

      requireBooleanCollect("true", "flag", errs);
      expect(errs).toEqual(["flag must be a boolean."]);
    });

    it("requireIntegerCollect appends error on non-integer", () => {
      const errs: string[] = [];
      requireIntegerCollect(5, "num", errs);
      expect(errs).toEqual([]);

      requireIntegerCollect(3.5, "num", errs);
      expect(errs).toEqual(["num must be an integer."]);
    });

    it("requireStringArrayCollect appends error on non-string-array", () => {
      const errs: string[] = [];
      requireStringArrayCollect(["a", "b"], "list", errs);
      expect(errs).toEqual([]);

      requireStringArrayCollect([], "list", errs);
      expect(errs).toEqual(["list must be a non-empty array of strings."]);
    });

    it("requireArrayCollect appends error on non-array", () => {
      const errs: string[] = [];
      expect(requireArrayCollect([1, 2], "items", errs)).toBe(true);
      expect(errs).toEqual([]);

      expect(requireArrayCollect("not array", "items", errs)).toBe(false);
      expect(errs).toEqual(["items must be an array."]);
    });
  });
});
