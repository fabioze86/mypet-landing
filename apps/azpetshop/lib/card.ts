import { formatBRL, type CatalogProduct } from "@mypet/core/catalog-utils";
import { inStockFromQty } from "@mypet/core/retail";
import { precoPorUnidade } from "./arvore";

/** Linha de preço para cada público (a chave de público esconde uma pelo CSS). */
export function linhasDePreco(p: Pick<CatalogProduct, "name" | "salePrice" | "hasVariants">): { pet: string; tutor: string } | null {
  if (p.salePrice == null || !(p.salePrice > 0)) return null;
  const preco = formatBRL(p.salePrice);
  if (p.hasVariants) return { pet: `a partir de ${preco}`, tutor: `a partir de ${preco}` };
  const un = precoPorUnidade(p.name, p.salePrice, "unidade");
  return { pet: un ? `${formatBRL(un.valor)} a peça no pacote de ${un.tamanho}` : preco, tutor: preco };
}

/** Mesma regra do checkout: estoque nulo ou zero é indisponível; ausente = não sabemos, então vende. */
export function esgotado(p: Pick<CatalogProduct, "stockQty">): boolean {
  return inStockFromQty(p.stockQty) === false;
}
