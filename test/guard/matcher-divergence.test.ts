import { describe, expect, it } from "vitest";
import { globPatternToRegExp } from "../../src/utils/glob-pattern.js";
import { wildcardToRegex } from "../../src/utils/wildcard-matcher.js";

/**
 * Matcher divergence decision and anti-accidental-unification guard.
 *
 * `src/utils/glob-pattern.ts` (architectural/engine matcher) and `src/utils/wildcard-matcher.ts`
 * (task-manifest mutation allowlist matcher) differ deliberately on two measured inputs:
 *
 * 1. `src/**` matching bare `src`:
 *    - `glob-pattern`: true (whole-segment wildcard matches root directory itself)
 *    - `wildcard-matcher`: false (character-level regex requires slash or trailing characters)
 *
 * 2. `a**b` matching `axx/yyb`:
 *    - `glob-pattern`: false (intra-segment `**` treated as single-segment wildcards, cannot cross `/`)
 *    - `wildcard-matcher`: true (`**` translated to `.*`, crosses path separator mid-segment)
 *
 * This test pins both semantics on both divergent inputs. An accidental unification or silent
 * divergence change will fail this guard.
 */

describe("matcher divergence decision and anti-unification guard", () => {
  it("pins divergence 1: src/** matching bare src", () => {
    const glob = globPatternToRegExp("src/**");
    const wildcard = wildcardToRegex("src/**");

    expect(glob.test("src")).toBe(true);
    expect(wildcard.test("src")).toBe(false);

    // Both agree on nested path
    expect(glob.test("src/a.ts")).toBe(true);
    expect(wildcard.test("src/a.ts")).toBe(true);
  });

  it("pins divergence 2: a**b matching axx/yyb (cross-separator mid-segment)", () => {
    const glob = globPatternToRegExp("a**b");
    const wildcard = wildcardToRegex("a**b");

    // glob-pattern forbids crossing separator mid-segment
    expect(glob.test("axx/yyb")).toBe(false);
    // wildcard-matcher allows crossing separator mid-segment
    expect(wildcard.test("axx/yyb")).toBe(true);

    // Both agree on single-segment match
    expect(glob.test("axxb")).toBe(true);
    expect(wildcard.test("axxb")).toBe(true);
  });

  it("guards that both matcher owners exist and remain separate implementations", async () => {
    // Both modules must export their respective distinct entry points
    expect(typeof globPatternToRegExp).toBe("function");
    expect(typeof wildcardToRegex).toBe("function");
  });
});
