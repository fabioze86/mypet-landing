import { describe, it, expect } from "vitest";
import { REVIEW_STATUSES } from "./reviews";

describe("REVIEW_STATUSES", () => {
  it("contém os três status esperados, pendente primeiro", () => {
    expect(REVIEW_STATUSES).toEqual(["pendente", "aprovado", "rejeitado"]);
  });
});
