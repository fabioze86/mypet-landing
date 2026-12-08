import { hasSellablePrice } from "./retail";

/** Uma linha de product_channel_prices: só os campos de preço. */
export type ChannelPriceRow = { sale_price: number | string | null; promo_price?: number | string | null };

export function toPrice(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Preço cobrado e preço "de". A promoção só vale quando é um preço vendável
 * menor que o preço de venda; senão é ignorada (nunca cobra mais caro).
 */
export function effectivePrice(row: ChannelPriceRow | null | undefined): { price: number; listPrice: number | null } | null {
  const sale = toPrice(row?.sale_price);
  if (!hasSellablePrice(sale)) return null;
  const promo = toPrice(row?.promo_price);
  if (hasSellablePrice(promo) && promo < sale) return { price: promo, listPrice: sale };
  return { price: sale, listPrice: null };
}

/** % de desconto inteiro para o selo; null quando não há desconto de pelo menos 1%. */
export function discountPercent(price: number, listPrice: number | null): number | null {
  if (listPrice === null || !(listPrice > price)) return null;
  const pct = Math.round((1 - price / listPrice) * 100);
  return pct >= 1 ? pct : null;
}
