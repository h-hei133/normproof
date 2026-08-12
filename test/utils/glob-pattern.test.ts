import { describe, expect, it } from "vitest";
import { globPatternToRegExp } from "../../src/utils/glob-pattern.js";

/**
 * The glob semantics the judge and the per-write gate both depend on.
 *
 * These are pinned rather than merely exercised. Four modules previously carried byte-equivalent copies of
 * this translation — two serving the judge, two serving the gate — and the two tiers are obliged to agree:
 * a pattern read differently by each means the gate denies a write continuous integration would accept.
 * Nothing failed while the copies agreed, which is exactly why the agreement needed a test rather than a
 * convention.
 *
 * Every case below is a decision, not an example. If one changes, an obligation's span changes with it.
 */

function matches(pattern: string, path: string): boolean {
  return globPatternToRegExp(pattern).test(path);
}

describe("glob pattern translation", () => {
  it("keeps a single star inside one path segment", () => {
    expect(matches("lib/*.ts", "lib/a.ts")).toBe(true);
    // The case that makes a directory ceiling mean a directory: a star must not reach into a subtree, or
    // a rule scoped to one layer would silently judge the whole tree beneath it.
    expect(matches("lib/*.ts", "lib/a/b.ts")).toBe(false);
    expect(matches("lib/*.ts", "a.ts")).toBe(false);
  });

  it("matches exactly one non-separator character for a question mark", () => {
    expect(matches("lib/?.ts", "lib/a.ts")).toBe(true);
    expect(matches("lib/?.ts", "lib/ab.ts")).toBe(false);
    expect(matches("a?b", "a/b")).toBe(false);
  });

  it("treats a double star as a whole segment, including the empty one", () => {
    // `a/**` matching a bare `a` is what lets a pattern name a directory and its contents at once.
    expect(matches("src/**", "src")).toBe(true);
    expect(matches("src/**", "src/a.ts")).toBe(true);
    expect(matches("src/**", "src/a/b/c.ts")).toBe(true);
    expect(matches("src/**", "srcx/a.ts")).toBe(false);

    expect(matches("**/x.ts", "x.ts")).toBe(true);
    expect(matches("**/x.ts", "a/b/x.ts")).toBe(true);

    expect(matches("a/**/b", "a/b")).toBe(true);
    expect(matches("a/**/b", "a/x/y/b")).toBe(true);
  });

  it("does not let a double star inside a segment cross a separator", () => {
    // The measured divergence from `utils/wildcard-matcher.ts`, pinned here so this matcher's answer is
    // the deliberate one: `**` is meaningful only as a whole segment, so `a**b` is two segment-local
    // wildcards. A separator-crossing reading would let a pattern escape the directory it names.
    expect(matches("a**b", "axxb")).toBe(true);
    expect(matches("a**b", "axx/yyb")).toBe(false);
  });

  it("escapes regular-expression metacharacters rather than honouring them", () => {
    // A pattern is authored by the party being judged, so it must not be able to smuggle in a matcher.
    expect(matches("a.ts", "a.ts")).toBe(true);
    expect(matches("a.ts", "axts")).toBe(false);
    expect(matches("a+b.ts", "a+b.ts")).toBe(true);
    expect(matches("a+b.ts", "ab.ts")).toBe(false);
    expect(matches("x(y).ts", "x(y).ts")).toBe(true);
    expect(matches("a|b", "a")).toBe(false);
    expect(matches("a[bc]", "ab")).toBe(false);
    expect(matches("a[bc]", "a[bc]")).toBe(true);
    // A dollar or caret in a pattern is a literal, not an anchor that could truncate the match.
    expect(matches("a$b", "a$b")).toBe(true);
    expect(matches("^a", "^a")).toBe(true);
  });

  it("anchors at both ends so a pattern names a whole path", () => {
    expect(matches("lib/a.ts", "lib/a.ts")).toBe(true);
    expect(matches("lib/a.ts", "x/lib/a.ts")).toBe(false);
    expect(matches("lib/a.ts", "lib/a.ts.bak")).toBe(false);
  });

  it("produces one matcher per call rather than a shared stateful one", () => {
    // A regular expression with the global flag carries `lastIndex` between tests, so a shared instance
    // would make a match depend on how many paths were checked before it.
    const matcher = globPatternToRegExp("src/**");
    expect(matcher.global).toBe(false);
    expect(matcher.test("src/a.ts")).toBe(true);
    expect(matcher.test("src/a.ts")).toBe(true);
  });
});
