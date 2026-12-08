import { describe, expect, it } from "vitest";
import type { ItemVitrine } from "./vitrine";
import { itemListJsonLd, robotsDaListagem, urlCategoria, urlProduto } from "./seo-loja";

const item = (slug: string): ItemVitrine => ({
  id: slug, nome: `Produto ${slug}`, marca: null, slug, img: "", categoriaId: null, preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false,
});

describe("seo-loja", () => {
  it("URLs da loja", () => {
    expect(urlProduto("peitoral-seda")).toBe("/peitoral-seda/p");
    expect(urlCategoria("caes-passeio")).toBe("/caes-passeio");
  });

  it("ItemList com posição e URL absoluta", () => {
    expect(itemListJsonLd([item("a"), item("b")], "www.distribuidorapetshop.com.br")).toEqual({
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: [
        { "@type": "ListItem", position: 1, url: "https://www.distribuidorapetshop.com.br/a/p", name: "Produto a" },
        { "@type": "ListItem", position: 2, url: "https://www.distribuidorapetshop.com.br/b/p", name: "Produto b" },
      ],
    });
  });

  it("listagem filtrada não é indexada; ordem e página são", () => {
    const base = { marcas: [], faixa: null, oferta: false, estoque: false, ordem: "relevancia" as const, pagina: 1 };
    expect(robotsDaListagem(base)).toEqual({ index: true, follow: true });
    expect(robotsDaListagem({ ...base, pagina: 2, ordem: "a-z" })).toEqual({ index: true, follow: true });
    expect(robotsDaListagem({ ...base, oferta: true })).toEqual({ index: false, follow: true });
  });
});

import { canonicalDaListagem } from "./seo-loja";

describe("canonicalDaListagem", () => {
  const base = { marcas: [], faixa: null, oferta: false, estoque: false, ordem: "relevancia" as const, pagina: 1 };
  it("página 1 e ordem não entram; página > 1 entra; filtro aponta para a base", () => {
    expect(canonicalDaListagem("/peitorais", base)).toBe("/peitorais");
    expect(canonicalDaListagem("/peitorais", { ...base, ordem: "a-z" })).toBe("/peitorais");
    expect(canonicalDaListagem("/peitorais", { ...base, pagina: 3 })).toBe("/peitorais?page=3");
    expect(canonicalDaListagem("/peitorais", { ...base, pagina: 3, oferta: true })).toBe("/peitorais");
  });
});
