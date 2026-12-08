import { describe, expect, it } from "vitest";
import type { ItemVitrine } from "./vitrine";
import { aplicarFiltros, buscar, facetas, hrefListagem, lerFiltros, ordenar, paginar, temFiltro, type Filtros } from "./listagem";

const item = (over: Partial<ItemVitrine>): ItemVitrine => ({
  id: "x", nome: "Item", marca: "Marca A", slug: "item", img: "/i.jpg", categoriaId: "c1",
  preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false, ...over,
});

const ITENS = [
  item({ id: "1", nome: "Peitoral Seda", marca: "Marca A", preco: 29.9 }),
  item({ id: "2", nome: "Coleira Nylon", marca: "Marca B", preco: 5.79, emEstoque: false }),
  item({ id: "3", nome: "Kit Peitoral Premium", marca: "Marca A", preco: 299, precoDe: 349, descontoPct: 14 }),
  item({ id: "4", nome: "Cama Europa", marca: null, preco: 127.42, precoDe: 149.9, descontoPct: 15 }),
];

const PADRAO: Filtros = { marcas: [], faixa: null, oferta: false, estoque: false, ordem: "relevancia", pagina: 1 };

describe("lerFiltros", () => {
  it("valores padrão", () => {
    expect(lerFiltros({})).toEqual(PADRAO);
  });
  it("lê marca repetida, faixa, oferta, estoque, ordem e página; ignora lixo", () => {
    expect(lerFiltros({ marca: ["Marca A", "Marca B"], faixa: "50-100", oferta: "1", estoque: "1", ordem: "menor-preco", page: "3" }))
      .toEqual({ marcas: ["Marca A", "Marca B"], faixa: "50-100", oferta: true, estoque: true, ordem: "menor-preco", pagina: 3 });
    expect(lerFiltros({ faixa: "xyz", ordem: "aleatoria", page: "-2" })).toEqual(PADRAO);
  });
  it("temFiltro ignora ordem e página", () => {
    expect(temFiltro({ ...PADRAO, ordem: "a-z", pagina: 2 })).toBe(false);
    expect(temFiltro({ ...PADRAO, oferta: true })).toBe(true);
  });
});

describe("buscar", () => {
  it("sem acento, sem caixa, todos os termos, em nome e marca", () => {
    expect(buscar(ITENS, "peitoral").map((i) => i.id)).toEqual(["1", "3"]);
    expect(buscar(ITENS, "PEITORAL marca a").map((i) => i.id)).toEqual(["1", "3"]);
    expect(buscar(ITENS, "cama européia")).toEqual([]);
    expect(buscar(ITENS, "  ")).toEqual(ITENS);
  });
});

describe("aplicarFiltros", () => {
  it("marca, faixa, oferta e estoque se somam", () => {
    expect(aplicarFiltros(ITENS, { ...PADRAO, marcas: ["Marca A"] }).map((i) => i.id)).toEqual(["1", "3"]);
    expect(aplicarFiltros(ITENS, { ...PADRAO, faixa: "100-300" }).map((i) => i.id)).toEqual(["3", "4"]);
    expect(aplicarFiltros(ITENS, { ...PADRAO, oferta: true }).map((i) => i.id)).toEqual(["3", "4"]);
    expect(aplicarFiltros(ITENS, { ...PADRAO, estoque: true }).map((i) => i.id)).toEqual(["1", "3", "4"]);
    expect(aplicarFiltros(ITENS, { ...PADRAO, marcas: ["Marca A"], oferta: true }).map((i) => i.id)).toEqual(["3"]);
  });
});

describe("ordenar", () => {
  it("relevância: disponíveis primeiro, depois ofertas, mantendo a ordem", () => {
    expect(ordenar(ITENS, "relevancia").map((i) => i.id)).toEqual(["3", "4", "1", "2"]);
  });
  it("preço, desconto e A-Z", () => {
    expect(ordenar(ITENS, "menor-preco").map((i) => i.id)).toEqual(["2", "1", "4", "3"]);
    expect(ordenar(ITENS, "maior-preco").map((i) => i.id)).toEqual(["3", "4", "1", "2"]);
    expect(ordenar(ITENS, "maior-desconto").map((i) => i.id)).toEqual(["4", "3", "1", "2"]);
    expect(ordenar(ITENS, "a-z").map((i) => i.id)).toEqual(["4", "2", "3", "1"]);
  });
  it("não altera a lista original", () => {
    const copia = [...ITENS];
    ordenar(ITENS, "menor-preco");
    expect(ITENS).toEqual(copia);
  });
});

describe("facetas", () => {
  it("conta marcas (sem nulas), faixas com produto, ofertas e estoque", () => {
    expect(facetas(ITENS)).toEqual({
      marcas: [{ nome: "Marca A", qtd: 2 }, { nome: "Marca B", qtd: 1 }],
      faixas: [
        { id: "ate-50", rotulo: "Até R$ 50", qtd: 2 },
        { id: "100-300", rotulo: "R$ 100 a R$ 300", qtd: 2 },
      ],
      oferta: 2,
      estoque: 3,
    });
  });
});

describe("paginar", () => {
  it("fatia e limita a página", () => {
    const lista = Array.from({ length: 30 }, (_, i) => i);
    expect(paginar(lista, 2, 24)).toEqual({ itens: [24, 25, 26, 27, 28, 29], pagina: 2, totalPaginas: 2, total: 30 });
    expect(paginar(lista, 9, 24).pagina).toBe(2);
    expect(paginar([], 1, 24)).toEqual({ itens: [], pagina: 1, totalPaginas: 1, total: 0 });
  });
});

describe("hrefListagem", () => {
  it("monta a URL só com o que difere do padrão", () => {
    expect(hrefListagem("/coleiras", PADRAO, {})).toBe("/coleiras");
    expect(hrefListagem("/coleiras", PADRAO, { marcas: ["Marca A"], ordem: "menor-preco" })).toBe("/coleiras?marca=Marca+A&ordem=menor-preco");
  });
  it("mudar filtro volta para a página 1; mudar página mantém filtros", () => {
    const f = { ...PADRAO, oferta: true, pagina: 3 };
    expect(hrefListagem("/coleiras", f, { estoque: true })).toBe("/coleiras?oferta=1&estoque=1");
    expect(hrefListagem("/coleiras", f, { pagina: 4 })).toBe("/coleiras?oferta=1&page=4");
  });
  it("preserva parâmetros extras (busca)", () => {
    expect(hrefListagem("/busca", PADRAO, { pagina: 2 }, { q: "peitoral" })).toBe("/busca?q=peitoral&page=2");
  });
});
