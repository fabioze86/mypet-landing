import { describe, expect, it } from "vitest";
import { precosVarejo } from "./retail-pricing";
import type { RetailConfig } from "./retail";

const cfg: RetailConfig = { installments: { max: 6, minInstallment: 30 }, consultWhatsApp: "5511999999999", pixDiscount: 0.05 };

describe("precosVarejo", () => {
  it("Pix com desconto em centavos inteiros (24,90 → 23,66)", () => {
    expect(precosVarejo(24.9, cfg, null)).toEqual({ cheio: 24.9, pix: 23.66, descontoPix: 0.05, parcelas: null, unidadePix: null });
  });

  it("parcelas no preço cheio pela regra da loja", () => {
    expect(precosVarejo(180, cfg, null)?.parcelas).toEqual({ count: 6, value: 30 });
  });

  it("preço por unidade sai do Pix", () => {
    expect(precosVarejo(36, cfg, 30)?.unidadePix).toBe(1.14);
  });

  it("1 unidade não gera preço por unidade", () => {
    expect(precosVarejo(36, cfg, 1)?.unidadePix).toBeNull();
  });

  it("sem pixDiscount, Pix = cheio", () => {
    const semPix: RetailConfig = { installments: cfg.installments, consultWhatsApp: cfg.consultWhatsApp };
    expect(precosVarejo(50, semPix, null)).toMatchObject({ cheio: 50, pix: 50, descontoPix: 0 });
  });

  it("sem preço vendável devolve null", () => {
    expect(precosVarejo(null, cfg, null)).toBeNull();
    expect(precosVarejo(0, cfg, null)).toBeNull();
    expect(precosVarejo(undefined, cfg, 10)).toBeNull();
  });
});
