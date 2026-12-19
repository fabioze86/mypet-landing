import { formatBRL, type CatalogProduct } from "@mypet/core/catalog-utils";
import { hasSellablePrice, inStockFromQty, installmentPlan } from "@mypet/core/retail";
import { precoPorUnidade } from "./arvore";
import { RETAIL } from "./empresa";

/** Desconto do Pix mostrado nos cards. O atendimento (e o checkout, quando ligar) precisa honrar o mesmo valor. */
export const DESCONTO_PIX = 0.05;

export type PrecosCard = {
  /** Preço no Pix, já com o desconto. */
  pix: string;
  /** Com variações o preço é o menor: "a partir de". */
  aPartir: boolean;
  /** Linha do cartão no preço cheio: parcelas sem juros ou o valor à vista. */
  cartao: string;
  /** Preço da peça no Pix para o pet shop (só pacotes com tamanho no nome). */
  peca: string | null;
};

const centavos = (v: number) => Math.round(v * 100) / 100;

export function precosDoCard(p: Pick<CatalogProduct, "name" | "salePrice" | "hasVariants">): PrecosCard | null {
  if (!hasSellablePrice(p.salePrice)) return null;
  const cheio = p.salePrice;
  // Conta em centavos inteiros: 24,90 × 0,95 em ponto flutuante dá 23,6549… e arredondaria para baixo.
  const pix = Math.round((Math.round(cheio * 100) * Math.round((1 - DESCONTO_PIX) * 100)) / 100) / 100;
  if (p.hasVariants) {
    return { pix: formatBRL(pix), aPartir: true, cartao: `ou a partir de ${formatBRL(cheio)} no cartão`, peca: null };
  }
  const plano = installmentPlan(cheio, RETAIL.installments);
  const un = precoPorUnidade(p.name, pix, "unidade");
  return {
    pix: formatBRL(pix),
    aPartir: false,
    cartao: plano ? `ou ${plano.count}x de ${formatBRL(plano.value)} sem juros` : `ou ${formatBRL(cheio)} no cartão`,
    peca: un ? `${formatBRL(centavos(un.valor))} a peça no Pix (pacote de ${un.tamanho})` : null,
  };
}

/** Mesma regra do checkout: estoque nulo ou zero é indisponível; ausente = não sabemos, então vende. */
export function esgotado(p: Pick<CatalogProduct, "stockQty">): boolean {
  return inStockFromQty(p.stockQty) === false;
}
