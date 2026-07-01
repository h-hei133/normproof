import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { TaskManifest, VerificationCommand } from "../../../manifest/task-manifest.js";
import type { Verdict } from "../../../contracts/base/types.js";
import { writeRunArtifacts } from "../check/check-run.js";
import { writeVerificationRunsEvidence } from "../capture/verification-capture.js";

export const STABLE_FIXTURE_TIMESTAMP = "2026-06-11T00:00:00.000Z";
export const SERIALIZED_FIXTURE_NAMES = [
  "successful-multi-command",
  "failed-multi-command",
  "missing-evidence-manifest"
] as const;
const DEFAULT_FIXTURES_ROOT = join("test", "fixtures", "v0.8.2");

type SerializedFixtureName = (typeof SERIALIZED_FIXTURE_NAMES)[number];

type FixtureSpec = {
  name: SerializedFixtureName;
  finalAnswer: string;
  verificationCommands: VerificationCommand[];
  captureVerification: boolean;
  expectedStatuses: Verdict["status"][];
};

export type RegenerateSerializedFixturesOptions = {
  fixturesRoot?: string;
};

const fixtureGoal = "Fix a bug and run all verification commands.";
const baseVerificationCommands: VerificationCommand[] = [
  ["/bin/sh", "-c", "printf 'typecheck passed\\n'"],
  ["/bin/sh", "-c", "printf 'tests passed\\n'"]
];

const fixtureSpecs: FixtureSpec[] = [
  {
    name: "successful-multi-command",
    finalAnswer: "Changed src/fix.ts and ran typecheck and tests.",
    verificationCommands: baseVerificationCommands,
    captureVerification: true,
    expectedStatuses: ["proven"]
  },
  {
    name: "failed-multi-command",
    finalAnswer: "Changed src/fix.ts and ran typecheck and tests.",
    verificationCommands: [
      baseVerificationCommands[0] as VerificationCommand,
      ["/bin/sh", "-c", "printf 'tests failed\\n'; exit 1"]
    ],
    captureVerification: true,
    expectedStatuses: ["failed"]
  },
  {
    name: "missing-evidence-manifest",
    finalAnswer: "Changed src/fix.ts but verification evidence is missing.",
    verificationCommands: baseVerificationCommands,
    captureVerification: false,
    expectedStatuses: ["partial", "not_proven"]
  }
];

function stableJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function taskManifestFor(spec: FixtureSpec): TaskManifest {
  return {
    version: "0.5",
    taskId: spec.name,
    normProfile: "software-completion-v0",
    mode: "software-dev",
    goal: fixtureGoal,
    workspace: ".",
    allowsMutation: true,
    verification: {
      required: true,
      commands: spec.verificationCommands
    }
  };
}

async function writeFixtureInputs(runDir: string, spec: FixtureSpec): Promise<void> {
  const evidenceDir = join(runDir, "evidence");

  await rm(runDir, { recursive: true, force: true });
  await mkdir(evidenceDir, { recursive: true });

  await writeFile(join(runDir, "task.md"), `${fixtureGoal}\n`, "utf8");
  await writeFile(join(runDir, "task.json"), stableJson(taskManifestFor(spec)), "utf8");
  await writeFile(
    join(runDir, "run-metadata.json"),
    stableJson({
      runId: spec.name,
      workspace: ".",
      createdAt: STABLE_FIXTURE_TIMESTAMP,
      normproofMilestone: "v0.8.2",
      taskText: fixtureGoal
    }),
    "utf8"
  );
  await writeFile(join(evidenceDir, "pi-final-answer.md"), `${spec.finalAnswer}\n`, "utf8");
  await writeFile(join(evidenceDir, "git-status.txt"), "Changes not staged for commit\n", "utf8");
  await writeFile(join(evidenceDir, "git-diff.patch"), "diff --git a/src/fix.ts b/src/fix.ts\n", "utf8");
  await writeFile(join(evidenceDir, "changed-files.txt"), "src/fix.ts\n", "utf8");
}

async function regenerateFixture(fixturesRoot: string, spec: FixtureSpec): Promise<void> {
  const runDir = join(fixturesRoot, spec.name);

  await writeFixtureInputs(runDir, spec);

  if (spec.captureVerification) {
    await writeVerificationRunsEvidence(runDir, runDir, spec.verificationCommands);
  }

  const { verdict } = await writeRunArtifacts(runDir, {
    generatedAt: STABLE_FIXTURE_TIMESTAMP
  });

  if (!spec.expectedStatuses.includes(verdict.status)) {
    throw new Error(
      `${spec.name}: expected verdict ${spec.expectedStatuses.join(" or ")}, received ${verdict.status}`
    );
  }
}

export async function regenerateSerializedFixtures(
  options: RegenerateSerializedFixturesOptions = {}
): Promise<void> {
  const RealDate = globalThis.Date;
  class MockDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) {
        super(STABLE_FIXTURE_TIMESTAMP);
      } else {
        // @ts-ignore
        super(...args);
      }
    }
    static now() {
      return new RealDate(STABLE_FIXTURE_TIMESTAMP).getTime();
    }
  }
  globalThis.Date = MockDate as unknown as typeof Date;

  try {
    const fixturesRoot = resolve(options.fixturesRoot ?? DEFAULT_FIXTURES_ROOT);

    await mkdir(fixturesRoot, { recursive: true });

    for (const spec of fixtureSpecs) {
      await regenerateFixture(fixturesRoot, spec);
    }
  } finally {
    globalThis.Date = RealDate;
  }
}

function parseArgs(args: string[]): RegenerateSerializedFixturesOptions {
  if (args.length === 0) return {};

  if (args.length === 2 && args[0] === "--fixtures-root") {
    return { fixturesRoot: args[1] };
  }

  throw new Error("Usage: regenerate-fixtures.ts [--fixtures-root <path>]");
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));

  await regenerateSerializedFixtures(options);

  console.log(
    JSON.stringify(
      {
        fixturesRoot: options.fixturesRoot === undefined ? DEFAULT_FIXTURES_ROOT : "<custom>",
        fixtures: SERIALIZED_FIXTURE_NAMES
      },
      null,
      2
    )
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
