import { describe, expect, it } from "vitest";
import { montarMenu } from "./menu";

const no = (slug: string, nome: string, pai?: string) => ({ slug, nome, pai });

describe("montarMenu", () => {
  it("põe os nós novos na ordem fixa, Ofertas, e agrupa o resto em Dia a dia", () => {
    const menu = montarMenu([
      no("higiene", "Higiene"),
      no("tapete-higienico", "Tapete higiênico", "higiene"),
      no("lacos", "Laços"),
      no("bandanas", "Bandanas"),
      no("datas", "Datas"),
      no("carnaval", "Coleção de Carnaval", "datas"),
      no("camas", "Camas"),
      no("ofertas", "Ofertas"),
    ]);
    expect(menu.map((i) => i.nome)).toEqual(["Bandanas", "Laços", "Datas", "Ofertas", "Dia a dia"]);
    expect(menu.find((i) => i.slug === "datas")?.filhos?.map((f) => f.href)).toEqual(["/categoria/carnaval"]);
    expect(menu.at(-1)?.filhos?.map((f) => f.nome)).toEqual(["Higiene", "Camas"]);
    expect(menu[0].href).toBe("/categoria/bandanas");
  });

  it("fora de temporada, Datas some do menu quando o único filho (carnaval) está oculto", () => {
    const menu = montarMenu([no("lacos", "Laços"), no("datas", "Datas"), no("camas", "Camas")]);
    expect(menu.find((i) => i.slug === "datas")).toBeUndefined();
    expect(menu.map((i) => i.nome)).toEqual(["Laços", "Dia a dia"]);
  });

  it("sem nó do dia a dia visível, o item Dia a dia some", () => {
    expect(montarMenu([no("lacos", "Laços")]).map((i) => i.nome)).toEqual(["Laços"]);
  });
});
