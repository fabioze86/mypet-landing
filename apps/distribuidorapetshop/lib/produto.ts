import { discountPercent, effectivePrice } from "@mypet/core/channel-price";
import { PLACEHOLDER_IMAGE, formatPrice, type ProductVariant } from "@mypet/core/catalog-utils";
import { hasSellablePrice } from "@mypet/core/retail";
import { nomeLegivel } from "@mypet/core/seo";

/** Prazo de troca e devolução: usado na BuyBox e no JSON-LD. */
export const DIAS_PARA_DEVOLUCAO = 7;

export type LinhaPrecoProduto = { product_id: string; sale_price: number | string | null; promo_price: number | string | null };
export type VarianteLoja = ProductVariant & { precoDe: number | null; descontoPct: number | null };

export type ProdutoCompra = {
  id: string;
  nome: string;
  marca: string | null;
  sku: string;
  barcode: string | null;
  img: string;
  salePrice: number | null;
  priceLabel: string | null;
  precoDe: number | null;
  descontoPct: number | null;
  stockQty: number | null;
  variants: VarianteLoja[];
};

type ComPreco = { id: string; salePrice: number | null; priceLabel: string | null };

function aplicar<T extends ComPreco>(alvo: T, porId: Map<string, LinhaPrecoProduto>) {
  const ef = effectivePrice(porId.get(alvo.id) ?? null);
  const preco = ef?.price ?? null;
  return {
    ...alvo,
    salePrice: preco,
    priceLabel: formatPrice(preco),
    precoDe: ef?.listPrice ?? null,
    descontoPct: ef ? discountPercent(ef.price, ef.listPrice) : null,
  };
}

/** Troca o preço do cadastro pelo preço efetivo do canal (promoção válida) no produto e nas variações. */
export function montarProdutoLoja<T extends ComPreco & { variants: ProductVariant[] }>(produto: T, linhas: LinhaPrecoProduto[]) {
  const porId = new Map(linhas.map((l) => [l.product_id, l]));
  const variants: VarianteLoja[] = produto.variants.map((v) => aplicar(v, porId));
  return { ...aplicar(produto, porId), variants };
}

export function variantesDaCompra(p: ProdutoCompra): VarianteLoja[] {
  if (p.variants.length > 0) return p.variants;
  return [
    { id: p.id, name: p.nome, sku: p.sku, barcode: p.barcode, img: p.img, axis: [], salePrice: p.salePrice, priceLabel: p.priceLabel, stockQty: p.stockQty, precoDe: p.precoDe, descontoPct: p.descontoPct },
  ];
}

export function galeria(p: { img: string; variants: { img: string }[] }): string[] {
  const unicas = [...new Set([p.img, ...p.variants.map((v) => v.img)].filter((u) => u && u !== PLACEHOLDER_IMAGE))];
  return unicas.length > 0 ? unicas : [PLACEHOLDER_IMAGE];
}

export function nomeDoProduto(p: { name: string; channelTitle: string | null }): string {
  return p.channelTitle?.trim() || nomeLegivel(p.name);
}

export function precoAPartirDe(p: { salePrice: number | null; variants: { salePrice: number | null }[] }): number | null {
  const precos = [p.salePrice, ...p.variants.map((v) => v.salePrice)].filter(hasSellablePrice);
  return precos.length > 0 ? Math.min(...precos) : null;
}
