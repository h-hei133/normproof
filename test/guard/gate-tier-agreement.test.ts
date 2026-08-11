import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { parseWriteRuleSetText } from "../../src/contracts/hooks/write-rule-contracts.js";

/**
 * The two enforcement tiers must not disagree.
 *
 * The write gate denies at the moment of the write; the judge and continuous integration decide the
 * same questions afterward over collected evidence. When they disagree, one of two bad things
 * happens: a write passes the gate and fails CI, which teaches an agent the gate is unreliable, or a
 * write is denied that CI would accept, which is a false rejection the agent cannot act on.
 *
 * These cases fix the agreement that can be checked structurally — the rules a workspace declares
 * for its gate correspond to obligations its norm pack asserts. Full equivalence is not checkable
 * here and is not claimed: a per-write rule sees one file, and an obligation sees the workspace, so
 * `runtime_does_not_reach_adapters` catches transitive paths the gate's per-edge rule cannot.
 */

describe("write rules and norm obligations agree", () => {
  it("declares gate rules whose identities name real obligations", async () => {
    const rules = parseWriteRuleSetText(await readFile(".normproof/write-rules.json", "utf8"));
    const profile = JSON.parse(
      await readFile("norm-packs/repository-engineering-v0/profile.json", "utf8")
    ) as { obligationTemplates: { id: string }[] };

    const obligationIds = new Set(profile.obligationTemplates.map((template) => template.id));

    // Every rule the gate enforces borrows the identity of the obligation it anticipates, so a
    // denial and a later verdict name the same rule to the reader.
    for (const rule of rules.rules) {
      expect(obligationIds, `write rule ${rule.id} must name an obligation the pack asserts`)
        .toContain(rule.id);
    }
  });

  it("keeps the file ceiling the gate enforces equal to the one the pack asserts", async () => {
    // The most direct disagreement available: both tiers carry a number, and a drift between them
    // means a write the gate allows makes the judge fail, or the reverse.
    const rules = parseWriteRuleSetText(await readFile(".normproof/write-rules.json", "utf8"));
    const profile = JSON.parse(
      await readFile("norm-packs/repository-engineering-v0/profile.json", "utf8")
    ) as {
      obligationTemplates: {
        id: string;
        expression?: { kind: string; operator?: string; right?: { value?: unknown } };
      }[];
    };

    const ceilingRule = rules.rules.find((rule) => rule.kind === "directoryCeiling");
    expect(ceilingRule, "the workspace must declare a directory ceiling rule").toBeDefined();
    if (ceilingRule?.kind !== "directoryCeiling") return;

    const obligation = profile.obligationTemplates.find((t) => t.id === ceilingRule.id);
    expect(obligation?.expression?.kind).toBe("compare");
    expect(obligation?.expression?.operator).toBe("<=");
    expect(obligation?.expression?.right?.value).toBe(ceilingRule.limit);
  });
});
