import { describe, expectTypeOf, it } from "vitest";
import type { ProofInputCompiledObligationDocument } from "../../../src/core/proof/proof-inputs.js";
import type { CompiledObligationDocument } from "../../../src/engine/proof/compiled-obligations.js";

describe("proof input compatibility", () => {
  it("keeps engine compiled obligation documents assignable to core proof input shape", () => {
    expectTypeOf<CompiledObligationDocument>().toMatchTypeOf<ProofInputCompiledObligationDocument>();
  });
});
