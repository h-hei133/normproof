import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  regenerateSerializedFixtures,
  SERIALIZED_FIXTURE_NAMES,
  STABLE_FIXTURE_TIMESTAMP
} from "../../src/adapters/pi-shadow/fixtures/regenerate-fixtures.js";
import {
  ENFORCEMENT_SCHEMA_ID,
  VERIFICATION_RUNS_SCHEMA_ID,
  validateEnforcementArtifact,
  validateVerificationRunsArtifact
} from "../../src/contracts/artifacts/artifact-contracts.js";

const committedFixturesRoot = resolve("test", "fixtures", "v0.8.2");

async function listFiles(root: string, current = root): Promise<string[]> {
  const entries = await readdir(current, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const absolutePath = join(current, entry.name);

      if (entry.isDirectory()) {
        return listFiles(root, absolutePath);
      }

      return [relative(root, absolutePath)];
    })
  );

  return files.flat().sort();
}

async function readFixtureText(root: string, relativePath: string): Promise<string> {
  return readFile(join(root, relativePath), "utf8");
}

function assertNoVolatileValues(text: string, generatedRoot: string): void {
  expect(text).not.toContain(generatedRoot);
  expect(text).not.toContain(tmpdir());

  for (const timestamp of text.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g) ?? []) {
    expect(timestamp).toBe(STABLE_FIXTURE_TIMESTAMP);
  }
}

describe("v0.8.3 deterministic fixture regeneration", () => {
  it("exposes an npm fixtures:regen command", async () => {
    const packageJson = JSON.parse(await readFile(resolve("package.json"), "utf8")) as {
      scripts?: Record<string, string>;
    };

    expect(packageJson.scripts?.["fixtures:regen"]).toBe(
      "tsx src/adapters/pi-shadow/fixtures/regenerate-fixtures.ts"
    );
  });

  it("regenerates v0.8.2 serialized fixtures without volatile output", async () => {
    const generatedRoot = await mkdtemp(join(tmpdir(), "normproof-fixtures-"));

    await regenerateSerializedFixtures({ fixturesRoot: generatedRoot });

    const committedFiles = await listFiles(committedFixturesRoot);
    const generatedFiles = await listFiles(generatedRoot);

    expect(generatedFiles).toEqual(committedFiles);

    for (const relativePath of committedFiles) {
      const generatedText = await readFixtureText(generatedRoot, relativePath);

      assertNoVolatileValues(generatedText, generatedRoot);
      expect(generatedText).toBe(await readFixtureText(committedFixturesRoot, relativePath));
    }
  });

  it("keeps regenerated multi-command verification-runs artifacts schema-valid", async () => {
    const generatedRoot = await mkdtemp(join(tmpdir(), "normproof-fixtures-"));

    await regenerateSerializedFixtures({ fixturesRoot: generatedRoot });

    for (const fixtureName of SERIALIZED_FIXTURE_NAMES.filter((name) => name !== "missing-evidence-manifest")) {
      const verificationRuns = JSON.parse(
        await readFixtureText(generatedRoot, join(fixtureName, "evidence", "verification-runs.json"))
      ) as unknown;

      expect(validateVerificationRunsArtifact(verificationRuns, "evidence/verification-runs.json")).toMatchObject({
        schemaId: VERIFICATION_RUNS_SCHEMA_ID,
        status: "pass",
        errors: []
      });
    }
  });

  it("keeps regenerated enforcement artifacts schema-valid", async () => {
    const generatedRoot = await mkdtemp(join(tmpdir(), "normproof-fixtures-"));

    await regenerateSerializedFixtures({ fixturesRoot: generatedRoot });

    for (const fixtureName of SERIALIZED_FIXTURE_NAMES) {
      const enforcement = JSON.parse(
        await readFixtureText(generatedRoot, join(fixtureName, "enforcement.json"))
      ) as unknown;

      expect(validateEnforcementArtifact(enforcement, "enforcement.json")).toMatchObject({
        schemaId: ENFORCEMENT_SCHEMA_ID,
        status: "pass",
        errors: []
      });
    }
  });
});
