import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isModuleIdentity, moduleFunctionCeiling, parseBaseline } from "../../src/contracts/proof/baseline.js";
import { BASELINE_FIELDS, validateObligationExpression } from "../../src/contracts/proof/obligation-expression.js";
import { evaluateObligationExpression } from "../../src/engine/proof/expression/evaluate.js";

const valid = { version: 2, values: { declaredFunctionCount: 24, sourceFileCount: 2, moduleEdgeCount: 1 },
  moduleFunctionSeed: 20, moduleFunctionCeilings: { "src/a.ts": 24, "src/b.ts": 3 } };

describe("versioned baseline contract", () => {
  it("keeps the delivered schema's identity and numeric field rules aligned with the parser", () => {
    const schema = JSON.parse(readFileSync("docs/baseline.schema.json", "utf8"));
    const pattern = new RegExp(schema.properties.moduleFunctionCeilings.propertyNames.pattern);
    for (const path of ["a", "src/a.ts", "src/with space.ts", "__proto__", "", "/a", "../a", "a/../b",
      "./a", "a/.", "a//b", "a/", "C:/a", "C:a", "a\\b", "a\nb", " a", "a "]) {
      expect(pattern.test(path), path).toBe(isModuleIdentity(path));
    }
    expect(Object.keys(schema.properties.values.properties)).toEqual([...BASELINE_FIELDS]);
    expect(schema.additionalProperties).toBe(false);
  });
  it("keeps numeric fields separate and marks flat numeric documents as migration stale", () => {
    expect(parseBaseline(valid)).toEqual({ status: "ready", baseline: valid });
    expect(parseBaseline(valid.values)).toMatchObject({ kind: "baseline-migration", status: "stale" });
    expect(BASELINE_FIELDS).not.toContain("moduleFunctionCeilings");
    expect(BASELINE_FIELDS).not.toContain("moduleFunctionSeed");
  });
  it("uses the configured seed as a floor for under-seed modules while preserving higher accepted legacy ceilings", () => {
    const baseline = { ...valid, version: 2 as const, moduleFunctionSeed: 7,
      moduleFunctionCeilings: { ...valid.moduleFunctionCeilings, "src/empty.ts": 0 } };
    expect(moduleFunctionCeiling(baseline, "src/a.ts")).toBe(24);
    expect(moduleFunctionCeiling(baseline, "src/b.ts")).toBe(7);
    expect(moduleFunctionCeiling(baseline, "src/empty.ts")).toBe(7);
    expect(moduleFunctionCeiling(baseline, "src/new.ts")).toBe(7);
    expect(moduleFunctionCeiling(baseline, "constructor")).toBe(7);
  });
  it.each(["/src/a.ts", "../a.ts", "src/../a.ts", "./src/a.ts", "src//a.ts", "src/", "C:/a.ts", "C:a.ts", "\\server\\a.ts", "src\\a.ts", "src/./a.ts", "src/\na.ts"])("rejects a noncanonical identity %j", path => {
    expect(parseBaseline({ ...valid, moduleFunctionCeilings: { [path]: 3 } }).status).toBe("invalid");
  });
  it.each([-1, 1.5, "20", null, Number.MAX_SAFE_INTEGER + 1])("rejects invalid seed and ceiling %j", value => {
    expect(parseBaseline({ ...valid, moduleFunctionSeed: value }).status).toBe("invalid");
    expect(parseBaseline({ ...valid, moduleFunctionCeilings: { "src/a.ts": value } }).status).toBe("invalid");
  });
  it("rejects unknown fields, unsupported versions and object-valued numeric fields", () => {
    for (const input of [
      { ...valid, extra: 1 }, { ...valid, version: 3 }, { ...valid, values: { extra: 1 } },
      { ...valid, values: { declaredFunctionCount: {} } }, { ...valid, moduleFunctionCeilings: undefined },
      { ...valid, moduleFunctionSeed: undefined }
    ]) expect(parseBaseline(input).status).toBe("invalid");
  });
  it("preserves numeric term meaning with independent module ceilings", async () => {
    for (const field of BASELINE_FIELDS) {
      const expression = validateObligationExpression({ kind: "compare", left: { kind: "baseline", evidenceId: "baseline", field },
        operator: "==", right: { kind: "literal", value: valid.values[field] } });
      const result = await evaluateObligationExpression(expression, {
        inputs: { runId: "numeric", taskText: "", taskAllowsMutation: false, evidences: {
          baseline: { id: "baseline", path: "baseline.json", present: true, contentLoaded: false, byteSize: 100 }
        } }, reader: async () => ({ content: JSON.stringify(valid) })
      });
      expect(result.satisfied).toBe(true);
    }
  });
});
