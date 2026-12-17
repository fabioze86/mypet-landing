import { describe, expect, it } from "vitest";
import type { CatalogProduct } from "@mypet/core/catalog-utils";
import { PRATELEIRAS, itensDaPrateleira, itensDoDiaADia, prateleiraDaData } from "./home";

const LACOS = "caes-moda-e-conforto-lacos-e-gravatas";
let n = 0;
const prod = (name: string, cat: string, extra: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: `p${++n}`, name, sku: "", brand: null, img: "/x.webp", badge: null,
  category: { id: cat, name: cat, slug: cat } as CatalogProduct["category"],
  salePrice: 10, priceLabel: null, stockQty: 5, ...extra,
});

describe("itensDaPrateleira", () => {
  it("em estoque primeiro, depois com selo, depois por nome; respeita o limite", () => {
    const itens = [
      prod("LAÇO B - 10 UN", LACOS),
      prod("LAÇO A - 10 UN", LACOS, { stockQty: 0 }),
      prod("LAÇO C - 10 UN", LACOS, { badge: { code: "x", label: "Novo" } }),
      prod("Gravata 28", LACOS),
    ];
    const r = itensDaPrateleira({ ...PRATELEIRAS.lacos, limite: 2 }, itens).map((p) => p.name);
    expect(r).toEqual(["LAÇO C - 10 UN", "LAÇO B - 10 UN"]);
  });

  it("nó sem produto devolve lista vazia", () => {
    expect(itensDaPrateleira(PRATELEIRAS.potes, [prod("LAÇO B - 10 UN", LACOS)])).toEqual([]);
  });
});

describe("prateleiraDaData", () => {
  it("em janeiro é a coleção de Carnaval, ligada à categoria", () => {
    expect(prateleiraDaData(new Date(2027, 0, 5))).toMatchObject({ id: "data", titulo: "Coleção de Carnaval", no: "carnaval" });
  });
  it("em abril não há data na árvore", () => {
    expect(prateleiraDaData(new Date(2027, 3, 5))).toBeNull();
  });
  it("vira o ano: dezembro e fevereiro têm Carnaval, março não", () => {
    expect(prateleiraDaData(new Date(2026, 11, 20))?.no).toBe("carnaval");
    expect(prateleiraDaData(new Date(2027, 1, 28))?.no).toBe("carnaval");
    expect(prateleiraDaData(new Date(2027, 2, 1))).toBeNull();
  });
});

describe("itensDoDiaADia", () => {
  it("pega produtos das categorias de sempre, sem laços", () => {
    const itens = [prod("TAPETE HIGIENICO C/30 80X60", "caes-higiene-tapete-higienico"), prod("LAÇO B - 10 UN", LACOS)];
    expect(itensDoDiaADia(itens).map((p) => p.name)).toEqual(["TAPETE HIGIENICO C/30 80X60"]);
  });
});
