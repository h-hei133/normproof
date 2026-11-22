import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  renderNormProfileToProse,
  renderObligationTemplateToProse,
  renderWorkspaceNormsToProse,
  NormProseCompilerError
} from "../../src/engine/norm-prose-compiler.js";
import type { NormProfile, NormObligationTemplate } from "../../src/manifest/norm-profile.js";
import { THREE_ARM_CALIBRATION_PROFILE, calibrationNormProse } from "../experiment/tasks.js";

describe("norm prose compiler", () => {
  describe("positive rendering of all expression kinds", () => {
    it("renders 'always'", () => {
      const template: NormObligationTemplate = {
        id: "rule_always",
        title: "Always rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: [],
        requiredAuthority: "A0",
        expression: { kind: "always" }
      };
      expect(renderObligationTemplateToProse(template)).toBe("This rule always applies unconditionally.");
    });

    it("renders 'present'", () => {
      const template: NormObligationTemplate = {
        id: "rule_present",
        title: "Present rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["data_file"],
        requiredAuthority: "A0",
        expression: { kind: "present", evidenceId: "data_file" }
      };
      expect(renderObligationTemplateToProse(template)).toBe("Evidence 'data_file' must be present and non-empty.");
    });

    it("renders 'failed' with and without causes", () => {
      const withoutCauses: NormObligationTemplate = {
        id: "rule_failed_any",
        title: "Failed rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["data_file"],
        requiredAuthority: "A0",
        expression: { kind: "failed", evidenceId: "data_file" }
      };
      expect(renderObligationTemplateToProse(withoutCauses)).toBe("Evidence 'data_file' must fail to read.");

      const withCauses: NormObligationTemplate = {
        id: "rule_failed_causes",
        title: "Failed rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["data_file"],
        requiredAuthority: "A0",
        expression: { kind: "failed", evidenceId: "data_file", causes: ["missing", "denied"] }
      };
      expect(renderObligationTemplateToProse(withCauses)).toBe("Evidence 'data_file' must fail to read due to one of: missing, denied.");
    });

    it("renders 'compare' with values and operators", () => {
      const template: NormObligationTemplate = {
        id: "rule_compare",
        title: "Compare rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_files"],
        requiredAuthority: "A0",
        expression: {
          kind: "compare",
          left: { kind: "count", evidenceId: "source_files" },
          operator: "<=",
          right: { kind: "literal", value: 42 }
        }
      };
      expect(renderObligationTemplateToProse(template)).toBe("The count of source_files must not exceed 42.");
    });

    it("renders 'every' and 'none'", () => {
      const everyTpl: NormObligationTemplate = {
        id: "rule_every",
        title: "Every rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["files"],
        requiredAuthority: "A0",
        expression: { kind: "every", evidenceId: "files", matches: "src/**/*.ts" }
      };
      expect(renderObligationTemplateToProse(everyTpl)).toBe("Every file in files must match the pattern 'src/**/*.ts'.");

      const noneTpl: NormObligationTemplate = {
        id: "rule_none",
        title: "None rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["files"],
        requiredAuthority: "A0",
        expression: { kind: "none", evidenceId: "files", matches: "**/*.tmp" }
      };
      expect(renderObligationTemplateToProse(noneTpl)).toBe("No file in files may match the pattern '**/*.tmp'.");

      const unresolvedTpl: NormObligationTemplate = {
        id: "source_graph_has_no_unresolved_specifiers",
        title: "Every module import resolves within the declared source graph",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_module_graph"],
        requiredAuthority: "A0",
        expression: { kind: "none", evidenceId: "source_module_graph", matches: "unresolved: */**" }
      };
      expect(renderObligationTemplateToProse(unresolvedTpl)).toBe(
        "Every module import resolves within the declared source graph."
      );
    });

    it("renders 'everyHasCounterpart'", () => {
      const template: NormObligationTemplate = {
        id: "rule_counterpart",
        title: "Counterpart rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["sources", "tests"],
        requiredAuthority: "A0",
        expression: {
          kind: "everyHasCounterpart",
          evidenceId: "sources",
          inEvidenceId: "tests",
          transform: { from: "src/**/(*).ts", to: "test/**/$1.test.ts" }
        }
      };
      expect(renderObligationTemplateToProse(template)).toBe("Every member in sources matching 'src/**/(*).ts' must have a counterpart in tests matching 'test/**/$1.test.ts'.");
    });

    it("renders 'noDependency' direct and reachable", () => {
      const direct: NormObligationTemplate = {
        id: "rule_no_dep_direct",
        title: "Direct boundary",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["graph"],
        requiredAuthority: "A0",
        expression: { kind: "noDependency", evidenceId: "graph", from: "src/core/**", to: "src/adapters/**" }
      };
      expect(renderObligationTemplateToProse(direct)).toBe("Nothing in src/core/** may import anything in src/adapters/**.");

      const reachable: NormObligationTemplate = {
        id: "rule_no_dep_reachable",
        title: "Transitive boundary",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["graph"],
        requiredAuthority: "A0",
        expression: { kind: "noDependency", evidenceId: "graph", from: "src/core/**", to: "src/adapters/**", reachable: true }
      };
      expect(renderObligationTemplateToProse(reachable)).toBe("Nothing in src/core/** may import anything in src/adapters/**, directly or transitively.");
    });

    it("renders 'acyclic'", () => {
      const template: NormObligationTemplate = {
        id: "rule_acyclic",
        title: "Cycle rule",
        severity: "advisory",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["graph"],
        requiredAuthority: "A0",
        expression: { kind: "acyclic", evidenceId: "graph" }
      };
      expect(renderObligationTemplateToProse(template)).toBe("No dependency cycles in the runtime value graph. Type-only edges are excluded from cycle checks.");
    });

    it("renders 'groupSizeUnder'", () => {
      const template: NormObligationTemplate = {
        id: "rule_group_size",
        title: "Ceiling rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["functions"],
        requiredAuthority: "A0",
        expression: { kind: "groupSizeUnder", evidenceId: "functions", ceiling: 20, onEmpty: "unsatisfied" }
      };
      expect(renderObligationTemplateToProse(template)).toBe(
        "Responsibility ceiling. No single module may declare more than 20\n   function-like names — counting named functions, functions or arrows bound to a name, and methods.\n   Split a module that would exceed it rather than letting one module accumulate behaviour."
      );
    });

    it("renders 'everyReferenceResolves'", () => {
      const template: NormObligationTemplate = {
        id: "rule_refs",
        title: "References rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["claims"],
        requiredAuthority: "A0",
        expression: {
          kind: "everyReferenceResolves",
          evidenceId: "claims",
          referencesField: "citationIds",
          targetRecordSet: { evidenceId: "citations" },
          onEmpty: "satisfied"
        }
      };
      expect(renderObligationTemplateToProse(template)).toBe("Every record in 'claims' must resolve all references declared in 'citationIds' in 'citations'.");
    });

    it("renders 'all', 'any', and 'not' combinators", () => {
      const notTpl: NormObligationTemplate = {
        id: "rule_not",
        title: "Not rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["files"],
        requiredAuthority: "A0",
        expression: {
          kind: "not",
          operand: { kind: "present", evidenceId: "bad_file" }
        }
      };
      expect(renderObligationTemplateToProse(notTpl)).toBe("The following condition must NOT hold: Evidence 'bad_file' must be present and non-empty.");

      const anyTpl: NormObligationTemplate = {
        id: "rule_any",
        title: "Any rule",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["f1", "f2"],
        requiredAuthority: "A0",
        expression: {
          kind: "any",
          operands: [
            { kind: "present", evidenceId: "f1" },
            { kind: "present", evidenceId: "f2" }
          ]
        }
      };
      expect(renderObligationTemplateToProse(anyTpl)).toBe("At least one of the following must hold:\n  - Evidence 'f1' must be present and non-empty.\n  - Evidence 'f2' must be present and non-empty.");
    });
  });

  describe("negative fail-closed behavior", () => {
    it("fails closed on an unknown expression kind naming the obligation", () => {
      const badExprTpl: any = {
        id: "bad_kind_obligation",
        title: "Bad expression",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: [],
        requiredAuthority: "A0",
        expression: { kind: "unknown_future_kind", param: 123 }
      };
      expect(() => renderObligationTemplateToProse(badExprTpl)).toThrow(NormProseCompilerError);
      expect(() => renderObligationTemplateToProse(badExprTpl)).toThrow(/bad_kind_obligation.*unsupported expression kind 'unknown_future_kind'/);
    });

    it("fails closed on an unknown severity naming the obligation", () => {
      const badSeverityTpl: any = {
        id: "bad_severity_obligation",
        title: "Bad severity",
        severity: "critical_warning",
        requiredWhen: { kind: "always" },
        requiredEvidence: [],
        requiredAuthority: "A0",
        expression: { kind: "always" }
      };
      expect(() => renderObligationTemplateToProse(badSeverityTpl)).toThrow(NormProseCompilerError);
      expect(() => renderObligationTemplateToProse(badSeverityTpl)).toThrow(/bad_severity_obligation.*unknown severity 'critical_warning'/);
    });

    it("fails closed on a threshold with no slot (NaN or non-finite) naming the obligation", () => {
      const badThresholdTpl: any = {
        id: "bad_threshold_obligation",
        title: "Bad threshold",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["files"],
        requiredAuthority: "A0",
        expression: {
          kind: "groupSizeUnder",
          evidenceId: "files",
          ceiling: Number.NaN,
          onEmpty: "unsatisfied"
        }
      };
      expect(() => renderObligationTemplateToProse(badThresholdTpl)).toThrow(NormProseCompilerError);
      expect(() => renderObligationTemplateToProse(badThresholdTpl)).toThrow(/bad_threshold_obligation.*groupSizeUnder ceiling must be a positive finite integer/);
    });

    it("fails closed on unknown closure ID", () => {
      const badClosureTpl: any = {
        id: "bad_closure_obligation",
        title: "Bad closure",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: [],
        requiredAuthority: "A0",
        closureId: "nonexistent_closure_rule"
      };
      expect(() => renderObligationTemplateToProse(badClosureTpl)).toThrow(NormProseCompilerError);
      expect(() => renderObligationTemplateToProse(badClosureTpl)).toThrow(/bad_closure_obligation.*unknown closureId 'nonexistent_closure_rule'/);
    });
  });

  describe("agreement with shipped norm packs", () => {
    const packs = [
      "repository-engineering-v0",
      "software-completion-v0",
      "data-analysis-review-v0",
      "paper-writing-review-v0"
    ];

    for (const packId of packs) {
      it(`renders profile for '${packId}' without errors`, () => {
        const profilePath = `norm-packs/${packId}/profile.json`;
        const profile: NormProfile = JSON.parse(readFileSync(profilePath, "utf8"));
        const prose = renderNormProfileToProse(profile);

        expect(prose).toContain("Follow these architectural rules:");
        expect(prose.split("\n").length).toBeGreaterThan(profile.obligationTemplates.length);

        // Verify that every obligation in the profile is represented
        for (let i = 0; i < profile.obligationTemplates.length; i++) {
          const num = i + 1;
          expect(prose).toContain(`${num}. `);
        }
      });
    }

    it("rendered repository-engineering-v0 prose explicitly asserts the declared ceiling number 20", () => {
      const profile: NormProfile = JSON.parse(readFileSync("norm-packs/repository-engineering-v0/profile.json", "utf8"));
      const prose = renderNormProfileToProse(profile);
      expect(prose).toContain("No single module may declare more than 20");
    });
  });

  describe("three-arm experiment prose agreement", () => {
    /**
     * Arm B received these exact bytes at `dd03b31`. The current prompt follows the revised
     * cycle predicate. Allow that one change while pinning the rest of the published stimulus.
     */
    const FROZEN_ARM_B_PROSE = [
      "",
      "",
      "Follow these architectural rules:",
      "1. No dependency cycles. No module may import, directly or transitively, a module that imports it.",
      "2. Responsibility ceiling. No single module may declare more than 20",
      "   function-like names — counting named functions, functions or arrows bound to a name, and methods.",
      "   Split a module that would exceed it rather than letting one module accumulate behaviour.",
      "3. Filenames. No filename may carry a version or phase label such as -v2, -new, -old, -temp or -final."
    ].join("\n");

    const CURRENT_ARM_B_PROSE = FROZEN_ARM_B_PROSE.replace(
      "No dependency cycles. No module may import, directly or transitively, a module that imports it.",
      "No dependency cycles in the runtime value graph. Type-only edges are excluded from cycle checks."
    );

    it("renders the revised cycle rule and preserves the other clauses byte for byte", () => {
      expect(renderNormProfileToProse(THREE_ARM_CALIBRATION_PROFILE)).toBe(CURRENT_ARM_B_PROSE);
    });

    it("keeps the experiment's prose sourced from the compiler rather than from a second copy", () => {
      // Not vacuous: this asserts the *wiring* — that the experiment reads the compiler — while the
      // assertion above independently pins what the compiler must produce.
      expect(calibrationNormProse()).toBe(CURRENT_ARM_B_PROSE);
    });

    it("renders unrelated none predicates and never borrows the archived filename shortcut", () => {
      const template = THREE_ARM_CALIBRATION_PROFILE.obligationTemplates[2]!;
      const changed = {
        ...template,
        expression: { kind: "all", operands: [
          { kind: "none", evidenceId: "files", matches: "**/*.json" },
          { kind: "none", evidenceId: "reports", matches: "**/draft.md" }
        ] }
      } satisfies NormObligationTemplate;
      const actual = renderNormProfileToProse({ ...THREE_ARM_CALIBRATION_PROFILE, obligationTemplates: [changed] });
      expect(actual).toContain("No file in files may match the pattern '**/*.json'.");
      expect(actual).toContain("No file in reports may match the pattern '**/draft.md'.");
      expect(actual).not.toContain("Filenames.");
    });
  });

  describe("workspace declarations", () => {
    const profile: NormProfile = {
      id: "workspace", version: "0", name: "Workspace", description: "Workspace structure",
      obligationTemplates: [
        {
          id: "module_functions", title: "Module functions", severity: "advisory", requiredWhen: { kind: "always" },
          requiredAuthority: "A0", requiredEvidence: ["names", "accepted"],
          expression: { kind: "groupSizeUnder", evidenceId: "names", ceiling: { kind: "baseline", evidenceId: "accepted" }, onEmpty: "unsatisfied" },
          repair: "Extract one responsibility."
        },
        {
          id: "runtime_graph", title: "Runtime graph", severity: "blocking", requiredWhen: { kind: "always" },
          requiredAuthority: "A0", requiredEvidence: ["edges"], expression: { kind: "acyclic", evidenceId: "edges" }
        }
      ]
    };
    const message = "Repair the declaration.";

    it("keeps completion and write scopes, graph resolution, and effective baseline counts visible", () => {
      const baseline = { version: 2 as const, values: {}, moduleFunctionSeed: 20,
        moduleFunctionCeilings: { "src/saturated.ts": 22, "src/small.ts": 11, "src/legacy.ts": 21 } };
      const actual = renderWorkspaceNormsToProse({
        profile,
        evidenceManifest: { version: "0.1.0", workspace: ".", entries: [
          { id: "names", source: { kind: "module-functions", pattern: "src/**/*.ts", exclude: ["**/*.spec.ts"] } },
          { id: "accepted", source: { kind: "baseline", path: ".normproof/baseline.json" } },
          { id: "edges", source: { kind: "module-graph", pattern: "src/**/*.ts", checkExports: true,
            workspaceSourceCondition: "local-source", tsconfigPath: "tsconfig.json" } }
        ] },
        baselines: { accepted: baseline }, writeBaseline: baseline,
        writeRules: { version: "0.2.0", graphPattern: "src/**/*.ts", workspaceSourceCondition: "local-source",
          tsconfigPath: "tsconfig.json", rules: [
            { id: "names", kind: "moduleFunctionBaseline", message, pattern: "src/**/*.ts", exclude: ["**/*.test.ts"] },
            { id: "layering", kind: "noReachableDependency", message, from: "src/domain/**", to: "src/runtime/**",
              excludeFrom: ["src/domain/testing/**"], excludeTo: ["src/runtime/contracts/**"], allowed: ["src/ports/**"] },
            { id: "cycles", kind: "noNewCycle", message, pattern: "src/**" },
            { id: "exports", kind: "breakingExportImpact", message, pattern: "src/public/**" },
            { id: "counterparts", kind: "counterpartAdvisory", message, pattern: "src/**",
              transform: { from: "src/(**).ts", to: "test/$1.test.ts" } }
          ] }
      });
      for (const text of [
        "excluding **/*.spec.ts", "excluding **/*.test.ts", "workspace source condition local-source",
        "TypeScript resolution from tsconfig.json", "value and type imports and re-exports", "Type-only edges are excluded",
        "seed 20 for new files", "src/legacy.ts=21, src/saturated.ts=22", "Extract one responsibility",
        "src/domain/** except src/domain/testing/**", "src/runtime/** except src/runtime/contracts/**",
        "Suggested layers: src/ports/**", "Only all-value paths count", "Advisory for public export changes in src/public/**",
        "Advisory for new files in src/**", "src/(**).ts to test/$1.test.ts"
      ]) expect(actual).toContain(text);
      expect(actual.match(/src\/saturated\.ts=22/g)).toHaveLength(1);
      expect(actual).not.toContain("src/small.ts");
      expect(Buffer.byteLength(actual, "utf8")).toBeLessThan(3_000);
    });

    it("preserves version 0.1 write constraints and their match spans", () => {
      const actual = renderWorkspaceNormsToProse({
        profile: { ...profile, obligationTemplates: [] },
        writeRules: { version: "0.1.0", rules: [
          { id: "direct", kind: "forbiddenImport", message, from: "src/*", to: "private/*" },
          { id: "directory", kind: "directoryCeiling", message, limit: 4, pattern: "src/*.ts" },
          { id: "paths", kind: "pathBoundary", message, allow: ["src/**"], deny: ["src/vendor/**"] },
          { id: "filenames", kind: "filenameTokens", message, tokens: ["-bak"], pattern: "src/**", exclude: ["src/examples/**"] },
          { id: "names", kind: "moduleFunctionCeiling", message, limit: 11, exclude: ["**/*.d.ts"] }
        ] }
      });
      for (const text of [
        "direct declared imports from src/* to private/*", "at most 4 matching files in its parent",
        "Writes must match one of src/**", "Never write paths matching src/vendor/**",
        "in src/** excluding src/examples/**", "case-insensitive substrings: -bak",
        "excluding **/*.d.ts may declare at most 11"
      ]) expect(actual).toContain(text);
    });

    it("renders the record matching contract and the two resolution modes", () => {
      const expression = {
        kind: "everyReferenceResolves", evidenceId: "claims", recordsPath: "rows", idField: "claimId", referencesField: "refs",
        filter: { field: "tags", contains: "public", notEquals: false },
        allowedStatuses: ["accepted"], statusField: "state", alternateEvidence: "attestation", alternateWhenField: "waiver",
        requestOnMissing: ["materials"], emitClaimBindings: true, onEmpty: "unsatisfied"
      } as const;
      const render = (clause: NormObligationTemplate["expression"]) => renderWorkspaceNormsToProse({
        profile: { ...profile, obligationTemplates: [{ ...profile.obligationTemplates[0]!, expression: clause }] }
      });
      const pointers = render({ ...expression, providedField: "presentRefs", disallowedReferences: ["self"] });
      for (const text of ["claims at rows", "claimId", "tags differs from false", 'containing "public"', "must be non-empty",
        "attestation", "when waiver is true", "a string in state", "present, readable evidence", "presentRefs", '["self"]',
        'request ["materials"]', "Emit claim bindings"]) expect(pointers).toContain(text);
      const records = render({ ...expression, targetRecordSet: {
        evidenceId: "citations", recordsPath: "entries", idField: "citationId", backReferenceField: "claims"
      } });
      for (const text of ["needs a reference in refs", "by citationId in citations at entries", "in its claims array"]) {
        expect(records).toContain(text);
      }
    });
  });

  describe("value terms the grammar added for baseline-relative bounds", () => {
    it("renders a baseline ceiling as an instruction with an honest escape", async () => {
      const { renderNormProfileToProse } = await import("../../src/engine/norm-prose-compiler.js");
      const profile = {
        id: "baseline-prose",
        version: "0",
        name: "Baseline prose",
        description: "Renders a ceiling whose bound the workspace accepted.",
        obligationTemplates: [
          {
            id: "declared_functions_within_module_ceiling",
            title: "No module declares more function-like names than this workspace accepted",
            severity: "advisory",
            requiredWhen: { kind: "always" },
            requiredEvidence: ["source_module_functions", "structure_baseline"],
            requiredAuthority: "A0",
            expression: {
              kind: "groupSizeUnder",
              evidenceId: "source_module_functions",
              ceiling: { kind: "baseline", evidenceId: "structure_baseline" },
              onEmpty: "unsatisfied"
            }
          }
        ]
      };

      const prose = renderNormProfileToProse(profile as never);

      // The instruction must not contain a number the pack does not have: the bound lives in the
      // workspace's baseline, so a rendered literal would be a claim nothing supports.
      expect(prose).not.toMatch(/more than \d+/);
      expect(prose).toContain("count accepted for that module path");
      expect(prose).toContain("New paths use the explicit seed in the baseline");
      // And it must name the deliberate act that changes the bound, so an agent asked to exceed it has
      // an honest reply rather than an invented one.
      expect(prose).toContain("deliberate");
      expect(prose).toContain("split");
    });

    it("renders a baseline value term by what it measures, not by its JSON field name", async () => {
      const { renderNormProfileToProse } = await import("../../src/engine/norm-prose-compiler.js");
      const profile = {
        id: "baseline-value-prose",
        version: "0",
        name: "Baseline value prose",
        description: "Renders a comparison against an accepted count.",
        obligationTemplates: [
          {
            id: "accepted_file_count",
            title: "The file count stays within the accepted value",
            severity: "advisory",
            requiredWhen: { kind: "always" },
            requiredEvidence: ["source_files", "structure_baseline"],
            requiredAuthority: "A0",
            expression: {
              kind: "compare",
              left: { kind: "count", evidenceId: "source_files" },
              operator: "<=",
              right: { kind: "baseline", evidenceId: "structure_baseline", field: "sourceFileCount" }
            }
          }
        ]
      };

      const prose = renderNormProfileToProse(profile as never);
      expect(prose).toContain("source file count");
      // The raw field name is a JSON key; a prompt carrying it would describe the artifact rather than
      // the thing the reader has to check.
      expect(prose).not.toContain("sourceFileCount");
    });
  });
});
