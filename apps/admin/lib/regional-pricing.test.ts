import { describe, expect, it } from "vitest";
import { duplicateRuleMessage, exceptionRuleSchema } from "./regional-pricing";

describe("exceptionRuleSchema", () => {
  it("accepts a valid UF, area, and non-negative surcharge", () => {
    expect(
      exceptionRuleSchema.safeParse({ uf: "RJ", area: "interior", surchargePct: "8" }).success,
    ).toBe(true);
  });

  it("rejects an invalid UF and negative surcharge", () => {
    expect(
      exceptionRuleSchema.safeParse({ uf: "XX", area: "capital", surchargePct: "-1" }).success,
    ).toBe(false);
  });
});

describe("duplicateRuleMessage", () => {
  it("explains the duplicate exception using the formatted region", () => {
    expect(duplicateRuleMessage("RJ", "interior")).toBe("Já existe exceção para RJ – Interior");
  });
});
