import { lstat, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { installBaseline, readBaselineSnapshot } from "../../../src/adapters/cli/baseline-store.js";

const roots: string[] = [];
async function fixture() {
  await mkdir("tmp", { recursive: true });
  const root = await mkdtemp(resolve("tmp/baseline-store-"));
  roots.push(root);
  await mkdir(root + "/.normproof");
  await writeFile(root + "/.normproof/baseline.json", "old bytes\n");
  return root;
}
afterEach(async () => { for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true }); });

describe("baseline atomic installation", () => {
  it("installs complete bytes and replays without changing file identity", async () => {
    const root = await fixture();
    expect(await installBaseline(root, await readBaselineSnapshot(root), "new bytes\n"))
      .toEqual({ status: "written", mutation: "written" });
    const snapshot = await readBaselineSnapshot(root);
    expect(await installBaseline(root, snapshot, "new bytes\n")).toEqual({ status: "replayed", mutation: "none" });
    expect((await lstat(root + "/.normproof/baseline.json")).ino).toBe(snapshot.file!.ino);
  });

  it("rejects conflicting replay and competing owners without replacing their resources", async () => {
    const root = await fixture();
    const previous = await readBaselineSnapshot(root);
    await writeFile(root + "/.normproof/baseline.json", "foreign bytes\n");
    expect(await installBaseline(root, previous, "new bytes\n")).toMatchObject({ status: "conflict", mutation: "none" });
    await writeFile(root + "/.normproof/baseline.json.lock", "foreign owner\n");
    expect(await installBaseline(root, await readBaselineSnapshot(root), "new bytes\n")).toMatchObject({ status: "conflict", mutation: "none" });
    expect(await readFile(root + "/.normproof/baseline.json.lock", "utf8")).toBe("foreign owner\n");
    expect(await readFile(root + "/.normproof/baseline.json", "utf8")).toBe("foreign bytes\n");
  });

  it("keeps the old complete file on a simulated interruption before rename and refuses automatic retry", async () => {
    const root = await fixture();
    const interrupted = await installBaseline(root, await readBaselineSnapshot(root), "new bytes\n", async (from, to) => {
      expect(await readFile(from, "utf8")).toBe("new bytes\n");
      expect(await readFile(to, "utf8")).toBe("old bytes\n");
      throw new Error("simulated interruption before rename");
    });
    expect(interrupted).toMatchObject({ status: "uncertain", mutation: "uncertain" });
    expect(await readFile(root + "/.normproof/baseline.json", "utf8")).toBe("old bytes\n");
    expect(await readFile(root + "/.normproof/baseline.json.pending", "utf8")).toBe("new bytes\n");
    expect(await installBaseline(root, await readBaselineSnapshot(root), "new bytes\n")).toMatchObject({ status: "conflict" });
    if (process.env.BASELINE_ACCEPTANCE_OUTPUT) console.log(JSON.stringify({ interrupted, visible: "old bytes\n", pending: "new bytes\n", lockRetained: true }));
  });

  it("does not describe a lost rename response as rollback", async () => {
    const root = await fixture();
    const lost = await installBaseline(root, await readBaselineSnapshot(root), "new bytes\n", async (from, to) => {
      await rename(from, to);
      throw new Error("simulated lost response after rename");
    });
    expect(lost).toMatchObject({ status: "uncertain", mutation: "uncertain" });
    expect(await readFile(root + "/.normproof/baseline.json", "utf8")).toBe("new bytes\n");
    await expect(lstat(root + "/.normproof/baseline.json.lock")).resolves.toBeDefined();
  });

  it("rejects a replaced file identity even when its bytes match", async () => {
    const root = await fixture();
    const previous = await readBaselineSnapshot(root);
    await writeFile(root + "/replacement.json", previous.text!);
    await rename(root + "/replacement.json", root + "/.normproof/baseline.json");
    expect(await installBaseline(root, previous, "new bytes\n")).toMatchObject({ status: "conflict", mutation: "none" });
  });

  it("serializes competing accept candidates without a silent last-writer win", async () => {
    const root = await fixture();
    const previous = await readBaselineSnapshot(root);
    let release!: () => void;
    let reached!: () => void;
    const atInstall = new Promise<void>(done => { reached = done; });
    const resume = new Promise<void>(done => { release = done; });
    const first = installBaseline(root, previous, "first\n", async (from, to) => {
      reached();
      await resume;
      await rename(from, to);
    });
    await atInstall;
    try {
      expect(await installBaseline(root, previous, "second\n")).toMatchObject({ status: "conflict", mutation: "none" });
    } finally { release(); }
    expect(await first).toMatchObject({ status: "written" });
    expect(await readFile(root + "/.normproof/baseline.json", "utf8")).toBe("first\n");
  });
});
