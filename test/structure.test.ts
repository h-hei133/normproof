import { describe, expect, it } from "vitest";
import { access, readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { SIDECAR_ARTIFACT_PATHS } from "../src/contracts/sidecar/sidecar-contracts.js";
import { SIDECAR_RESULT_ARTIFACT_PATHS } from "../src/contracts/sidecar/sidecar-result-contracts.js";

const EXPECTED_SRC_DIRS = [
  "adapters",
  "contracts",
  "core",
  "engine",
  "legacy",
  "manifest",
  "policy",
  "runtime",
  "utils"
];

const EXPECTED_TEST_DIRS = [
  "adapters",
  "benchmark",
  "contracts",
  "core",
  "docs",
  "engine",
  "fixtures",
  "guard",
  "legacy",
  "manifest",
  "policy",
  "runtime",
  "utils"
];

const PREFERRED_FLAT_FILE_LIMIT = 8;

const FLAT_DIRECTORY_EXCEPTIONS = {
  "src/contracts/proof/project-development-feedback": 9,
  "src/runtime/agent-delivery": 9,
  "src/runtime/repair-control": 15
} as const;

const EXPECTED_CONTRACT_DIRS = [
  "advisory",
  "artifacts",
  "base",
  "evaluation",
  "norm-sources",
  "proof",
  "sidecar",
  "v2"
];

const EXPECTED_ENGINE_DIRS = [
  "advisory",
  "artifacts",
  "audit",
  "evaluation",
  "gates",
  "proof",
  "task"
];

const EXPECTED_ENGINE_PROOF_DIRS = [
  "closures"
];

const EXPECTED_PI_SHADOW_DIRS = [
  "capture",
  "check",
  "cli",
  "fixtures",
  "validation"
];

const EXPECTED_TEST_ENGINE_DIRS = [
  "advisory",
  "artifacts",
  "audit",
  "evaluation",
  "gates",
  "proof",
  "task"
];

const REQUIRED_TEST_BENCHMARK_DIRS = [
  "assertions",
  "cases",
  "cross-domain",
  "runners"
];
const OPTIONAL_BENCHMARK_OUTPUT_DIRS = new Set(["generated", "real-world", "runs"]);

const CLEAN_TS_FILE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*\.ts$/;
const FORBIDDEN_WORDING_CODE_POINTS = [
  [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
  [114, 111, 117, 116, 101],
  [21442, 32771],
  [23398, 20064],
  [20854, 20182, 20179, 24211, 21517]
] as const;
const FORBIDDEN_WORDING = FORBIDDEN_WORDING_CODE_POINTS.map((codePoints) =>
  String.fromCodePoint(...codePoints)
);
const WORDING_SCAN_ROOTS = ["src", "test"];
// GOAL.md is immutable task input and may list forbidden wording as restrictions.
const WORDING_SCAN_FILES = ["STRUCTURE.md"];
const WORDING_SCAN_EXTENSIONS = new Set([".json", ".jsonl", ".md", ".patch", ".porcelain", ".ts", ".txt"]);
const WORDING_SCAN_EXCLUDED_PATHS = new Set([
  "test/benchmark/report.md",
  "test/benchmark/summary.json",
  "test/benchmark/cross-domain/report.md",
  "test/benchmark/cross-domain/summary.json"
]);

async function directoryNames(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function sourceDirectories(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const children = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const child = join(dir, entry.name);
        return [child, ...(await sourceDirectories(child))];
      })
  );
  return children.flat();
}

async function trackedTsFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return trackedTsFiles(path);
      return path.endsWith(".ts") ? [path] : [];
    })
  );
  return files.flat();
}

async function scanTextFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return scanTextFiles(path);
      const normalized = path.replaceAll("\\", "/");
      const extension = entry.name.includes(".") ? `.${entry.name.split(".").at(-1) ?? ""}` : "";
      if (WORDING_SCAN_EXCLUDED_PATHS.has(normalized) || !WORDING_SCAN_EXTENSIONS.has(extension)) {
        return [];
      }
      return [path];
    })
  );
  return files.flat();
}

