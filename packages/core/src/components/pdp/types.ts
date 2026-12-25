import type { ProductVariant } from "../../catalog-utils";

/** Variação já com fotos e unidades por kit resolvidas (próprias ou herdadas do pai). */
export type PdpVariant = ProductVariant & { images: string[]; unidadesPorKit: number | null };

export type PdpData = {
  id: string;
  name: string;
  sku: string;
  brand: string | null;
  barcode: string | null;
  img: string;
  images: string[];
  salePrice: number | null;
  stockQty?: number | null;
  unidadesPorKit: number | null;
  bullets: string[];
  attributes: { name: string; value: string }[];
  variants: ProductVariant[];
  weight_kg?: number | null;
  width_cm?: number | null;
  height_cm?: number | null;
  length_cm?: number | null;
};
