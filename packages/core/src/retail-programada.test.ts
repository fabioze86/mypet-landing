// packages/core/src/retail-programada.test.ts
import { describe, expect, it } from "vitest";
import {
  addDays,
  addWeeks,
  buildDelivery,
  cycleFor,
  intervalLabel,
  isValidInterval,
  previewPrices,
  programadaDiscount,
  todayInSaoPaulo,
  type ProgramadaConfig,
} from "./retail-programada";

const cfg: ProgramadaConfig = { firstOrderPct: 0.35, firstOrderCap: 50, recurringPct: 0.05, intervalsWeeks: [2, 4, 6, 8], defaultWeeks: 4 };

describe("programadaDiscount", () => {
  it("1º pedido: 35% abaixo do teto", () => {
    expect(programadaDiscount(cfg, 100, true)).toBe(35);
  });
  it("1º pedido: limita ao teto de R$ 50", () => {
    expect(programadaDiscount(cfg, 160, true)).toBe(50);
  });
  it("entregas seguintes: 5% sem teto", () => {
    expect(programadaDiscount(cfg, 1000, false)).toBe(50);
    expect(programadaDiscount(cfg, 160, false)).toBe(8);
  });
  it("arredonda em centavos", () => {
    expect(programadaDiscount(cfg, 33.33, true)).toBe(11.67);
  });
  it("subtotal zero ou negativo não gera desconto", () => {
    expect(programadaDiscount(cfg, 0, true)).toBe(0);
    expect(programadaDiscount(cfg, -5, false)).toBe(0);
  });
});

describe("buildDelivery", () => {
  const lines = [
    { id: "a", name: "Areia", qty: 2, unitPrice: 50, programada: true },
    { id: "b", name: "Brinquedo", qty: 1, unitPrice: 40, programada: false },
  ];
  it("desconto só sobre os programados; avulso a preço cheio; soma o frete", () => {
    expect(buildDelivery(lines, cfg, true, 20)).toEqual({ lines, subtotal: 140, discount: 35, shipping: 20, total: 125 });
  });
  it("recorrente usa 5%", () => {
    expect(buildDelivery([lines[0]], cfg, false, 15.5)).toEqual({ lines: [lines[0]], subtotal: 100, discount: 5, shipping: 15.5, total: 110.5 });
  });
});

describe("intervalos", () => {
  it("aceita só os intervalos configurados", () => {
    expect(isValidInterval(cfg, 4)).toBe(true);
    expect(isValidInterval(cfg, 3)).toBe(false);
    expect(isValidInterval(cfg, "4")).toBe(false);
  });
  it("rótulo em semanas", () => {
    expect(intervalLabel(2)).toBe("a cada 2 semanas");
    expect(intervalLabel(4)).toBe("a cada 4 semanas");
  });
  it("ciclo do Asaas (plano A cria MONTHLY e a loja move as datas)", () => {
    expect(cycleFor(2)).toBe("MONTHLY");
    expect(cycleFor(8)).toBe("MONTHLY");
  });
});

describe("datas", () => {
  it("hoje no fuso de São Paulo", () => {
    // 02:00 UTC de 13/12 ainda é 12/12 em São Paulo (UTC-3)
    expect(todayInSaoPaulo(new Date("2026-12-13T02:00:00Z"))).toBe("2026-12-12");
  });
  it("soma dias e semanas atravessando mês e ano", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addWeeks("2026-12-12", 4)).toBe("2027-01-09");
    expect(addWeeks("2026-02-01", 6)).toBe("2026-03-15");
  });
});

describe("previewPrices", () => {
  it("preço unitário no 1º pedido (com teto) e nas seguintes", () => {
    expect(previewPrices(cfg, 100)).toEqual({ first: 65, recurring: 95 });
    expect(previewPrices(cfg, 200)).toEqual({ first: 150, recurring: 190 });
  });
});
