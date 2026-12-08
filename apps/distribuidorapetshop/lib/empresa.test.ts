import { describe, expect, it } from "vitest";
import { isValidCnpj } from "@mypet/core/br-validation";
import { installmentLabel } from "@mypet/core/retail";
import { EMPRESA, RETAIL, enderecoEmLinha } from "./empresa";

describe("empresa", () => {
  it("CNPJ da DPZ Commerce é válido", () => {
    expect(isValidCnpj(EMPRESA.cnpj)).toBe(true);
  });

  it("parcela em até 3x sem juros, mínimo R$ 40 por parcela", () => {
    expect(RETAIL.installments).toEqual({ max: 3, minInstallment: 40 });
    expect(installmentLabel(120, RETAIL.installments)).toMatch(/até 3x de R\$\s40,00 sem juros/);
    expect(installmentLabel(100, RETAIL.installments)).toMatch(/até 2x de R\$\s50,00 sem juros/);
    expect(installmentLabel(79.9, RETAIL.installments)).toBeNull();
  });

  it("endereço em uma linha", () => {
    expect(enderecoEmLinha(EMPRESA.endereco)).toBe("Rua Alencar Araripe, 212, Andar 3 — Sacomã, São Paulo/SP — CEP 04253-000");
  });
});
