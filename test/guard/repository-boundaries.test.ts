import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as repairControl from "../../src/runtime/repair-control/index.js";

const CLEAN_TS_FILE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*\.ts$/;
const FORBIDDEN_WORDING_CODE_POINTS = [
  [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
  [114, 111, 117, 116, 101],
  [21442, 32771],
  [23398, 20064],
  [20854, 20182, 20179, 24211, 21517]
] as const;
const FORBIDDEN_WORDING = FORBIDDEN_WORDING_CODE_POINTS.map((codePoints) => String.fromCodePoint(...codePoints));
const WORDING_SCAN_EXTENSIONS = new Set([".json", ".jsonl", ".md", ".patch", ".porcelain", ".ts", ".txt"]);
const WORDING_SCAN_EXCLUDED_PATHS = new Set([
  "test/benchmark/report.md",
  "test/benchmark/summary.json",
  "test/benchmark/cross-domain/report.md",
  "test/benchmark/cross-domain/summary.json"
]);

async function trackedTsFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(async (entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? trackedTsFiles(path) : path.endsWith(".ts") ? [path] : [];
  }))).flat();
}

async function scanTextFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(async (entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return scanTextFiles(path);
    const extension = entry.name.includes(".") ? `.${entry.name.split(".").at(-1) ?? ""}` : "";
    return WORDING_SCAN_EXCLUDED_PATHS.has(path.replaceAll("\\", "/")) || !WORDING_SCAN_EXTENSIONS.has(extension) ? [] : [path];
  }))).flat();
}

