import { hasSellablePrice, installmentPlan, type RetailConfig } from "./retail";

export type PrecosVarejo = {
  cheio: number;
  /** Preço no Pix, já com o desconto. */
  pix: number;
  descontoPix: number;
  /** Parcelas sem juros no preço cheio; null quando não cabem 2 parcelas mínimas. */
  parcelas: { count: number; value: number } | null;
  /** Preço de cada unidade do kit no Pix; null sem kit (unidades ausente ou 1). */
  unidadePix: number | null;
};

const emCentavos = (v: number) => Math.round(v * 100);

/** Regra única de preço de varejo: card, página de produto e (parte 2) checkout. */
export function precosVarejo(
  preco: number | null | undefined,
  cfg: RetailConfig,
  unidades: number | null,
): PrecosVarejo | null {
  if (!hasSellablePrice(preco)) return null;
  const descontoPix = cfg.pixDiscount ?? 0;
  // Conta em centavos inteiros: 24,90 × 0,95 em ponto flutuante dá 23,6549… e arredondaria para baixo.
  const pix = Math.round((emCentavos(preco) * emCentavos(1 - descontoPix)) / 100) / 100;
  const unidadePix = unidades && unidades > 1 ? Math.round((pix / unidades) * 100) / 100 : null;
  return { cheio: preco, pix, descontoPix, parcelas: installmentPlan(preco, cfg.installments), unidadePix };
}
