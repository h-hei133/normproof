import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as repairControl from "../../../src/runtime/repair-control/index.js";
import type {
  RepairControlRequiredCanonicalIdentity
} from "../../../src/runtime/repair-control/index.js";
import * as store from "../../../src/runtime/repair-control/store.js";
import * as completeCommits from "../../../src/runtime/repair-control/commit.js";

describe("repair control stable facade", () => {
  it("exports the bounded canonical identity type through the stable entry", async () => {
    const identity: RepairControlRequiredCanonicalIdentity = {
      kind: "repair_delivery",
      repairPacketId: "repair_packet_facade",
      deliveryId: "delivery_facade"
    };
    expect(identity.kind).toBe("repair_delivery");
    const root = join(process.cwd(), "src", "runtime", "repair-control");
    const [stable, readiness] = await Promise.all([
      readFile(join(root, "index.ts"), "utf8"),
      readFile(join(root, "readiness", "index.ts"), "utf8")
    ]);
    expect(stable).toContain("RepairControlRequiredCanonicalIdentity");
    expect(readiness).toMatch(/export\s+type\s*\{\s*RepairControlRequiredCanonicalIdentity\s*\}/);
  });

  it("exports only high-level operations and the preflight policy validator", () => {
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

  it("keeps complete initialization, transition commit, and restoration internal operations coherent", () => {
    expect(Object.keys(store).sort()).toEqual([
      "commitRepairControlTransition",
      "initializeRepairControlLoop",
      "restoreRepairControlLoop"
    ]);
    for (const partialOperation of [
      "storeRepairControlLoopDefinition",
      "storeRepairControlInitialRoundRecord",
      "storeRepairControlCommittedHead",
      "storeRepairControlRoundRecord",
      "storeRepairControlTransitionRecord"
    ]) {
      expect(repairControl).not.toHaveProperty(partialOperation);
    }
  });

  it("keeps complete commits as the only internal mutation operations", () => {
    expect(Object.keys(completeCommits).sort()).toEqual([
      "commitRepairControlTransitionCommit",
      "initializeRepairControlLoopCommit"
    ]);
  });

  it("keeps partial writers absent from production exports and test imports", async () => {
    const root = process.cwd();
    expect(existsSync(join(root, "src", "runtime", "repair-control", "persistence.ts"))).toBe(false);
    const partial = /\bstoreRepairControl(?:LoopDefinition|InitialRoundRecord|CommittedHead|RoundRecord|TransitionRecord)\b/;
    for (const directory of ["src", "test"] as const) {
      const base = join(root, directory);
      const entries = await readdir(base, { recursive: true });
      for (const entry of entries.filter((path) => path.endsWith(".ts"))) {
        const content = await readFile(join(base, entry), "utf8");
        expect(content).not.toMatch(/from\s+["'][^"']*repair-control\/persistence\.js["']/);
        if (entry.endsWith(join("runtime", "repair-control", "facade.test.ts"))) continue;
        expect(content).not.toMatch(partial);
      }
    }
  });

  it("keeps layout and low-level I/O out of the stable facade", async () => {
    const root = join(process.cwd(), "src", "runtime", "repair-control");
    const [storeSource, indexSource, restoration] = await Promise.all([
      readFile(join(root, "store.ts"), "utf8"),
      readFile(join(root, "index.ts"), "utf8"),
      readFile(join(root, "restoration.ts"), "utf8")
    ]);
    expect(storeSource).not.toMatch(/RepairControlCommitIo|writeExclusive|writeAtomic|\.\/layout\.js/);
    expect(indexSource).not.toMatch(/RepairControlCommitIo|writeExclusive|writeAtomic|\.\/layout\.js/);
    expect(restoration).toContain('from "./layout.js"');
    expect(restoration).not.toContain('from "./commit.js"');
  });

  it("keeps advancement entry exports pure and stable operation time internal", async () => {
    const root = join(process.cwd(), "src", "runtime", "repair-control");
    const [entry, start, advance, readiness, stable] = await Promise.all([
      readFile(join(root, "advancement", "index.ts"), "utf8"),
      readFile(join(root, "advancement", "start.ts"), "utf8"),
      readFile(join(root, "advancement", "advance.ts"), "utf8"),
      readFile(join(root, "readiness", "index.ts"), "utf8"),
      readFile(join(root, "index.ts"), "utf8")
    ]);
    expect(entry).not.toMatch(/^(?:import|const|let|function|type|interface)\b/m);
    expect(entry).not.toContain("SAFE_REPAIR_CONTROL_FACTS");
    expect(entry).not.toContain("createdAt");
    expect(start).not.toContain('from "./index.js"');
    expect(advance).not.toContain('from "./index.js"');
    expect(readiness).not.toMatch(/export\s+(?:async\s+)?function\s+\w+At\b/);
    expect(stable).not.toContain("RepairControlAt");
  });

  it("keeps internal repair-control types and transition authority out of root source exports", async () => {
    const source = await readFile(join(process.cwd(), "src", "runtime", "repair-control", "index.ts"), "utf8");
    for (const name of [
      "RepairControlEvent",
      "RepairControlState",
      "RepairControlActionIntent",
      "RepairControlTransitionRecord",
      "RepairControlCommittedHead",
      "transitionRepairControl",
      "createRepairControlTransitionRecord",
      "RepairControlCommitIo",
      "withRepairControlAdmission",
      "repairControlLayout",
      "RepairControlBinding",
      "snapshotRepairControlOwnedStorage",
      "settleRepairControlMutation"
    ]) expect(source).not.toMatch(new RegExp(`\\b${name}\\b`));
    for (const module of [
      "admission",
      "binding",
      "commit",
      "identity",
      "layout",
      "measurements",
      "records",
      "settlement",
      "transition"
    ]) expect(source).not.toContain(`./${module}.js`);
  });

  it("keeps observation read-only and independent from mutation commits", async () => {
    const source = await readFile(
      join(process.cwd(), "src", "runtime", "repair-control", "observation.ts"),
      "utf8"
    );
    expect(source).not.toContain('from "./commit.js"');
    expect(source).not.toMatch(/\b(?:initializeRepairControlLoop|commitRepairControlTransition)\b/);
    expect(source).not.toMatch(/writeContainedJsonFile|writeFile|rm\(/);
  });
});
