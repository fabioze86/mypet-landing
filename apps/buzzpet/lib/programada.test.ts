import { describe, expect, it } from "vitest";
import { RETAIL } from "./empresa";
import { NOS_PROGRAMADA, ehProgramavel } from "./programada";

// BuzzPet: compra programada desligada (é recurso da AZ Pet).
describe("compra programada desligada", () => {
  it("sem configuração e sem nós programáveis", () => {
    expect(RETAIL.programada).toBeUndefined();
    expect(NOS_PROGRAMADA).toEqual([]);
  });

  it("nenhum produto é programável", () => {
    expect(ehProgramavel({ name: "AREIA SILICA 1,8KG", category: { slug: "gatos-banheiros-e-areias" } })).toBe(false);
    expect(ehProgramavel({ name: "TAPETE HIGIENICO 30 UN", category: { slug: "caes-higiene-tapete-higienico" } })).toBe(false);
  });
});
