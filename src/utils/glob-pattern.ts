/**
 * The one translation from a declared glob to a matcher.
 *
 * Why this has an owner. Four modules carried byte-equivalent copies of this function — the expression
 * evaluator, the write-gate decision, the write-gate fact collector, and the evidence collector — and two
 * of those serve the judge while two serve the per-write gate. Those two tiers are under an obligation to
 * agree: if the gate's matcher and the judge's matcher read one pattern differently, the gate denies
 * writes that continuous integration accepts, or allows writes the judge later refuses. Block 5 recorded
 * that exact drift once and added a guard, but the guard compares rule *declarations* rather than
 * matchers, so four copies could diverge under it without failing anything.
 *
 * The semantics, stated rather than implied, because a pattern is authored by the party being judged:
 *
 * - `*` matches within one path segment and never crosses `/`;
 * - `?` matches exactly one character, and never `/`;
 * - a final `*.{ts,tsx}` segment matches both TypeScript source extensions;
 * - `**` is meaningful only as a whole segment. `a/**` also matches `a` itself, `**​/b` matches a bare
 *   `b`, and `a/**​/b` matches `a/b`. A `**` inside a segment — `a**b` — is two single-segment wildcards,
 *   not a separator-crossing one;
 * - every other regular-expression metacharacter is escaped, so a pattern cannot smuggle a matcher in;
 * - the match is anchored at both ends. A pattern describes a whole path, never a substring of one.
 *
 * A regular expression is deliberately not accepted from a pattern author: a hand-written pack could
 * otherwise make matching cost superlinear in the path count, which is the reasoning recorded for the
 * evidence manifest's `contains` filter and for `src/contracts/proof/obligation-expression.ts`.
 *
 * **This is not the only matcher in the tree, and the other one disagrees.**
 * `src/utils/wildcard-matcher.ts` implements a character-walking variant used by the mutation closure for
 * task-manifest allowlists. It differs on two measured inputs: `src/**` does not match a bare `src`
 * there, and `a**b` *does* match `axx/yyb` — its `**` crosses a path separator mid-segment where this one
 * refuses to. Unifying them would change what a proof closure decides, so it is recorded in
 * `docs/product-direction/assurance.md` as a finding with its own evidence to gather rather than folded
 * in here silently.
 */

/** The sentinel a whole-segment `**` becomes before separator rules are applied. */
const DOUBLE_SEGMENT = " DOUBLE ";

export function globPatternToRegExp(pattern: string): RegExp {
  const escaped = pattern
    .split("/")
    .map((segment, index, segments) => (segment === "*.{ts,tsx}" && index === segments.length - 1
      ? "[^/]*\\.(?:ts|tsx)"
      : segment === "**"
      ? DOUBLE_SEGMENT
      : segment
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, "[^/]*")
        .replace(/\?/g, "[^/]")))
    .join("/");

  // Ordering matters: the leading and trailing forms absorb their adjacent separator so `a/**` matches
  // `a`, and only a `**` with separators on both sides falls through to the unanchored form.
  const source = escaped
    .replace(/ DOUBLE \//g, "(?:.*/)?")
    .replace(/\/ DOUBLE /g, "(?:/.*)?")
    .replace(/ DOUBLE /g, ".*");

  return new RegExp(`^${source}$`);
}

export function transformMember(member: string, from: string, to: string): string | null {
  const captureIndex = from.indexOf("*");
  if (captureIndex < 0) return from === member ? to : null;
  const prefix = from.slice(0, captureIndex);
  const suffix = from.slice(captureIndex + 1);
  if (!member.startsWith(prefix) || !member.endsWith(suffix)) return null;
  const captured = member.slice(prefix.length, member.length - suffix.length);
  return captured.length > 0 ? to.replace("*", captured) : null;
}
