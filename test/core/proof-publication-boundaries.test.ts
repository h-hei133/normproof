import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const candidateSources = [
  "src/core/proof-publication-candidate/index.ts",
  "src/runtime/proof-publication-candidate/index.ts",
  "src/adapters/cli-supervisor/proof-publication-candidate/execution.ts"
];

describe("proof publication candidate boundaries", () => {
  it("contains no writer, command, retry, polling, timer, or background authority", async () => {
    const sources = await Promise.all(candidateSources.map((path) => readFile(path, "utf8")));
    const combined = sources.join("\n");
    for (const forbidden of [
      "writeFile",
      "appendFile",
      "rename(",
      "mkdir(",
      "exec(",
      "spawn(",
      "setTimeout",
      "setInterval",
      "retry(",
      "poll("
    ]) expect(combined).not.toContain(forbidden);
    expect(combined).not.toContain("command-handler");
    expect(combined).not.toContain("control-actions");
    expect(combined).not.toContain("proof-preview");
  });

  it("keeps RunInputs frozen and uses one shared canonical serializer", async () => {
    const [runInputs, canonicalJson, canonicalCompatibility, runtimeCandidate, coreCandidate] = await Promise.all([
      readFile("src/contracts/base/types.ts", "utf8"),
      readFile("src/utils/canonical-json.ts", "utf8"),
      readFile("src/core/canonical-json.ts", "utf8"),
      readFile("src/runtime/proof-publication-candidate/index.ts", "utf8"),
      readFile("src/core/proof-publication-candidate/index.ts", "utf8")
    ]);
    const shape = runInputs.match(/export type RunInputs = \{([\s\S]*?)\n\};/u)?.[1] ?? "";
    expect(shape).toContain("runId: string");
    expect(shape).toContain("taskText: string");
    expect(shape).toContain("taskAllowsMutation?: boolean");
    expect(shape).toContain("evidences?: EvidenceMap");
    expect(shape).not.toMatch(/publication|preview|artifact|manifest|output|finalAnswer/u);
    expect((canonicalJson.match(/export function canonicalJsonArtifact/g) ?? [])).toHaveLength(1);
    expect(canonicalCompatibility).toContain("../utils/canonical-json.js");
    expect(runtimeCandidate).toContain("buildCanonicalProofPublicationCandidate");
    expect(coreCandidate).toContain("canonicalJsonArtifact");
    expect(runtimeCandidate).not.toContain("JSON.stringify");
    expect(coreCandidate).not.toContain("JSON.stringify");
  });

  it("keeps candidate adapter free of proof writers while Supervisor exposes sealed publish commands", async () => {
    const [model, handler, actions, execution] = await Promise.all([
      readFile("src/adapters/cli-supervisor/command/command-model.ts", "utf8"),
      readFile("src/adapters/cli-supervisor/command-handler.ts", "utf8"),
      readFile("src/adapters/cli-supervisor/control-actions.ts", "utf8"),
      readFile("src/adapters/cli-supervisor/proof-publication-candidate/execution.ts", "utf8")
    ]);
    expect(model).toContain("/np publish");
    expect(model).toContain("/np recover publication");
    expect(handler).toContain("renderSupervisorPublicationResult");
    expect(actions).toContain("executeSupervisorPublish");
    expect(execution).not.toMatch(/write.*(?:verdict|ledger)|(?:verdict|ledger).*write/iu);
    expect(execution).not.toContain("writeExclusiveSynced");
  });
});
