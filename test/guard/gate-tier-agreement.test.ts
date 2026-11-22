import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { parseWriteRuleSetText } from "../../src/contracts/hooks/write-rule-contracts.js";
import { parseEvidenceManifestText } from "../../src/contracts/sidecar/evidence-manifest-contracts.js";
import { loadNormProfile } from "../../src/manifest/norm-profile.js";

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

  it("keeps the function ceiling the gate enforces equal to the one the pack asserts", async () => {
    // The most direct disagreement available: both tiers carry a number, and a drift between them
    // means a write the gate allows makes the judge fail, or the reverse.
    const rules = parseWriteRuleSetText(await readFile(".normproof/write-rules.json", "utf8"));
    const profile = JSON.parse(
      await readFile("norm-packs/repository-engineering-v0/profile.json", "utf8")
    ) as {
      obligationTemplates: {
        id: string;
        expression?: { kind: string; ceiling?: unknown };
      }[];
    };

    const ceilingRule = rules.rules.find((rule) => rule.kind === "moduleFunctionCeiling");
    expect(ceilingRule, "the workspace must declare a module function ceiling rule").toBeDefined();
    if (ceilingRule?.kind !== "moduleFunctionCeiling") return;

    const obligation = profile.obligationTemplates.find((t) => t.id === ceilingRule.id);
    expect(obligation?.expression?.kind).toBe("groupSizeUnder");
    expect(obligation?.expression?.ceiling).toBe(ceilingRule.limit);
  });

  it("keeps graph scope, dependency exclusions, and filename tokens aligned", async () => {
    const rules = parseWriteRuleSetText(await readFile(".normproof/write-rules.json", "utf8"));
    const manifest = parseEvidenceManifestText(await readFile(".normproof/evidence-manifest.json", "utf8"));
    const profile = await loadNormProfile("repository-engineering-v0");
    const expressions = new Map(profile.obligationTemplates.map(template => [template.id, template.expression]));
    const sources = new Map(manifest.entries.map(entry => [entry.id, entry.source]));

    for (const rule of rules.rules) {
      const expression = expressions.get(rule.id);
      if (rule.kind === "noReachableDependency" || rule.kind === "forbiddenImport") {
        expect(expression, rule.id).toMatchObject({ kind: "noDependency", from: rule.from, to: rule.to });
        if (expression?.kind !== "noDependency") throw new Error(`Missing dependency expression for ${rule.id}`);
        expect(expression.reachable ?? false).toBe(rule.kind === "noReachableDependency");
        if (rule.kind === "noReachableDependency") {
          expect(expression.excludeFrom ?? []).toEqual(rule.excludeFrom ?? []);
          expect(expression.excludeTo ?? []).toEqual(rule.excludeTo ?? []);
        }
      }
      if (rule.kind === "noNewCycle") {
        expect(expression, rule.id).toMatchObject({ kind: "acyclic" });
        if (expression?.kind !== "acyclic") throw new Error(`Missing cycle expression for ${rule.id}`);
        expect(sources.get(expression.evidenceId)).toMatchObject({ kind: "module-graph", pattern: rules.graphPattern });
        expect(rule.pattern).toBe(rules.graphPattern);
      }
      if (rule.kind === "filenameTokens") {
        if (expression?.kind !== "all") throw new Error(`Missing filename expression for ${rule.id}`);
        const operands = expression.operands.filter(term => term.kind === "none");
        expect(operands.map(term => term.matches).sort()).toEqual(rule.tokens.map(token => `**/*${token}*`).sort());
        for (const term of operands) {
          expect(term.caseInsensitive).toBe(true);
          expect(sources.get(term.evidenceId)).toEqual({ kind: "file-set", pattern: rule.pattern });
        }
        expect(rule.exclude ?? []).toEqual([]);
      }
    }
  });
});
