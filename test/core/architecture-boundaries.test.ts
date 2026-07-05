import { describe, expect, it } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

async function getFilesRecursively(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const res = join(dir, entry.name);
      return entry.isDirectory() ? getFilesRecursively(res) : res;
    })
  );
  return files.flat().filter((f) => f.endsWith(".ts"));
}

function extractImports(content: string): string[] {
  const imports: string[] = [];

  // Remove comments to avoid false matches
  const cleanContent = content
    .replace(/\/\/.*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

  // Match static imports: import ... from '...'
  const staticImportRegex = /import\s+[\s\S]*?from\s+["']([^"']+)["']/g;
  let match;
  while ((match = staticImportRegex.exec(cleanContent)) !== null) {
    imports.push(match[1]);
  }

  // Match static module imports: import '...'
  const staticModuleImportRegex = /import\s+["']([^"']+)["']/g;
  while ((match = staticModuleImportRegex.exec(cleanContent)) !== null) {
    imports.push(match[1]);
  }

  // Match dynamic imports: import('...')
  const dynamicImportRegex = /import\s*\(\s*["']([^"']+)["']\s*\)/g;
  while ((match = dynamicImportRegex.exec(cleanContent)) !== null) {
    imports.push(match[1]);
  }

  return imports;
}

const CONTROLLED_SCAFFOLD_RUNTIME_RUN_SOURCE = resolve("src/runtime/project-development-feedback/controlled-scaffold-run.ts");
const CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_SOURCE = resolve("src/runtime/project-development-feedback/controlled-scaffold-intake.ts");
const CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_IMPORT = "./controlled-scaffold-intake.js";
const CONTROLLED_SCAFFOLD_ADAPTER_INTAKE_RUNTIME_IMPORT =
  "../../../runtime/project-development-feedback/controlled-scaffold-intake.js";
const CONTROLLED_SCAFFOLD_INTAKE_SOURCE = resolve("src/adapters/project-development-feedback/controlled-scaffold-intake/index.ts");
const CONTROLLED_SCAFFOLD_RESUME_SOURCE = resolve("src/policy/project-development-feedback/controlled-scaffold-resume.ts");
const CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_SOURCE = resolve(
  "src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.ts"
);
const CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_SOURCE = resolve(
  "src/adapters/project-development-feedback/controlled-scaffold-review-summary/index.ts"
);
const CONTROLLED_SCAFFOLD_FIXTURE_SOURCE = resolve("test/fixtures/project-development-feedback/controlled-scaffold.ts");
const CONTROLLED_SCAFFOLD_INTAKE_CONTRACT_IMPORT =
  "../../../contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js";
const CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_CONTRACT_IMPORT =
  "../../contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js";
const CONTROLLED_SCAFFOLD_RESUME_CONTRACT_IMPORT =
  "../../contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.js";
const CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_CONTRACT_IMPORT =
  "../../../contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.js";
const CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_CONTRACT_IMPORT =
  "../../../contracts/proof/project-development-feedback/controlled-scaffold-review-summary-contracts/index.js";
const CONTROLLED_SCAFFOLD_CONTRACT_SOURCES = [
  resolve("src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.ts"),
  resolve("src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.ts"),
  resolve("src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.ts"),
  resolve("src/contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.ts"),
  resolve("src/contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.ts"),
  resolve("src/contracts/proof/project-development-feedback/controlled-scaffold-review-summary-contracts/index.ts")
] as const;
const CONTROLLED_SCAFFOLD_HOST_PROJECTION_SOURCES = [
  CONTROLLED_SCAFFOLD_RESUME_SOURCE,
  CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_SOURCE,
  CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_SOURCE
] as const;
const CONTROLLED_SCAFFOLD_NO_SOURCE_BEHAVIOR_SOURCES = [
  CONTROLLED_SCAFFOLD_RUNTIME_RUN_SOURCE,
  CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_SOURCE,
  CONTROLLED_SCAFFOLD_INTAKE_SOURCE,
  ...CONTROLLED_SCAFFOLD_HOST_PROJECTION_SOURCES,
  CONTROLLED_SCAFFOLD_FIXTURE_SOURCE
] as const;
const CONTROLLED_SCAFFOLD_TEST_SOURCES = [
  resolve("test/contracts/project-development-feedback-controlled-active-integration-scaffold.test.ts"),
  resolve("test/adapters/project-development-feedback-controlled-scaffold-intake.test.ts"),
  resolve("test/runtime/project-development-feedback-controlled-scaffold-run.test.ts"),
  resolve("test/policy/project-development-feedback-controlled-scaffold-resume.test.ts"),
  resolve("test/adapters/project-development-feedback-controlled-scaffold-dry-run-packet.test.ts"),
  resolve("test/adapters/project-development-feedback-controlled-scaffold-review-summary.test.ts")
] as const;
const CONTROLLED_SCAFFOLD_TEST_CONTRACT_IMPORTS = [
  "../../src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js",
  "../../src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js",
  "../../src/contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.js",
  "../../src/contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.js",
  "../../src/contracts/proof/project-development-feedback/controlled-scaffold-review-summary-contracts/index.js"
] as const;

describe("architecture boundary tests", () => {
  it("keeps the controlled scaffold runtime adapter exception removed", async () => {
    const source = await readFile("test/core/architecture-boundaries.test.ts", "utf8");
    const broadSkip = ["if (f === controlledScaffoldRuntimeRunPath)", "continue;"].join(" ");
    const obsoleteAllowlistName = ["allowedControlledScaffold", "RuntimeAdapterImport"].join("");
    const obsoleteAdapterImport = ["../../", "adapters/project-development-feedback/controlled-scaffold-intake/index.js"].join("");
    const runtimeImports = extractImports(await readFile(CONTROLLED_SCAFFOLD_RUNTIME_RUN_SOURCE, "utf8"));

    expect(source).not.toContain(broadSkip);
    expect(source).not.toContain(obsoleteAllowlistName);
    expect(source).not.toContain(obsoleteAdapterImport);
    expect(runtimeImports.some((path) => /\badapters\b/.test(path))).toBe(false);
    expect(runtimeImports).toContain(CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_IMPORT);
  });

  describe("controlled scaffold structure guard", () => {
    it("keeps current ownership imports locked during v0.66 inventory", async () => {
      const runtimeImports = extractImports(await readFile(CONTROLLED_SCAFFOLD_RUNTIME_RUN_SOURCE, "utf8"));
      expect(runtimeImports.some((path) => /\badapters\b/.test(path))).toBe(false);
      expect(runtimeImports).toContain(CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_IMPORT);

      const policyImports = extractImports(await readFile(CONTROLLED_SCAFFOLD_RESUME_SOURCE, "utf8"));
      expect(policyImports.some((path) => /\badapters\b/.test(path))).toBe(false);
      expect(policyImports.some((path) => /(^|\/|\.\.\/)runtime\//.test(path))).toBe(false);

      for (const contractSourcePath of CONTROLLED_SCAFFOLD_CONTRACT_SOURCES) {
        const contractImports = extractImports(await readFile(contractSourcePath, "utf8"));
        expect(contractImports.some((path) => /\badapters\b/.test(path))).toBe(false);
        expect(contractImports.some((path) => /\bpolicy\b/.test(path))).toBe(false);
        expect(contractImports.some((path) => /(^|\/|\.\.\/)runtime\//.test(path))).toBe(false);
      }
    });

    it("keeps implementation modules importing controlled scaffold DTO shapes from contracts", async () => {
      expect(extractImports(await readFile(CONTROLLED_SCAFFOLD_RUNTIME_RUN_SOURCE, "utf8"))).toContain(
        CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_CONTRACT_IMPORT
      );
      expect(extractImports(await readFile(CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_SOURCE, "utf8"))).toContain(
        CONTROLLED_SCAFFOLD_RUNTIME_INTAKE_CONTRACT_IMPORT
      );
      expect(extractImports(await readFile(CONTROLLED_SCAFFOLD_INTAKE_SOURCE, "utf8"))).toContain(
        CONTROLLED_SCAFFOLD_INTAKE_CONTRACT_IMPORT
      );
      expect(extractImports(await readFile(CONTROLLED_SCAFFOLD_RESUME_SOURCE, "utf8"))).toContain(
        CONTROLLED_SCAFFOLD_RESUME_CONTRACT_IMPORT
      );
      expect(extractImports(await readFile(CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_SOURCE, "utf8"))).toContain(
        CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_CONTRACT_IMPORT
      );
      expect(extractImports(await readFile(CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_SOURCE, "utf8"))).toContain(
        CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_CONTRACT_IMPORT
      );
    });

    it("keeps controlled scaffold adapter implementation imports out of DTO ownership", async () => {
      const intakeImports = extractImports(await readFile(CONTROLLED_SCAFFOLD_INTAKE_SOURCE, "utf8"));
      const packetImports = extractImports(await readFile(CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_SOURCE, "utf8"));
      const summaryImports = extractImports(await readFile(CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_SOURCE, "utf8"));

      expect(intakeImports).toContain(CONTROLLED_SCAFFOLD_ADAPTER_INTAKE_RUNTIME_IMPORT);
      expect(intakeImports).not.toContain("../../../policy/project-development-feedback/controlled-scaffold-resume.js");
      expect(packetImports).not.toContain("../../../policy/project-development-feedback/controlled-scaffold-resume.js");
      expect(summaryImports).not.toContain("../../../policy/project-development-feedback/controlled-scaffold-resume.js");
      expect(summaryImports).not.toContain("../controlled-scaffold-dry-run-packet/index.js");
    });

    it("keeps controlled scaffold test implementation imports builder-only", async () => {
      const importBlockPattern = /import\s*\{([\s\S]*?)\}\s*from\s*"([^"]+)";/g;
      const shapeOrVersionPattern =
        /PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_(?:INTAKE|RUNTIME_RUN|RESUME|DRY_RUN_PACKET|REVIEW_SUMMARY)_VERSION|type ControlledScaffold/;

      for (const sourcePath of CONTROLLED_SCAFFOLD_TEST_SOURCES) {
        const source = await readFile(sourcePath, "utf8");
        const implementationImports = [...source.matchAll(importBlockPattern)].filter((match) =>
          /(?:adapters|policy|runtime)\/project-development-feedback\/controlled-scaffold-/.test(match[2])
        );

        for (const implementationImport of implementationImports) {
          expect(implementationImport[1]).not.toMatch(shapeOrVersionPattern);
        }
      }
    });

    it("keeps host projection sources free of command, file, and public proof artifact behavior", async () => {
      for (const sourcePath of CONTROLLED_SCAFFOLD_NO_SOURCE_BEHAVIOR_SOURCES) {
        const source = await readFile(sourcePath, "utf8");
        expect(source).not.toMatch(/\b(readFile|writeFile|mkdir|readdir|stat|rm|rename)\b/);
        expect(source).not.toMatch(/\b(exec|spawn|fork|execFile)\b/);
        expect(source).not.toContain("verdict.json");
        expect(source).not.toContain("ledger.json");
        expect(source).not.toContain("context-bundle.json");
      }
    });

    it("keeps controlled scaffold tests from using generated benchmark artifacts or benchmark runner setup", async () => {
      for (const sourcePath of CONTROLLED_SCAFFOLD_TEST_SOURCES) {
        const source = await readFile(sourcePath, "utf8");
        expect(source).not.toMatch(/test\/benchmark\/generated/);
        expect(source).not.toMatch(/benchmark\/runners/);
        expect(source).not.toMatch(/runSoftwareSidecarBenchmark/);
        expect(source).not.toMatch(/runCrossDomainBenchmark/);
      }
    });

    it("keeps controlled scaffold tests importing stable DTO surfaces from contracts", async () => {
      const combinedSource = (await Promise.all(CONTROLLED_SCAFFOLD_TEST_SOURCES.map((sourcePath) => readFile(sourcePath, "utf8")))).join("\n");

      for (const contractImport of CONTROLLED_SCAFFOLD_TEST_CONTRACT_IMPORTS) {
        expect(combinedSource).toContain(contractImport);
      }
    });

    it("keeps controlled scaffold fixtures as thin contract-only data builders", async () => {
      const fixtureSource = await readFile(CONTROLLED_SCAFFOLD_FIXTURE_SOURCE, "utf8");
      const fixtureImports = extractImports(fixtureSource);

      expect(fixtureImports.length).toBeGreaterThan(0);
      expect(fixtureImports.every((path) => path.includes("/contracts/"))).toBe(true);
      expect(fixtureImports.some((path) => /(^|\/|\.\.\/)(adapters|policy|runtime|core)\//.test(path))).toBe(false);
      expect(fixtureSource).not.toMatch(/\b(readFile|writeFile|mkdir|readdir|stat|rm|rename)\b/);
      expect(fixtureSource).not.toMatch(/\b(exec|spawn|fork|execFile)\b/);
      expect(fixtureSource).not.toMatch(/\b(buildControlledScaffold|runControlledScaffold|runProjectDevelopment|validateProjectDevelopment)\b/);
      expect(fixtureSource).not.toMatch(/test\/benchmark\/generated/);
      expect(fixtureSource).not.toMatch(/benchmark\/runners/);
      expect(fixtureSource).not.toContain("verdict.json");
      expect(fixtureSource).not.toContain("ledger.json");
      expect(fixtureSource).not.toContain("context-bundle.json");
    });

    // v0.66.1-v0.66.3 should remove temporary implementation-layer DTO imports
    // after stable controlled scaffold DTO shapes move into contract ownership.
  });

  it("enforces layer ownership and forbidden imports", async () => {
    const srcRoot = resolve("src");

    const coreFiles = await getFilesRecursively(join(srcRoot, "core"));
    const contractsFiles = await getFilesRecursively(join(srcRoot, "contracts"));
    const manifestFiles = await getFilesRecursively(join(srcRoot, "manifest"));
    const engineFiles = await getFilesRecursively(join(srcRoot, "engine"));
    const utilsFiles = await getFilesRecursively(join(srcRoot, "utils"));
    const adaptersFiles = await getFilesRecursively(join(srcRoot, "adapters"));

    const checkForbiddenImport = async (file: string, forbiddenRegex: RegExp, message: string) => {
      const content = await readFile(file, "utf8");
      const importedPaths = extractImports(content);
      for (const path of importedPaths) {
        forbiddenRegex.lastIndex = 0;
        if (forbiddenRegex.test(path)) {
          throw new Error(`${file} violates import boundary: ${message} (found: ${path})`);
        }
      }
    };

    // Core must not import adapters
    for (const f of coreFiles) {
      await checkForbiddenImport(f, /\badapters\b/g, "Core must not import adapters");
    }

    // Core must not import manifest, policy, benchmark, or engine grouped internals
    for (const f of coreFiles) {
      await checkForbiddenImport(
        f,
        /\b(manifest|policy|benchmark|engine\/proof|engine\/task|engine\/gates|engine\/artifacts|engine\/audit|engine\/evaluation|engine\/advisory)\b/g,
        "Core must stay host-agnostic and must not import manifest, policy, benchmark, or grouped engine internals"
      );
    }

    // Contracts must not import adapters
    for (const f of contractsFiles) {
      await checkForbiddenImport(f, /\badapters\b/g, "Contracts must not import adapters");
    }

    // Manifest must not import adapters
    for (const f of manifestFiles) {
      await checkForbiddenImport(f, /\badapters\b/g, "Manifest must not import adapters");
    }

    // Engine must not import adapters
    for (const f of engineFiles) {
      await checkForbiddenImport(f, /\badapters\b/g, "Engine must not import adapters");
    }

    // norm-engine.ts must not import individual closure modules directly
    const normEnginePath = join(srcRoot, "engine", "proof", "norm-engine.ts");
    await checkForbiddenImport(
      normEnginePath,
      /\.\/(presence|final-answer|verification|mutation|package-scripts)\.js/g,
      "norm-engine.ts must not import individual closure implementation modules directly"
    );

    // Utils must not import product-semantic modules (core, engine, manifest, adapters, policy)
    for (const f of utilsFiles) {
      await checkForbiddenImport(f, /\b(core|engine|manifest|adapters|policy)\b/g, "Utils must not import product-semantic modules");
    }

    // Adapters must not import internal proof helper files when a public runtime or core API exists
    for (const f of adaptersFiles) {
      await checkForbiddenImport(f, /_internal\b/g, "Adapters must not import internal proof helpers");
    }

    // Virtual host adapter must use the runtime flow instead of proof internals when running a check
    const virtualRunnerPath = join(srcRoot, "adapters", "virtual-host", "virtual-runner.ts");
    await checkForbiddenImport(
      virtualRunnerPath,
      /\b(engine\/proof\/norm-engine|core\/proof-ledger|core\/open-obligations-summary|policy\/enforcement-policy)\b/g,
      "virtual-host adapter must call the stable runtime check flow instead of proof internals"
    );

    // evidence-binding.ts must not import TaskManifest or wildcard-matcher
    const evidenceBindingPath = join(srcRoot, "core", "evidence-binding.ts");
    await checkForbiddenImport(
      evidenceBindingPath,
      /task-manifest|wildcard-matcher/g,
      "evidence-binding.ts must not import TaskManifest or wildcard-matcher"
    );

    const runtimeFiles = await getFilesRecursively(join(srcRoot, "runtime"));
    const policyFiles = await getFilesRecursively(join(srcRoot, "policy"));

    // src/runtime must not import adapters.
    for (const f of runtimeFiles) {
      await checkForbiddenImport(f, /\badapters\b/g, "Runtime must not import adapters");
    }

    // src/core must not import src/runtime
    for (const f of coreFiles) {
      await checkForbiddenImport(f, /\bruntime\b/g, "Core must not import runtime");
    }

    // src/engine must not import src/runtime
    for (const f of engineFiles) {
      await checkForbiddenImport(f, /\bruntime\b/g, "Engine must not import runtime");
    }

    // src/manifest must not import src/runtime
    for (const f of manifestFiles) {
      await checkForbiddenImport(f, /\bruntime\b/g, "Manifest must not import runtime");
    }

    // src/contracts must not import src/runtime
    for (const f of contractsFiles) {
      await checkForbiddenImport(f, /(^|\/|\.\.\/)runtime\//g, "Contracts must not import runtime");
    }

    // src/contracts must not import src/core
    for (const f of contractsFiles) {
      await checkForbiddenImport(f, /\bcore\b/g, "Contracts must not import core");
    }

    // src/contracts must not import src/policy
    for (const f of contractsFiles) {
      await checkForbiddenImport(f, /\bpolicy\b/g, "Contracts must not import policy");
    }

    // src/policy must not import src/adapters
    for (const f of policyFiles) {
      await checkForbiddenImport(f, /\badapters\b/g, "Policy must not import adapters");
    }

    // src/policy must not import src/runtime
    for (const f of policyFiles) {
      await checkForbiddenImport(f, /(^|\/|\.\.\/)runtime\//g, "Policy must not import runtime");
    }

    // pi-shadow adapter check file must not directly import norm-engine, proof-ledger, or enforcement policy
    const shadowCheckRunPath = join(srcRoot, "adapters", "pi-shadow", "check", "check-run.ts");
    await checkForbiddenImport(
      shadowCheckRunPath,
      /\b(norm-engine|proof-ledger|enforcement-policy|truth-kernel|open-obligations-summary)\b/g,
      "pi-shadow check-run adapter must not import core evaluation, ledger creation, enforcement, or summary logic directly"
    );
  });

  it("extracts multiline imports correctly", () => {
    const code = `
      import {
        foo,
        bar
      } from "../adapters/foo.js";
    `;
    const imports = extractImports(code);
    expect(imports).toContain("../adapters/foo.js");
  });

  it("extracts dynamic import calls correctly", () => {
    const code = `
      const x = await import("../adapters/bar.js");
    `;
    const imports = extractImports(code);
    expect(imports).toContain("../adapters/bar.js");
  });
  it("catches forbidden imports in negative sample", () => {
    // Negative sample: verify the test catches violations
    const badCode = `
      import { something } from "../core/forbidden.js";
      import { other } from "../policy/also-forbidden.js";
    `;
    const imports = extractImports(badCode);
    const coreRegex = /\bcore\b/;
    const policyRegex = /\bpolicy\b/;
    
    expect(imports.some(path => coreRegex.test(path))).toBe(true);
    expect(imports.some(path => policyRegex.test(path))).toBe(true);
  });

  it("catches core imports in contracts layer", () => {
    const badCode = `import { something } from "../core/forbidden.js";`;
    const imports = extractImports(badCode);
    const coreRegex = /\bcore\b/;

    expect(imports.some(path => coreRegex.test(path))).toBe(true);
  });

  it("catches policy imports in contracts layer", () => {
    const badCode = `import { something } from "../policy/forbidden.js";`;
    const imports = extractImports(badCode);
    const policyRegex = /\bpolicy\b/;

    expect(imports.some(path => policyRegex.test(path))).toBe(true);
  });

  it("catches runtime imports in contracts layer", () => {
    const badCode = `import { something } from "../runtime/forbidden.js";`;
    const imports = extractImports(badCode);
    const runtimeRegex = /\bruntime\b/;
    
    expect(imports.some(path => runtimeRegex.test(path))).toBe(true);
  });

  it("catches adapters imports in contracts layer", () => {
    const badCode = `import { something } from "../adapters/forbidden.js";`;
    const imports = extractImports(badCode);
    const adaptersRegex = /\badapters\b/;
    
    expect(imports.some(path => adaptersRegex.test(path))).toBe(true);
  });

  it("keeps Gate Run Record contract and builder inside metadata boundaries", async () => {
    const contractSource = await readFile(resolve("src/contracts/proof/gate-run-record-contracts.ts"), "utf8");
    const builderSource = await readFile(resolve("src/engine/gates/gate-run-record-builder.ts"), "utf8");
    const forbiddenImports = [
      "/adapters/",
      "/runtime/",
      "/benchmark/",
      "/test/",
      "/engine/proof/",
      "/core/"
    ];

    for (const pattern of forbiddenImports) {
      expect(contractSource).not.toContain(pattern);
      expect(builderSource).not.toContain(pattern);
    }
  });

  it("keeps Task Workspace and Context Selection metadata inside projection boundaries", async () => {
    const taskWorkspaceContract = await readFile(resolve("src/contracts/artifacts/task-workspace-contracts.ts"), "utf8");
    const contextSelectionContract = await readFile(resolve("src/contracts/artifacts/context-selection-contracts.ts"), "utf8");
    const selectorSource = await readFile(resolve("src/engine/artifacts/context-selection-builder.ts"), "utf8");
    const forbiddenImports = [
      "/adapters/",
      "/runtime/",
      "/benchmark/",
      "/test/",
      "/engine/proof/",
      "/core/",
      "/policy/"
    ];

    for (const pattern of forbiddenImports) {
      expect(taskWorkspaceContract).not.toContain(pattern);
      expect(contextSelectionContract).not.toContain(pattern);
      expect(selectorSource).not.toContain(pattern);
    }
  });
});
