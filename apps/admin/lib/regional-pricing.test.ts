import { describe, expect, it } from "vitest";
import { defaultRuleSchema, duplicateRuleMessage, exceptionRuleSchema } from "./regional-pricing";

describe("defaultRuleSchema", () => {
  it.each([null, "", "   "])("rejects an absent surcharge value: %j", (surchargePct) => {
    expect(defaultRuleSchema.safeParse({ surchargePct }).success).toBe(false);
  });

  it("still coerces a non-blank numeric string", () => {
    expect(defaultRuleSchema.parse({ surchargePct: "8.5" })).toEqual({ surchargePct: 8.5 });
  });
});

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
