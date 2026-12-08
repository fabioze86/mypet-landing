import { describe, expect, it } from "vitest";
import type { NoLoja } from "./categorias";
import type { ItemVitrine } from "./vitrine";
import { entradasSitemap } from "./sitemap-loja";

const no = (slug: string, paiId: string | null, filhos: NoLoja[] = []): NoLoja => ({ id: slug, slug, nome: slug, nivel: 1, paiId, qtd: 1, filhos });
const item = (slug: string): ItemVitrine => ({ id: slug, nome: slug, marca: null, slug, img: "", categoriaId: null, preco: 1, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false });

describe("entradasSitemap", () => {
  it("home, categorias, produtos e políticas com URLs absolutas", () => {
    const r = entradasSitemap({
      dominio: "www.distribuidorapetshop.com.br",
      itens: [item("peitoral-seda")],
      arvore: [no("caes", null, [no("caes-passeio", "caes")])],
      politicas: [{ slug: "entrega" }],
    });
    expect(r.map((e) => [e.url, e.priority])).toEqual([
      ["https://www.distribuidorapetshop.com.br/", 1],
      ["https://www.distribuidorapetshop.com.br/caes", 0.9],
      ["https://www.distribuidorapetshop.com.br/caes-passeio", 0.8],
      ["https://www.distribuidorapetshop.com.br/peitoral-seda/p", 0.6],
      ["https://www.distribuidorapetshop.com.br/politicas/entrega", 0.2],
    ]);
  });
});
