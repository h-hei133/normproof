import { describe, expect, it } from "vitest";
import { wildcardToRegex, isPathMatched, isPathAllowed } from "../../src/utils/wildcard-matcher.js";

describe("wildcard-matcher", () => {
  it("converts standard wildcards to regex correctly", async () => {
    const regex1 = wildcardToRegex("src/**/*.ts");
    expect(regex1.test("src/core/wildcard-matcher.ts")).toBe(true);
    expect(regex1.test("src/foo.ts")).toBe(true);
    expect(regex1.test("test/foo.ts")).toBe(false);

    const regex2 = wildcardToRegex("src/*.ts");
    expect(regex2.test("src/foo.ts")).toBe(true);
    expect(regex2.test("src/core/foo.ts")).toBe(false);

    const regex3 = wildcardToRegex("*.js");
    expect(regex3.test("foo.js")).toBe(true);
    expect(regex3.test("src/foo.js")).toBe(false);
  });

  it("checks path matching correctly", async () => {
    expect(isPathMatched("src/foo.ts", ["src/**/*.ts", "test/**/*.ts"])).toBe(true);
    expect(isPathMatched("test/foo.ts", ["src/**/*.ts", "test/**/*.ts"])).toBe(true);
    expect(isPathMatched("dist/foo.ts", ["src/**/*.ts", "test/**/*.ts"])).toBe(false);
  });

  it("checks allowed paths correctly with includes and excludes", async () => {
    const include = ["src/**/*.ts"];
    const exclude = ["src/forbidden/**/*.ts"];

    // Allowed (matches include, doesn't match exclude)
    expect(isPathAllowed("src/core/foo.ts", include, exclude)).toBe(true);

    // Blocked by exclude
    expect(isPathAllowed("src/forbidden/foo.ts", include, exclude)).toBe(false);

    // Blocked because it doesn't match include
    expect(isPathAllowed("test/foo.ts", include, exclude)).toBe(false);

    // Allowed if no include is specified
    expect(isPathAllowed("test/foo.ts", undefined, exclude)).toBe(true);
    expect(isPathAllowed("src/forbidden/foo.ts", undefined, exclude)).toBe(false);
  });
});
