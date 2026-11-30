import { describe, it, expect } from "vitest";
import { lerGuardado, paraGuardar } from "./ultimo-pedido";

const item = (id: string, qty: number, extra = {}) => ({ id, name: `P ${id}`, sku: id, brand: null, img: "/x.jpg", qty, unitPrice: 10, ...extra });

describe("último pedido", () => {
  it("guarda só o necessário, sem preço e sem item de campanha", () => {
    const g = paraGuardar([item("a", 2), item("b", 1, { campaignId: "c1" })], new Date("2026-11-29T10:00:00Z"));
    expect(g).toEqual({
      em: "2026-11-29T10:00:00.000Z",
      itens: [{ id: "a", name: "P a", sku: "a", brand: null, img: "/x.jpg", qty: 2 }],
    });
  });

  it("lê de volta e ignora lixo", () => {
    const g = paraGuardar([item("a", 2)]);
    expect(lerGuardado(JSON.stringify(g))?.itens).toHaveLength(1);
    expect(lerGuardado(null)).toBeNull();
    expect(lerGuardado("{quebrado")).toBeNull();
    expect(lerGuardado(JSON.stringify({ em: "x", itens: [{ id: 1, qty: 1 }] }))).toBeNull();
  });
});
