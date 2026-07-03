import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { expect } from "vitest";

const proofSurfaceFixtureDir = "test/fixtures/proof-surfaces/feedback-metadata-exclusion";

type ProofSurfaceLedger = {
  evidenceRegistry?: { items?: Array<{ id?: string }> };
  evidenceBindings?: Array<{ evidenceId?: string; evidenceIds?: string[] }>;
};

type ProofSurfaceContextBundle = {
  evidenceCards?: Array<{ id?: string; evidenceId?: string; closesOrSupportsIds?: string[] }>;
};

export type ProofSurfaceFixture = {
  ledger: ProofSurfaceLedger;
  contextBundle: ProofSurfaceContextBundle;
};

function collectRequiredEvidence(value: unknown, output: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectRequiredEvidence(item, output);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, nested] of Object.entries(value)) {
    if (key === "requiredEvidence") {
      if (typeof nested === "string") output.add(nested);
      if (Array.isArray(nested)) {
        for (const item of nested) {
          if (typeof item === "string") output.add(item);
        }
      }
    }
    collectRequiredEvidence(nested, output);
  }
}

export async function readFeedbackMetadataProofSurfaceFixture(): Promise<ProofSurfaceFixture> {
  const ledger = JSON.parse(await readFile(resolve(join(proofSurfaceFixtureDir, "ledger.json")), "utf8")) as ProofSurfaceLedger;
  const contextBundle = JSON.parse(
    await readFile(resolve(join(proofSurfaceFixtureDir, "context-bundle.json")), "utf8")
  ) as ProofSurfaceContextBundle;
  return { ledger, contextBundle };
}

export function collectFeedbackMetadataProofSurfaceIds(fixture: ProofSurfaceFixture): {
  ledgerSurfaceIds: Set<string>;
  evidenceCardSurfaceIds: Set<string>;
  requiredEvidence: Set<string>;
} {
  const ledgerSurfaceIds = new Set([
    ...(fixture.ledger.evidenceRegistry?.items ?? []).map((item) => item.id).filter((id): id is string => typeof id === "string"),
    ...(fixture.ledger.evidenceBindings ?? []).flatMap((binding) => [
      ...(typeof binding.evidenceId === "string" ? [binding.evidenceId] : []),
      ...(binding.evidenceIds ?? [])
    ])
  ]);
  const evidenceCardSurfaceIds = new Set(
    (fixture.contextBundle.evidenceCards ?? []).flatMap((card) => [
      ...(typeof card.id === "string" ? [card.id] : []),
      ...(typeof card.evidenceId === "string" ? [card.evidenceId] : []),
      ...(card.closesOrSupportsIds ?? [])
    ])
  );
  const requiredEvidence = new Set<string>();
  collectRequiredEvidence(fixture.contextBundle, requiredEvidence);
  return { ledgerSurfaceIds, evidenceCardSurfaceIds, requiredEvidence };
}

export function expectFeedbackMetadataExcluded(forbiddenIds: Iterable<string>): Promise<void> {
  return readFeedbackMetadataProofSurfaceFixture().then((fixture) => {
    const { ledgerSurfaceIds, evidenceCardSurfaceIds, requiredEvidence } = collectFeedbackMetadataProofSurfaceIds(fixture);
    for (const forbiddenId of forbiddenIds) {
      expect(ledgerSurfaceIds.has(forbiddenId), `tracked proof-surface ledger ${forbiddenId}`).toBe(false);
      expect(evidenceCardSurfaceIds.has(forbiddenId), `tracked proof-surface context evidenceCards ${forbiddenId}`).toBe(false);
      expect(requiredEvidence.has(forbiddenId), `tracked proof-surface context requiredEvidence ${forbiddenId}`).toBe(false);
    }
  });
}