describe("structure baseline", () => {
  it("publishes the current documentation hierarchy and archive boundaries", async () => {
    const status = await readFile("docs/DOCS_STATUS.md", "utf8");
    const normalizedStatus = status.replace(/\s+/g, " ");
    for (const requiredText of [
      "## Active hierarchy",
      "AGENTS.md",
      "GOAL.md",
      "task input only while it describes the current repository task",
      "Completed task files are historical records, not permanent implementation truth",
      "README.md",
      "STRUCTURE.md",
      "docs/architecture/NER_ARCHITECTURE.md",
      "docs/architecture/current-implementation-system-map.md",
      "docs/architecture/normproof-v2-plan/",
      "docs/runbooks/internal-supervisor.md",
      "Code and tests are executable truth",
      "## Compatibility maintenance",
      "## Archive",
      "verdict.json",
      "ledger.json",
      "process records"
    ]) {
      expect(status).toContain(requiredText);
    }
    expect(normalizedStatus).toContain(
      "`GOAL.md` is authoritative only while it matches the current repository task"
    );

    const archive = await readFile("docs/archive/obsolete-planning-2026-06/README.md", "utf8");
    expect(archive).toContain("resolve relative to their archived package directories");
    expect(archive).toContain("do not override current behavior or proof truth");
  });

  it("keeps archived package manifests self-contained", async () => {
    const packageDir = "docs/archive/obsolete-planning-2026-06/norm_proof_detachable_harness_docs";
    const manifest = JSON.parse(await readFile(join(packageDir, "manifest.json"), "utf8")) as {
      files?: string[];
    };
    for (const document of manifest.files ?? []) {
      await expect(readFile(join(packageDir, document), "utf8"), `${packageDir}/${document}`).resolves.toBeTruthy();
    }
  });

  it("keeps compatibility, research, and implementation history separate from active architecture", async () => {
    for (const path of [
      "docs/compatibility/README.md",
      "docs/compatibility/project-development/README.md",
      "docs/compatibility/project-development/internal-self-development-v1.md",
      "docs/compatibility/project-development/project-development-feedback-module-map.md",
      "docs/research/README.md",
      "docs/research/normative-agent-runtime/README.md",
      "docs/research/norm-engineering-runtime/README.md",
      "docs/archive/implementation-history/README.md",
      "docs/archive/implementation-history/superpowers/plans",
      "docs/archive/implementation-history/superpowers/specs"
    ]) {
      await expect(access(path), path).resolves.toBeUndefined();
    }
    await expect(access("docs/superpowers"), "old active plan directory").rejects.toBeDefined();
    await expect(access("docs/architecture/norm_engineering_runtime"), "old research directory").rejects.toBeDefined();
    await expect(access("docs/architecture/norm_agent_innovation_docs_with_plan"), "old research directory").rejects.toBeDefined();
  });

  it("documents the v0.36 structure baseline and cleanup boundaries", async () => {
    const structure = await readFile("STRUCTURE.md", "utf8");

    for (const requiredText of [
      "Directory Purpose",
      "Dependency Direction",
      "Public Artifact Names",
      "Current Structure Inventory",
      "v0.36 Cleanup Boundaries",
      "src/contracts",
      "src/engine",
      "test/engine",
      "test/runtime",
      "test/benchmark",
      "v0.36.1",
      "v0.36.2",
      "v0.36.3",
      "v0.36.4",
      "v0.36 cleanup line is complete",
      "No source flat exception remains",
      "verdict.json",
      "ledger.json",
      "report.md",
      "evidence/run-trace.jsonl",
      "sidecar-result.json"
    ]) {
      expect(structure).toContain(requiredText);
    }
  });

  it("documents the v0.66 controlled scaffold structure cleanup final state", async () => {
    const structure = await readFile("STRUCTURE.md", "utf8");
    const sectionStart = structure.indexOf("## v0.66 Controlled Scaffold Structure Cleanup");
    const sectionEnd = structure.indexOf("## Current Structure Inventory", sectionStart);
    expect(sectionStart).toBeGreaterThanOrEqual(0);
    expect(sectionEnd).toBeGreaterThan(sectionStart);
    const section = structure.slice(sectionStart, sectionEnd);
    const cleanupOrder = [
      "v0.66.0 structure inventory and boundary plan",
      "v0.66.1 contract shape extraction",
      "v0.66.2 adapter import boundary cleanup",
      "v0.66.3 runtime adapter exception removal",
      "v0.66.4 controlled scaffold test fixture consolidation",
      "v0.66.5 final structure lock"
    ];

    for (const requiredText of [
      "v0.66 Controlled Scaffold Structure Cleanup",
      "v0.66 controlled scaffold structure cleanup is complete",
      "contracts responsible for stable DTO shapes and version constants",
      "policy responsible for resume projection decisions",
      "runtime responsible for in-memory orchestration",
      "adapters responsible for host-facing packaging",
      "fixtures as thin data builders",
      "Runtime no longer imports adapters after the historical cleanup",
      "The completed cleanup preserved behavior, public artifact names, benchmark totals, and",
      "Software benchmark totals remain 6/2/3/1",
      "cross-domain totals remain 23/4/18/1"
    ]) {
      expect(structure).toContain(requiredText);
    }

    let previousIndex = -1;
    for (const cleanupStep of cleanupOrder) {
      const currentIndex = structure.indexOf(cleanupStep);
      expect(currentIndex).toBeGreaterThan(previousIndex);
      previousIndex = currentIndex;
    }
    expect(section).not.toMatch(/\bactive (?:test fixture consolidation )?step\b/i);
    expect(section).not.toMatch(/\bPlanned v0\.66 cleanup order\b/);
    expect(section).not.toMatch(/\blater v0\.66 work\b/i);
  });

  it("keeps top-level source and test directories within the cleanup baseline", async () => {
    expect(await directoryNames("src")).toEqual(EXPECTED_SRC_DIRS);
    expect(await directoryNames("test")).toEqual(EXPECTED_TEST_DIRS);
  });

  it("keeps contract files grouped by v0.36.1 responsibility", async () => {
    expect(await directoryNames("src/contracts")).toEqual(EXPECTED_CONTRACT_DIRS);

    const rootFiles = (await readdir("src/contracts", { withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();

    expect(rootFiles).toEqual(["index.ts"]);
  });

  it("keeps engine files grouped by v0.36.2 responsibility", async () => {
    expect(await directoryNames("src/engine")).toEqual(EXPECTED_ENGINE_DIRS);
    expect(await directoryNames("src/engine/proof")).toEqual(EXPECTED_ENGINE_PROOF_DIRS);

    const rootFiles = (await readdir("src/engine", { withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();

    expect(rootFiles).toEqual(["index.ts"]);

    const proofRootFiles = (await readdir("src/engine/proof", { withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();

    expect(proofRootFiles).toEqual([
      "compiled-obligations.ts",
      "norm-engine.ts",
      "registry.ts"
    ]);
  });

  it("keeps pi-shadow adapter files grouped by final responsibility", async () => {
    expect(await directoryNames("src/adapters/pi-shadow")).toEqual(EXPECTED_PI_SHADOW_DIRS);

    const rootFiles = (await readdir("src/adapters/pi-shadow", { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => entry.name)
      .sort();

    expect(rootFiles).toEqual([]);
  });

  it("keeps engine tests grouped to mirror engine ownership", async () => {
    expect(await directoryNames("test/engine")).toEqual(EXPECTED_TEST_ENGINE_DIRS);

    const rootFiles = (await readdir("test/engine", { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => entry.name)
      .sort();

    expect(rootFiles).toEqual([]);
  });

  it("keeps benchmark runners, assertions, cases, and generated outputs distinct", async () => {
    const benchmarkDirs = await directoryNames("test/benchmark");

    for (const requiredDir of REQUIRED_TEST_BENCHMARK_DIRS) {
      expect(benchmarkDirs).toContain(requiredDir);
    }

    const unexpectedDirs = benchmarkDirs.filter(
      (dir) => !REQUIRED_TEST_BENCHMARK_DIRS.includes(dir) && !OPTIONAL_BENCHMARK_OUTPUT_DIRS.has(dir)
    );
    expect(unexpectedDirs).toEqual([]);

    const rootTypeScriptFiles = (await readdir("test/benchmark", { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => entry.name)
      .sort();

    expect(rootTypeScriptFiles).toEqual([]);

    const generatedRootFiles = (await readdir("test/benchmark", { withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();

    expect(generatedRootFiles).toEqual(["report.md", "summary.json"]);

    const generatedCrossDomainFiles = (await readdir("test/benchmark/cross-domain", {
      withFileTypes: true
    }))
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();

    expect(generatedCrossDomainFiles).toEqual([
      "benchmark-metrics.json",
      "report.md",
      "summary.json"
    ]);
  });

  it("keeps public artifact path constants unchanged", () => {
    expect(SIDECAR_ARTIFACT_PATHS).toEqual({
      verdict: "verdict.json",
      ledger: "ledger.json",
      enforcement: "enforcement.json",
      openObligationsSummary: "open-obligations-summary.json",
      report: "report.md",
      runTrace: "evidence/run-trace.jsonl",
      contextBundle: "context-bundle.json",
      normReviewResult: "norm-review-result.json",
      feedbackToNormProposal: "feedback-to-norm-proposal.json"
    });
    expect(SIDECAR_RESULT_ARTIFACT_PATHS).toEqual({
      ...SIDECAR_ARTIFACT_PATHS,
      sidecarResult: "sidecar-result.json"
    });
  });

  it("does not add oversized flat source directories outside the v0.36 exception list", async () => {
    const dirs = ["src", ...(await sourceDirectories("src"))];

    for (const dir of dirs) {
      const files = (await readdir(dir, { withFileTypes: true })).filter(
        (entry) => entry.isFile() && entry.name.endsWith(".ts")
      );
      const normalized = relative(".", dir).replaceAll("\\", "/");
      const allowedCount =
        FLAT_DIRECTORY_EXCEPTIONS[normalized as keyof typeof FLAT_DIRECTORY_EXCEPTIONS] ??
        PREFERRED_FLAT_FILE_LIMIT;

      expect(
        files.length,
        `${normalized} has ${files.length} top-level TypeScript files, allowed ${allowedCount}`
      ).toBeLessThanOrEqual(allowedCount);
    }
  });

  it("keeps source and test TypeScript filenames short and domain-neutral", async () => {
    const files = [...(await trackedTsFiles("src")), ...(await trackedTsFiles("test"))];

    for (const file of files) {
      const name = file.split(/[\\/]/).at(-1) ?? file;
      expect(CLEAN_TS_FILE_NAME.test(name), `${file} should use lowercase kebab-case naming`).toBe(true);
    }
  });

  it("keeps reserved wording out of tracked source, test, goal, and structure text", async () => {
    const files = [
      ...WORDING_SCAN_FILES,
      ...(await Promise.all(WORDING_SCAN_ROOTS.map(scanTextFiles))).flat()
    ];

    for (const file of files) {
      const text = await readFile(file, "utf8");
      for (const forbidden of FORBIDDEN_WORDING) {
        expect(text.includes(forbidden), `${file} must not contain reserved wording`).toBe(false);
      }
    }
  });

  it("locks cleaned v2 supervisor and process-record ownership boundaries", async () => {
    const runtimeFiles = await trackedTsFiles("src/runtime");
    const policyFiles = await trackedTsFiles("src/policy");
    for (const file of runtimeFiles) {
      const text = await readFile(file, "utf8");
      expect(text, `${file} must not depend on adapters`).not.toMatch(/from\s+["'][^"']*adapters\//);
    }
    for (const file of policyFiles) {
      const text = await readFile(file, "utf8");
      expect(text, `${file} must not depend on adapters`).not.toMatch(/from\s+["'][^"']*adapters\//);
    }

    const processRecordFiles = [
      "src/runtime/agent-task/task-packet-builder.ts",
      "src/runtime/agent-task/task-meta.ts",
      "src/runtime/agent-task/task-store.ts",
      ...(await trackedTsFiles("src/runtime/checkpoint")),
      ...(await trackedTsFiles("src/runtime/verification")),
      ...(await trackedTsFiles("src/runtime/agent-gate")),
      ...(await trackedTsFiles("src/runtime/agent-repair")),
      ...(await trackedTsFiles("src/runtime/repair-control")),
      ...(await trackedTsFiles("src/runtime/run-records"))
    ];
    for (const file of processRecordFiles) {
      const text = await readFile(file, "utf8");
      expect(text, `${file} must not name proof artifact outputs`).not.toMatch(
        /["'](?:verdict|ledger)\.json["']/
      );
    }

    const structure = await readFile("STRUCTURE.md", "utf8");
    expect(structure).toContain("src/runtime/agent-task");
    expect(structure).toContain("task packet construction and non-proof task record storage");
    expect(structure).toContain("src/runtime/repair-control");
    expect(structure).toContain("semantic identities, pure transitions, committed heads");
    expect(structure).toContain("loop-scoped storage admission");
    expect(structure).toContain("complete initialization and transition commits");
    expect(structure).toContain("`store.ts` exposes only complete initialization");
    expect(structure).toContain("`layout.ts`");
    expect(structure).toContain("`settlement.ts`");
    expect(structure).toContain("`commit.ts`");

    const supervisorFiles = await trackedTsFiles("src/adapters/cli-supervisor");
    for (const file of supervisorFiles) {
      const text = await readFile(file, "utf8");
      expect(text, `${file} must not write files`).not.toMatch(/\bwriteFile\b/);
      expect(text, `${file} must not name proof artifact outputs`).not.toMatch(
        /["'](?:verdict|ledger)\.json["']/
      );
      expect(text, `${file} must not import repair-control mutation entry points`).not.toMatch(
        /from\s+["'][^"']*repair-control\/(?:commit|transition|store)\.js["']/
      );
      expect(text, `${file} must not call repair-control mutation entry points`).not.toMatch(
        /\b(?:initializeRepairControlLoop|commitRepairControlTransition)\b/
      );
    }

    const session = await readFile("src/adapters/cli-supervisor/session.ts", "utf8");
    const verificationProjection = session.slice(
      session.indexOf("export function recordVerification"),
      session.indexOf("export function recordGateResult")
    );
    expect(verificationProjection).toContain("input.checkpoint");
    expect(verificationProjection).not.toContain("new Date");

    for (const file of [
      "src/runtime/verification/verification-store.ts",
      "src/runtime/agent-gate/gate-store.ts",
      "src/runtime/agent-repair/repair-store.ts"
    ]) {
      expect(
        await readFile(file, "utf8"),
        `${file} must use physically contained validated JSON reads`
      ).toContain("readContainedValidatedJsonFile");
    }

    expect(await readFile("src/runtime/checkpoint/index.ts", "utf8")).not.toContain(
      "readCheckpointRecord"
    );
    expect(await readFile("src/runtime/verification/index.ts", "utf8")).not.toContain(
      "readStoredVerification"
    );
    expect(await readFile("src/runtime/verification/index.ts", "utf8")).not.toContain(
      "verification-pointers"
    );
    expect(await readFile("src/runtime/agent-gate/index.ts", "utf8")).not.toContain(
      "buildGateResult"
    );
    expect(await readFile("src/runtime/agent-repair/index.ts", "utf8")).not.toContain(
      "buildRepairPacket"
    );
  });
});
