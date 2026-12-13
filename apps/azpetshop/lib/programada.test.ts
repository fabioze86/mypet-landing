import { describe, expect, it } from "vitest";
import { fakeSupabase } from "@mypet/core/test-utils/fake-supabase";
import { ehProgramavel, idsProgramaveis } from "./programada";

describe("ehProgramavel", () => {
  it("areia de gato é programável", () => {
    expect(ehProgramavel({ name: "AREIA SILICA 1,8KG", category: { slug: "gatos-banheiros-e-areias" } })).toBe(true);
  });
  it("tapete higiênico é programável", () => {
    expect(ehProgramavel({ name: "TAPETE HIGIENICO 30 UN", category: { slug: "caes-higiene-tapete-higienico" } })).toBe(true);
  });
  it("brinquedo e cama não são", () => {
    expect(ehProgramavel({ name: "BOLINHA", category: { slug: "gatos-brinquedos" } })).toBe(false);
    expect(ehProgramavel({ name: "CAMA PET", category: null })).toBe(false);
  });
});

describe("idsProgramaveis", () => {
  it("filtra pelos nós elegíveis e herda a categoria do produto-pai", async () => {
    const { client } = fakeSupabase({
      products: [
        {
          data: [
            { id: "a", name: "TAPETE HIGIENICO 30 UN", parent_product_id: null, categories: { slug: "caes-higiene-tapete-higienico" } },
            { id: "b", name: "BOLINHA", parent_product_id: null, categories: { slug: "gatos-brinquedos" } },
            { id: "c", name: "TAPETE HIGIENICO 50 UN", parent_product_id: "p", categories: null },
          ],
        },
        { data: [{ id: "p", name: "TAPETE HIGIENICO", categories: { slug: "caes-higiene-tapete-higienico" } }] },
      ],
    });
    expect(await idsProgramaveis(client, ["a", "b", "c"])).toEqual(new Set(["a", "c"]));
  });

  it("lista vazia não consulta o banco", async () => {
    const { client, calls } = fakeSupabase({});
    expect(await idsProgramaveis(client, [])).toEqual(new Set());
    expect(calls).toHaveLength(0);
  });
});
