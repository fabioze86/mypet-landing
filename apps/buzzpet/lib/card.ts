import { formatBRL, type CatalogProduct } from "@mypet/core/catalog-utils";
import { inStockFromQty } from "@mypet/core/retail";
import { precosVarejo } from "@mypet/core/retail-pricing";
import { unidadesDoNome } from "@mypet/core/kit-units";
import { RETAIL } from "./empresa";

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

export function precosDoCard(p: Pick<CatalogProduct, "name" | "salePrice" | "hasVariants">): PrecosCard | null {
  const unidades = p.hasVariants ? null : unidadesDoNome(p.name);
  const v = precosVarejo(p.salePrice, RETAIL, unidades);
  if (!v) return null;
  if (p.hasVariants) {
    return { pix: formatBRL(v.pix), aPartir: true, cartao: `ou a partir de ${formatBRL(v.cheio)} no cartão`, peca: null };
  }
  return {
    pix: formatBRL(v.pix),
    aPartir: false,
    cartao: v.parcelas ? `ou ${v.parcelas.count}x de ${formatBRL(v.parcelas.value)} sem juros` : `ou ${formatBRL(v.cheio)} no cartão`,
    peca: v.unidadePix !== null && unidades ? `${formatBRL(v.unidadePix)} a peça no Pix (pacote de ${unidades})` : null,
  };
}

/** Mesma regra do checkout: estoque nulo ou zero é indisponível; ausente = não sabemos, então vende. */
export function esgotado(p: Pick<CatalogProduct, "stockQty">): boolean {
  return inStockFromQty(p.stockQty) === false;
}
