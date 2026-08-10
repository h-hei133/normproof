import { describe, expect, it } from "vitest";
import type { EvidenceContentReader, RunInputs } from "../../src/contracts/base/types.js";
import { compileNormProfile, evaluateCompiledRun } from "../../src/engine/proof/norm-engine.js";
import { parseNormProfile } from "../../src/manifest/norm-profile.js";
import { parseTaskManifest } from "../../src/manifest/task-manifest.js";
import { evaluateEnforcement } from "../../src/policy/enforcement-policy.js";

/**
 * Advisory obligations are the diagnostic tier: reported without blocking.
 *
 * A run whose blocking obligations all hold but which carries open advisory obligations is
 * `partial`, and `partial` must not block. Without this tier every norm is all-or-nothing, so an
 * author leaves a rule out entirely rather than landing it as a diagnostic while it stabilizes.
 */

const manifestText = JSON.stringify({
  version: "0.5",
  taskId: "severity-tier",
  normProfile: "severity-tier-v0",
  mode: "read_only",
  goal: "Exercise the advisory severity tier.",
  workspace: ".",
  allowsMutation: false,
  verification: { required: false, commands: [] }
});

function profileText(severities: { blocking: string; advisory: string }): string {
  return JSON.stringify({
    id: "severity-tier-v0",
    version: "0",
    name: "Severity Tier Fixture",
    description: "Fixture profile exercising blocking and advisory obligations.",
    obligationTemplates: [
      {
        id: "must_hold",
        title: "Blocking evidence is present",
        severity: severities.blocking,
        requiredWhen: "always",
        requiredEvidence: ["required_evidence"],
        closureId: "evidence_presence_only",
        requiredAuthority: "A0"
      },
      {
        id: "should_hold",
        title: "Advisory evidence is present",
        severity: severities.advisory,
        requiredWhen: "always",
        requiredEvidence: ["optional_evidence"],
        closureId: "evidence_presence_only",
        requiredAuthority: "A0"
      }
    ]
  });
}

const reader: EvidenceContentReader = async () => ({ content: "present\n" });

function runInputs(presentEvidenceIds: readonly string[]): RunInputs {
  const evidences = Object.fromEntries(
    ["required_evidence", "optional_evidence"].map((id) => [
      id,
      {
        id,
        path: `evidence/${id}.txt`,
        present: presentEvidenceIds.includes(id),
        byteSize: presentEvidenceIds.includes(id) ? 8 : 0,
        contentLoaded: false
      }
    ])
  );
  return { runId: "severity-tier", taskText: "Exercise the advisory severity tier.", taskAllowsMutation: false, evidences };
}

async function verdictFor(presentEvidenceIds: readonly string[]) {
  const task = parseTaskManifest(manifestText, "task.json");
  const profile = parseNormProfile(profileText({ blocking: "blocking", advisory: "advisory" }), "profile.json");
  const compiled = compileNormProfile(profile, task);
  const evaluated = await evaluateCompiledRun(runInputs(presentEvidenceIds), compiled, task, reader);
  return evaluated.verdict;
}

describe("obligation severity tiers", () => {
  it("accepts advisory templates and marks the compiled obligation non-blocking", () => {
    const profile = parseNormProfile(profileText({ blocking: "blocking", advisory: "advisory" }), "profile.json");
    const compiled = compileNormProfile(profile, parseTaskManifest(manifestText, "task.json"));

    expect(compiled.obligations.map((obligation) => obligation.severity)).toEqual(["blocking", "advisory"]);
  });

  it("rejects a severity outside the declared tiers", () => {
    expect(() => parseNormProfile(profileText({ blocking: "blocking", advisory: "warning" }), "profile.json"))
      .toThrow(/severity must be blocking or advisory/);
  });

  it("derives partial when only advisory obligations are open", async () => {
    const verdict = await verdictFor(["required_evidence"]);

    expect(verdict.status).toBe("partial");
    expect(verdict.obligations.find((obligation) => obligation.id === "must_hold")?.status).toBe("satisfied");
    expect(verdict.obligations.find((obligation) => obligation.id === "should_hold")?.status).not.toBe("satisfied");
  });

  it("derives not_proven when a blocking obligation is open, regardless of advisory state", async () => {
    const verdict = await verdictFor(["optional_evidence"]);

    expect(verdict.status).toBe("not_proven");
  });

  it("derives proven when every obligation holds", async () => {
    const verdict = await verdictFor(["required_evidence", "optional_evidence"]);

    expect(verdict.status).toBe("proven");
  });

  it("does not block a partial verdict even in blocking enforcement mode", async () => {
    const verdict = await verdictFor(["required_evidence"]);
    const enforcement = evaluateEnforcement(verdict, {
      mode: "blocking",
      repairPlanAvailable: false,
      createdAt: "2026-06-11T00:00:00.000Z"
    });

    // The whole point of the tier: an advisory obligation must not behave like a blocking one.
    expect(enforcement.wouldBlock).toBe(false);
    expect(enforcement.didBlock).toBe(false);
    expect(enforcement.exitCode).toBe(0);
  });
});
