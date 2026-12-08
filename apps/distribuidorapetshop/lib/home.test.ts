import { describe, expect, it } from "vitest";
import type { NoLoja } from "./categorias";
import type { ItemVitrine } from "./vitrine";
import { cardsDeDepartamento, hrefDaPrateleira, itensDaPrateleira, marcasEmDestaque } from "./home";

const item = (id: string, over: Partial<ItemVitrine> = {}): ItemVitrine => ({
  id, nome: id, marca: "M", slug: id, img: `/${id}.jpg`, categoriaId: "peitorais", preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false, ...over,
});
const no = (id: string, slug: string, nome: string, filhos: NoLoja[] = []): NoLoja => ({ id, slug, nome, nivel: 1, paiId: null, qtd: 1, filhos });
const ARVORE = [no("passeio", "passeio", "Passeio", [no("peitorais", "peitorais", "Peitorais"), no("coleiras", "coleiras", "Coleiras")])];

describe("itensDaPrateleira", () => {
  it("ofertas: só com preço de, maior desconto primeiro, até o limite", () => {
    const itens = [item("a", { precoDe: 20, descontoPct: 50 }), item("b"), item("c", { precoDe: 12, descontoPct: 17 }), item("d", { precoDe: 15, descontoPct: 33 })];
    const r = itensDaPrateleira({ sobretitulo: "", titulo: "", filtro: { emOferta: true }, limite: 2 }, itens, ARVORE);
    expect(r.map((i) => i.id)).toEqual(["a", "d"]);
  });

  it("categoria: inclui a subárvore, disponíveis primeiro; categoria inexistente fica vazia", () => {
    const itens = [item("a", { emEstoque: false }), item("b", { categoriaId: "coleiras" }), item("c", { categoriaId: "outra" })];
    const p = { sobretitulo: "", titulo: "", filtro: { categoria: "passeio" }, limite: 10 };
    expect(itensDaPrateleira(p, itens, ARVORE).map((i) => i.id)).toEqual(["b", "a"]);
    expect(itensDaPrateleira({ ...p, filtro: { categoria: "nao-existe" } }, itens, ARVORE)).toEqual([]);
  });

  it("href da prateleira", () => {
    expect(hrefDaPrateleira({ sobretitulo: "", titulo: "", filtro: { emOferta: true }, limite: 1 })).toBe("/busca?oferta=1");
    expect(hrefDaPrateleira({ sobretitulo: "", titulo: "", filtro: { categoria: "peitorais" }, limite: 1 })).toBe("/peitorais");
  });
});

describe("cardsDeDepartamento", () => {
  it("usa as folhas da árvore, com a foto do primeiro produto disponível", () => {
    const itens = [item("x", { categoriaId: "coleiras", emEstoque: false }), item("y", { categoriaId: "coleiras" }), item("z")];
    expect(cardsDeDepartamento(ARVORE, itens)).toEqual([
      { nome: "Peitorais", href: "/peitorais", img: "/z.jpg" },
      { nome: "Coleiras", href: "/coleiras", img: "/y.jpg" },
    ]);
  });
});

describe("marcasEmDestaque", () => {
  it("marcas com mais produtos primeiro, ignorando nomes genéricos", () => {
    const itens = [item("a", { marca: "Chalesco" }), item("b", { marca: "DG" }), item("c", { marca: "DG" }), item("d", { marca: "Marca Própria" }), item("e", { marca: null })];
    expect(marcasEmDestaque(itens)).toEqual([{ nome: "DG", qtd: 2 }, { nome: "Chalesco", qtd: 1 }]);
  });
});
