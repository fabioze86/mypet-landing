import { describe, expect, it } from "vitest";
import type { ProductVariant } from "@mypet/core/catalog-utils";
import { galeria, montarProdutoLoja, nomeDoProduto, precoAPartirDe, variantesDaCompra, type ProdutoCompra } from "./produto";

const variante = (id: string, img: string): ProductVariant => ({ id, name: `Var ${id}`, sku: id, barcode: null, img, axis: [{ eixo: "Tamanho", valor: id }], salePrice: 1, priceLabel: "R$ 1,00", stockQty: 1 });

describe("montarProdutoLoja", () => {
  it("aplica a promoção no produto e em cada variação; sem linha fica sem preço", () => {
    const p = montarProdutoLoja(
      { id: "p", salePrice: 50, priceLabel: "R$ 50,00", variants: [variante("v1", "/1.jpg"), variante("v2", "/2.jpg")] },
      [
        { product_id: "p", sale_price: 50, promo_price: 40 },
        { product_id: "v1", sale_price: "30", promo_price: null },
      ],
    );
    expect(p).toMatchObject({ salePrice: 40, precoDe: 50, descontoPct: 20 });
    expect(p.priceLabel).toMatch(/R\$\s40,00/);
    expect(p.variants[0]).toMatchObject({ id: "v1", salePrice: 30, precoDe: null, descontoPct: null });
    expect(p.variants[1]).toMatchObject({ id: "v2", salePrice: null, priceLabel: null });
  });
});

describe("variantesDaCompra", () => {
  it("produto simples vira uma variação dele mesmo", () => {
    const compra: ProdutoCompra = { id: "p", nome: "Cama", marca: null, sku: "C1", barcode: "789", img: "/c.jpg", salePrice: 99, priceLabel: "R$ 99,00", precoDe: null, descontoPct: null, stockQty: 3, variants: [] };
    expect(variantesDaCompra(compra)).toEqual([
      { id: "p", name: "Cama", sku: "C1", barcode: "789", img: "/c.jpg", axis: [], salePrice: 99, priceLabel: "R$ 99,00", stockQty: 3, precoDe: null, descontoPct: null },
    ]);
  });
});

describe("galeria", () => {
  it("foto principal e das variações, sem repetir nem placeholder", () => {
    expect(galeria({ img: "/a.jpg", variants: [{ img: "/b.jpg" }, { img: "/a.jpg" }, { img: "/placeholder-produto.svg" }] })).toEqual(["/a.jpg", "/b.jpg"]);
    expect(galeria({ img: "/placeholder-produto.svg", variants: [] })).toEqual(["/placeholder-produto.svg"]);
  });
});

describe("nomeDoProduto e precoAPartirDe", () => {
  it("título do canal tem prioridade", () => {
    expect(nomeDoProduto({ name: "CAMA EUROPA", channelTitle: " Cama Europa Gorgurinho " })).toBe("Cama Europa Gorgurinho");
    expect(nomeDoProduto({ name: "Cama Europa", channelTitle: null })).toBe("Cama Europa");
  });
  it("menor preço entre o produto e as variações", () => {
    expect(precoAPartirDe({ salePrice: null, variants: [{ salePrice: 30 }, { salePrice: null }, { salePrice: 25 }] })).toBe(25);
    expect(precoAPartirDe({ salePrice: null, variants: [] })).toBeNull();
  });
});
