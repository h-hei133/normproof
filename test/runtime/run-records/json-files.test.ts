import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  readValidatedJsonFile,
  writeContainedFileAtomic,
  writeContainedJsonFileExclusive,
  writeJsonFileAtomic
} from "../../../src/runtime/run-records/json-files.js";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("run-record JSON files", () => {
  it("does not follow a contained output symlink during an atomic file write", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-contained-file-"));
    tempDirs.push(root);
    const runRoot = join(root, "run");
    const outside = join(root, "outside.txt");
    const target = join(runRoot, "command.txt");
    await mkdir(runRoot, { recursive: true });
    await writeFile(outside, "outside");
    await symlink(outside, target);

    await expect(writeContainedFileAtomic(runRoot, target, Buffer.from("inside"))).rejects.toThrow();
    expect(await readFile(outside, "utf8")).toBe("outside");
  });

  it("distinguishes missing, invalid JSON, and invalid validated data", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-json-files-"));
    tempDirs.push(root);
    const path = join(root, "record.json");
    const validate = (value: unknown): { id: string } => {
      if (typeof value !== "object" || value === null || (value as { id?: unknown }).id !== "ok") {
        throw new Error("id invalid");
      }
      return { id: "ok" };
    };

    expect(await readValidatedJsonFile(path, validate)).toMatchObject({ status: "missing" });
    await writeFile(path, "not json\n", "utf8");
    expect(await readValidatedJsonFile(path, validate)).toMatchObject({ status: "invalid" });
    await writeFile(path, '{"id":"bad"}\n', "utf8");
    expect(await readValidatedJsonFile(path, validate)).toMatchObject({ status: "invalid" });
    await writeFile(path, '{"id":"ok"}\n', "utf8");
    expect(await readValidatedJsonFile(path, validate)).toEqual({
      status: "ok",
      value: { id: "ok" }
    });
  });

  it("atomically replaces compact JSON without leaving temporary files", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-json-write-"));
    tempDirs.push(root);
    const path = join(root, "nested", "record.json");

    await writeJsonFileAtomic(path, { value: 1 });
    await writeJsonFileAtomic(path, { value: 2 });

    expect(JSON.parse(await readFile(path, "utf8"))).toEqual({ value: 2 });
    const entries = await import("node:fs/promises").then(({ readdir }) =>
      readdir(join(root, "nested"))
    );
    expect(entries).toEqual(["record.json"]);
  });

  it("removes its temporary file when safe replacement fails", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-json-failed-replace-"));
    tempDirs.push(root);
    const path = join(root, "record.json");
    await mkdir(path);

    await expect(writeJsonFileAtomic(path, { value: 1 })).rejects.toBeDefined();

    expect((await readdir(root)).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  it("publishes one complete exclusive JSON file and removes temporary names", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-json-exclusive-"));
    tempDirs.push(root);
    const path = join(root, "run", "session-lease.json");

    const results = await Promise.allSettled([
      writeContainedJsonFileExclusive(root, path, { owner: "first", values: Array(100).fill("a") }),
      writeContainedJsonFileExclusive(root, path, { owner: "second", values: Array(100).fill("b") })
    ]);

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(results.filter(({ status }) => status === "rejected")).toHaveLength(1);
    const stored = JSON.parse(await readFile(path, "utf8")) as { owner: string; values: string[] };
    expect(["first", "second"]).toContain(stored.owner);
    expect(stored.values).toHaveLength(100);
    expect((await readdir(join(root, "run"))).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });
});
