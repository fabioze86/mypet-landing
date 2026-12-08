import { describe, expect, it } from "vitest";
import { montarItens, type LinhaProduto, type LinhaVariante } from "./vitrine";

const linha = (over: Partial<LinhaProduto>): LinhaProduto => ({
  id: "p1",
  name: "PEITORAL SEDA P",
  brand: "Distribuidora",
  category_id: "c1",
  stock_qty: 5,
  product_role: "simple",
  product_assets: [{ url: "https://imagedelivery.net/x/p1/public", type: "main_image" }],
  product_channel_prices: [{ channel: "distribuidora", sale_price: 50, promo_price: null }],
  product_channel_links: [{ slug: "peitoral-seda-p", title: null }],
  ...over,
});

const variante = (pai: string, preco: number | null, estoque: number | null, promo: number | null = null): LinhaVariante => ({
  parent_product_id: pai,
  stock_qty: estoque,
  product_channel_prices: preco === null ? [] : [{ channel: "distribuidora", sale_price: preco, promo_price: promo }],
});

describe("montarItens", () => {
  it("produto simples com preço vira item", () => {
    const [item] = montarItens([linha({})], []);
    expect(item).toEqual({
      id: "p1",
      nome: "Peitoral Seda P",
      marca: "Distribuidora",
      slug: "peitoral-seda-p",
      img: "https://imagedelivery.net/x/p1/public",
      categoriaId: "c1",
      preco: 50,
      precoDe: null,
      descontoPct: null,
      emEstoque: true,
      temVariacoes: false,
    });
  });

  it("usa o título do canal quando existe e a promoção válida", () => {
    const [item] = montarItens(
      [linha({ product_channel_links: { slug: "peitoral", title: "Peitoral Seda para Revenda" }, product_channel_prices: [{ channel: "distribuidora", sale_price: 50, promo_price: 40 }] })],
      [],
    );
    expect(item.nome).toBe("Peitoral Seda para Revenda");
    expect(item).toMatchObject({ preco: 40, precoDe: 50, descontoPct: 20 });
  });

  it("descarta sem preço vendável ou sem slug", () => {
    const itens = montarItens(
      [
        linha({ id: "a", product_channel_prices: [] }),
        linha({ id: "b", product_channel_links: [{ slug: null, title: null }] }),
      ],
      [],
    );
    expect(itens).toEqual([]);
  });

  it("estoque zero ou nulo marca indisponível", () => {
    const itens = montarItens([linha({ id: "a", name: "A", stock_qty: 0 }), linha({ id: "b", name: "B", stock_qty: null })], []);
    expect(itens.map((i) => [i.id, i.emEstoque])).toEqual([["a", false], ["b", false]]);
  });

  it("variação com estoque nulo não deixa o produto-pai em estoque", () => {
    const [item] = montarItens(
      [linha({ id: "pai", product_role: "parent", product_channel_prices: [] })],
      [variante("pai", 30, null), variante("pai", 40, 0)],
    );
    expect(item.emEstoque).toBe(false);
  });

  it("produto-pai usa a variação mais barata e fica disponível se alguma tiver estoque", () => {
    const [item] = montarItens(
      [linha({ id: "pai", product_role: "parent", product_channel_prices: [] })],
      [variante("pai", 30, 0), variante("pai", 25, 0, 20), variante("pai", 40, 3), variante("pai", null, 9)],
    );
    expect(item).toMatchObject({ id: "pai", preco: 20, precoDe: 25, descontoPct: 20, emEstoque: true, temVariacoes: true });
  });

  it("produto-pai sem variação com preço fica de fora", () => {
    expect(montarItens([linha({ id: "pai", product_role: "parent" })], [variante("pai", null, 3)])).toEqual([]);
  });

  it("sem foto usa o placeholder e ordena por nome", () => {
    const itens = montarItens([linha({ id: "z", name: "ZEBRA", product_assets: [] }), linha({ id: "a", name: "ABELHA" })], []);
    expect(itens.map((i) => i.id)).toEqual(["a", "z"]);
    expect(itens[1].img).toBe("/placeholder-produto.svg");
  });
});
