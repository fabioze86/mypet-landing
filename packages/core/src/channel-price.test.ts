import { describe, expect, it } from "vitest";
import { discountPercent, effectivePrice, toPrice } from "./channel-price";

describe("toPrice", () => {
  it("aceita número e texto numérico; recusa vazio e lixo", () => {
    expect(toPrice(10)).toBe(10);
    expect(toPrice("39.90")).toBe(39.9);
    expect(toPrice(null)).toBeNull();
    expect(toPrice("")).toBeNull();
    expect(toPrice("abc")).toBeNull();
  });
});

describe("effectivePrice", () => {
  it("sem promoção: preço de venda, sem preço de", () => {
    expect(effectivePrice({ sale_price: 50, promo_price: null })).toEqual({ price: 50, listPrice: null });
  });
  it("promoção menor que o preço de venda vale", () => {
    expect(effectivePrice({ sale_price: "50.00", promo_price: "39.90" })).toEqual({ price: 39.9, listPrice: 50 });
  });
  it("promoção igual ou maior é ignorada", () => {
    expect(effectivePrice({ sale_price: 50, promo_price: 50 })).toEqual({ price: 50, listPrice: null });
    expect(effectivePrice({ sale_price: 50, promo_price: 60 })).toEqual({ price: 50, listPrice: null });
  });
  it("promoção zero ou inválida é ignorada", () => {
    expect(effectivePrice({ sale_price: 50, promo_price: 0 })).toEqual({ price: 50, listPrice: null });
    expect(effectivePrice({ sale_price: 50, promo_price: "abc" })).toEqual({ price: 50, listPrice: null });
  });
  it("sem preço de venda vendável: null", () => {
    expect(effectivePrice({ sale_price: null, promo_price: 10 })).toBeNull();
    expect(effectivePrice({ sale_price: 0 })).toBeNull();
    expect(effectivePrice(null)).toBeNull();
  });
});

describe("discountPercent", () => {
  it("arredonda o desconto", () => {
    expect(discountPercent(39.9, 50)).toBe(20);
  });
  it("sem preço de, ou desconto menor que 1%: null", () => {
    expect(discountPercent(50, null)).toBeNull();
    expect(discountPercent(49.9, 50)).toBeNull();
  });
});
