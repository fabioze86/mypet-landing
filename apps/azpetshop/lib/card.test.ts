import { describe, expect, it } from "vitest";
import { formatBRL } from "@mypet/core/catalog-utils";
import { DESCONTO_PIX, esgotado, precosDoCard } from "./card";
import { RETAIL } from "./empresa";

describe("precosDoCard", () => {
  it("Pix com 5% de desconto; parcelado no preço cheio", () => {
    // 6x de R$ 30 cabe em R$ 180: parcelas pela regra da loja (até 6x, mínimo R$ 30).
    expect(DESCONTO_PIX).toBe(0.05);
    expect(RETAIL.installments).toEqual({ max: 6, minInstallment: 30 });
    expect(precosDoCard({ name: "Kit Gravatas", salePrice: 180, hasVariants: undefined })).toEqual({
      pix: formatBRL(171),
      aPartir: false,
      cartao: `ou 6x de ${formatBRL(30)} sem juros`,
      peca: null,
    });
  });

  it("abaixo de 2 parcelas mínimas, mostra o preço cheio no cartão", () => {
    expect(precosDoCard({ name: "Gravata 28", salePrice: 24.9, hasVariants: undefined })?.cartao).toBe(`ou ${formatBRL(24.9)} no cartão`);
  });

  it("arredonda o Pix em centavos", () => {
    expect(precosDoCard({ name: "Gravata 28", salePrice: 24.9, hasVariants: undefined })?.pix).toBe(formatBRL(23.66));
  });

  it("pacote com tamanho no nome: preço da peça sai do preço no Pix (linha do pet shop)", () => {
    expect(precosDoCard({ name: "Laço (20) Fuxico - 30 UN", salePrice: 36, hasVariants: undefined })?.peca).toBe(
      `${formatBRL(1.14)} a peça no Pix (pacote de 30)`,
    );
  });

  it("com variações: 'a partir de', sem parcelas e sem preço por peça", () => {
    expect(precosDoCard({ name: "Bandana - Pcte 20 UN Sortida", salePrice: 50, hasVariants: true })).toEqual({
      pix: formatBRL(47.5),
      aPartir: true,
      cartao: `ou a partir de ${formatBRL(50)} no cartão`,
      peca: null,
    });
  });

  it("sem preço não há preços", () => {
    expect(precosDoCard({ name: "X", salePrice: null, hasVariants: undefined })).toBeNull();
    expect(precosDoCard({ name: "X", salePrice: 0, hasVariants: undefined })).toBeNull();
  });
});

describe("esgotado", () => {
  it("zero e nulo são esgotado; sem informação de estoque não é", () => {
    expect(esgotado({ stockQty: 0 })).toBe(true);
    expect(esgotado({ stockQty: null })).toBe(true);
    expect(esgotado({ stockQty: 5 })).toBe(false);
    expect(esgotado({ stockQty: undefined })).toBe(false);
  });
});
