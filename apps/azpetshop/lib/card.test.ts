import { describe, expect, it } from "vitest";
import { formatBRL } from "@mypet/core/catalog-utils";
import { esgotado, linhasDePreco } from "./card";

describe("linhasDePreco", () => {
  it("pacote com tamanho no nome: pet shop vê a peça, tutor vê o pacote", () => {
    expect(linhasDePreco({ name: "Laço (20) Fuxico - 30 UN", salePrice: 36, hasVariants: undefined })).toEqual({
      pet: `${formatBRL(1.2)} a peça no pacote de 30`,
      tutor: formatBRL(36),
    });
  });

  it("sem tamanho no nome, as duas linhas mostram o preço", () => {
    expect(linhasDePreco({ name: "Gravata 28", salePrice: 9.9, hasVariants: undefined })).toEqual({
      pet: formatBRL(9.9),
      tutor: formatBRL(9.9),
    });
  });

  it("com variações: 'a partir de' e sem preço por peça", () => {
    expect(linhasDePreco({ name: "Bandana - Pcte 20 UN Sortida", salePrice: 49.9, hasVariants: true })).toEqual({
      pet: `a partir de ${formatBRL(49.9)}`,
      tutor: `a partir de ${formatBRL(49.9)}`,
    });
  });

  it("sem preço não há linha", () => {
    expect(linhasDePreco({ name: "X", salePrice: null, hasVariants: undefined })).toBeNull();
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