describe("repository boundaries", () => {
  /**
   * Ordering that reaches a durable artifact must not depend on the host's locale.
   *
   * `localeCompare` without an explicit locale collates by the runtime default, which varies with the
   * environment and with how Node's ICU was built, and it disagrees with code-unit order on the
   * identifier shapes this project uses — `claim_map` versus `claimMap` swap, and a Turkish default
   * reorders `import_graph` against `ipython_trace`. Evidence identifiers reach `ledger.json` through an
   * obligation's `evidenceRefs`, so the same pack over the same evidence produced different bytes on
   * different hosts, which is exactly what replay is supposed to rule out.
   *
   * `compareUnicodeCodeUnits` in `src/utils/canonical-json.ts` is the established owner. The directories
   * below are the proof-critical ones; advisory and projection builders elsewhere order output for
   * people to read and are deliberately not covered.
   *
   * `src/adapters/sidecar-file` is on the list even though it is an adapter, because the evidence
   * collector *is* where evidence content is ordered: a file-set's path list and the module graph's edge
   * list are both emitted as evidence an obligation then reads. Leaving it off is how two locale sorts
   * survived there — the guard's own rationale covered them and its directory list did not.
   */
  it("orders proof-critical output by code unit rather than by locale", async () => {
    const proofCritical = [
      ...(await trackedTsFiles("src/core")),
      ...(await trackedTsFiles("src/engine/proof")),
      ...(await trackedTsFiles("src/contracts/proof")),
      ...(await trackedTsFiles("src/adapters/sidecar-file"))
    ];
    expect(proofCritical.length).toBeGreaterThan(0);

    for (const file of proofCritical) {
      const source = await readFile(file, "utf8");
      expect(source.includes("localeCompare"), `${file} must order by code unit, not by locale`).toBe(false);
    }
  });

  it("keeps one owner for the glob translation the judge and the gate share", async () => {
    // The judge and the per-write gate must read a pattern identically, or the gate denies writes
    // continuous integration accepts. Four modules previously held byte-equivalent copies of this
    // translation and nothing failed while they agreed, so the agreement is asserted structurally.
    const definitions: string[] = [];
    for (const file of await trackedTsFiles("src")) {
      const source = await readFile(file, "utf8");
      if (/function\s+glob(?:Pattern)?ToRegExp\b/.test(source)) definitions.push(file);
    }

    expect(definitions).toEqual(["src/utils/glob-pattern.ts"]);
  });

  it("keeps static imports before executable declarations", async () => {
    for (const file of await trackedTsFiles("src")) {
      const source = await readFile(file, "utf8");
      const firstExecutable = source.search(/^[ \t]*(?:export\s+)?(?:async\s+)?(?:abstract\s+)?(?:function|class|enum|const|let|var)\b/m);
      if (firstExecutable < 0) continue;
      for (const match of source.matchAll(/^[ \t]*import\b/gm)) {
        expect(match.index, `${file} must keep imports at the module header`).toBeLessThan(firstExecutable);
      }
    }
  });

  it("keeps the root entry limited to stable operations and source-consumer types", () => {
    expect(Object.keys(repairControl).sort()).toEqual([
      "advanceRepairControl",
      "approveRepairControl",
      "confirmRepairControlDurableSnapshot",
      "observeRepairControlDurableSnapshot",
      "observeRepairControlLoop",
      "observeRepairControlReadiness",
      "startRepairControl",
      "stopRepairControl",
      "validateRepairControlPolicy"
    ]);
  });

  it("keeps wildcard exports and internal mutation authority out of the root entry", async () => {
    const source = await readFile("src/runtime/repair-control/index.ts", "utf8");
    expect(source).not.toMatch(/export \* from/);
    for (const name of ["transitionRepairControl", "createRepairControlTransitionRecord", "writeExclusive", "writeAtomic"]) expect(source).not.toContain(name);
  });

  it("keeps adapters away from transition authority and internal mutation modules", async () => {
    for (const file of await trackedTsFiles("src/adapters")) {
      const source = await readFile(file, "utf8");
      expect(source).not.toMatch(/repair-control\/(?:admission|binding|commit|records|restoration|store|transition)\.js/);
      expect(source).not.toMatch(/repair-control\/advancement\//);
      expect(source).not.toMatch(/\b(?:initializeRepairControlLoop|commitRepairControlTransition|transitionRepairControl|createRepairControlTransitionRecord|RepairControlEvent|RepairControlState|RepairControlTransitionRecord|RepairControlCommittedHead)\b/);
      for (const match of source.matchAll(/from\s+["']([^"']*runtime\/repair-control\/[^"']+)["']/g)) {
        expect(
          match[1],
          `${file} must use only the stable repair-control entry`
        ).toMatch(/repair-control\/index\.js$/);
      }
    }
  });

  it("keeps the repair control supervisor adapter within stable responsibilities", async () => {
    const directory = "src/adapters/cli-supervisor/repair-control";
    const files = (await readdir(directory)).sort();
    expect(files.length).toBeLessThanOrEqual(6);
    for (const required of ["action.ts", "driver.ts", "execution.ts", "output.ts"]) {
      expect(files).toContain(required);
    }
    const [action, driver, execution, output] = await Promise.all([
      readFile(join(directory, "action.ts"), "utf8"),
      readFile(join(directory, "driver.ts"), "utf8"),
      readFile(join(directory, "execution.ts"), "utf8"),
      readFile(join(directory, "output.ts"), "utf8")
    ]);
    for (const source of [action, driver, execution]) {
      for (const match of source.matchAll(/from\s+["']([^"']*runtime\/repair-control\/[^"']+)["']/g)) {
        expect(match[1]).toMatch(/repair-control\/index\.js$/);
      }
    }
    expect(action).toContain('from "../../../runtime/repair-control/index.js"');
    expect(driver).toContain('from "../../../runtime/repair-control/index.js"');
    expect(execution).toContain('from "../../../runtime/repair-control/index.js"');
    expect(action).not.toMatch(/RepairControlAt|createdAt|new Date|childStdin|\.stdin|workflow event|committed head/i);
    expect(execution).not.toMatch(/advanceRepairControl|approveRepairControl|stopRepairControl|storeRepairResult|completion-claim/i);
    expect(driver).not.toMatch(/startRepairControl|approveRepairControl|stopRepairControl|executeControlAction|handleControlCommand|completion-claim/i);
    expect(output).not.toMatch(/runtime\/repair-control|workflow event|transition record|committed head|canonical record|policy=/i);
  });

  it("bounds repair-control directories without freezing private filenames", async () => {
    const rootFiles = (await readdir("src/runtime/repair-control", { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => entry.name);
    expect(rootFiles.length).toBeLessThanOrEqual(15);
    expect(rootFiles).toContain("index.ts");
    for (const directory of ["advancement", "readiness"]) {
      const files = (await readdir(`src/runtime/repair-control/${directory}`))
        .filter((name) => name.endsWith(".ts"));
      expect(files.length).toBeLessThanOrEqual(6);
      expect(files).toContain("index.ts");
    }
  });

  it("keeps durable snapshot construction behind the stable runtime boundary", async () => {
    const projection = await readFile(
      "src/adapters/cli-supervisor/session-lifecycle/durable-projection.ts",
      "utf8"
    );
    expect(projection).toContain("observeRepairControlDurableSnapshot");
    expect(projection).not.toMatch(/repair-control\/(?:observation|restoration|readiness\/derive)\.js/);
    const snapshot = await readFile(
      "src/runtime/repair-control/readiness/durable-snapshot.ts",
      "utf8"
    );
    expect(snapshot).toContain("deriveRepairControlDecisionFromSnapshot");
    expect(snapshot).not.toMatch(/writeFile|writeContained|commitRepairControl/);
  });

  it("keeps source and test filenames and wording within the repository guard", async () => {
    const files = [...(await trackedTsFiles("src")), ...(await trackedTsFiles("test"))];
    for (const file of files) {
      const name = file.split(/[\\/]/).at(-1) ?? file;
      expect(CLEAN_TS_FILE_NAME.test(name), `${file} should use lowercase kebab-case naming`).toBe(true);
    }
    for (const file of ["STRUCTURE.md", ...(await scanTextFiles("src")), ...(await scanTextFiles("test"))]) {
      const source = await readFile(file, "utf8");
      for (const forbidden of FORBIDDEN_WORDING) expect(source.includes(forbidden), `${file} must not contain reserved wording`).toBe(false);
    }
  });

  // The layer rule this test used to open with — core, engine, runtime, and policy must not import
  // from adapters — moved to `dependency-direction.test.ts` and to
  // `norm-packs/repository-engineering-v0`, which assert it over a parsed module graph instead of a
  // regular expression. Keeping both would be a duplicate semantic owner, and the graph version is
  // strictly stronger: it does not match a path inside a comment, it follows transitive paths, and
  // it names the offending edge. The remaining assertions below have no second owner.
  it("keeps process-record and supervisor boundaries intact", async () => {
    const processFiles = [
      "src/runtime/agent-task/task-packet-builder.ts",
      "src/runtime/agent-task/task-meta.ts",
      "src/runtime/agent-task/task-store.ts",
      ...(await trackedTsFiles("src/runtime/checkpoint")),
      ...(await trackedTsFiles("src/runtime/verification")),
      ...(await trackedTsFiles("src/runtime/agent-gate")),
      ...(await trackedTsFiles("src/runtime/agent-repair")),
      ...(await trackedTsFiles("src/runtime/agent-delivery")),
      ...(await trackedTsFiles("src/runtime/agent-reconciliation")),
      ...(await trackedTsFiles("src/runtime/agent-completion")),
      ...(await trackedTsFiles("src/runtime/repair-control")),
      ...(await trackedTsFiles("src/runtime/run-records"))
    ];
    for (const file of processFiles) expect(await readFile(file, "utf8"), `${file} must not name proof artifact outputs`).not.toMatch(/["'](?:verdict|ledger)\.json["']/);
    for (const file of await trackedTsFiles("src/adapters/cli-supervisor")) {
      const source = await readFile(file, "utf8");
      expect(source, `${file} must not write files`).not.toMatch(/\bwriteFile\b/);
      expect(source, `${file} must not name proof artifact outputs`).not.toMatch(/["'](?:verdict|ledger)\.json["']/);
    }
  });

  it("keeps validated readers and narrow runtime public entries in place", async () => {
    for (const file of ["src/runtime/verification/verification-store.ts", "src/runtime/agent-gate/gate-store.ts", "src/runtime/agent-repair/repair-store.ts"]) {
      expect(await readFile(file, "utf8"), `${file} must use contained validated reads`).toContain("readContainedValidatedJsonFile");
    }
    expect(await readFile("src/runtime/checkpoint/index.ts", "utf8")).not.toContain("readCheckpointRecord");
    expect(await readFile("src/runtime/verification/index.ts", "utf8")).not.toContain("readStoredVerification");
    expect(await readFile("src/runtime/agent-gate/index.ts", "utf8")).not.toContain("buildGateResult");
    expect(await readFile("src/runtime/agent-repair/index.ts", "utf8")).not.toContain("buildRepairPacket");
  });

  it("keeps domain input validation separate from shared file mechanics", async () => {
    const files = [
      "src/adapters/cli-supervisor/repair-result/file-reader.ts",
      "src/adapters/cli-supervisor/completion-claim/file-reader.ts"
    ];
    for (const file of files) {
      const source = await readFile(file, "utf8");
      expect(source).toContain("structured-input/file-reader.js");
      expect(source).not.toMatch(/node:fs|node:path|path-safety/);
    }
  });

  it("reuses one durable completion candidate fixture", async () => {
    for (const file of [
      "test/runtime/agent-completion/claim-store.test.ts",
      "test/adapters/cli-supervisor/supervisor-completion-claim.test.ts"
    ]) {
      const source = await readFile(file, "utf8");
      expect(source).toContain("createCompletionCandidateFixture");
      expect(source).not.toContain("reconcileRepairResult");
      expect(source).not.toContain("advanceRepairControlAt");
    }
  });
});
