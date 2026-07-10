import { describe, expect, it } from "vitest";
import { compareCreatedAtAndId } from "../../../src/runtime/run-records/record-order.js";

describe("run-record ordering", () => {
  it("orders by created time and uses stable id as the tie breaker", () => {
    const values = [
      { createdAt: "2026-07-10T00:00:01.000Z", id: "record_a" },
      { createdAt: "2026-07-10T00:00:00.000Z", id: "record_z" },
      { createdAt: "2026-07-10T00:00:01.000Z", id: "record_b" }
    ];

    expect(values.sort(compareCreatedAtAndId).map((value) => value.id)).toEqual([
      "record_z",
      "record_a",
      "record_b"
    ]);
  });
});
