import { cacheLife, cacheTag } from "next/cache";
import { getCatalogClient } from "./supabase";
import {
  mapProduct,
  mapVariant,
  formatPrice,
  pageRange,
  salePriceFromChannelPrices,
  totalPages,
  mainImage,
  pickActiveBadge,
  filterCategoriesWithProducts,
  buildSearchOrFilter,
  channelLinkEmbeds,
  productImages,
  bulletsFrom,
  attributesFrom,
  unidadesPorKitFrom,
  type CatalogProduct,
  type CatalogResult,
  type RawProductRow,
  type RawVariantRow,
  type ProductVariant,
  type VariantAxisEntry,
  type CategoryNode,
  type RawCategory,
} from "./catalog-utils";
import { hasSellablePrice, inStockFromQty } from "./retail";

export const CATALOG_SELECT =
  "id, name, reference, brand, category_id, stock_qty, categories(id, name, slug), product_assets(url, type), product_badges(code, label, kind, priority, starts_at, ends_at), product_channel_prices(channel, sale_price, sale_updated_at)";

/**
 * "with": só produtos com foto principal (inner join em product_assets).
 * "without": só os sem foto (anti-join do PostgREST: product_assets=is.null).
 * O filtro confere a existência de qualquer asset (principal ou galeria);
 * os cards mostram a imagem principal.
 */
export type PhotoFilter = "with" | "without";

function catalogSelect(photo?: PhotoFilter): string {
  return photo === "with"
    ? CATALOG_SELECT.replace("product_assets(url, type)", "product_assets!inner(url, type)")
    : CATALOG_SELECT;
}

type RawCatalogVariantPriceRow = {
  parent_product_id: string | null;
  reference: string | null;
  product_channel_prices: { sale_price: number | string | null }[] | null;
};

const VARIANT_PRICE_ID_CHUNK = 100;

/**
 * Produtos-pai não têm necessariamente preço próprio. Para a listagem, eles
 * representam as variações pelo menor preço disponível ("A partir de").
 */
async function applyStartingVariantPrices(items: CatalogResult["items"], channel: string) {
  if (items.length === 0) return items;

  const supabase = getCatalogClient();
  const variants: RawCatalogVariantPriceRow[] = [];
  // Em blocos: os ids vão na URL, e com centenas deles a requisição é recusada
  // ("fetch failed") e a listagem inteira fica sem o preço das variações.
  for (let i = 0; i < items.length; i += VARIANT_PRICE_ID_CHUNK) {
    const { data, error } = await supabase
      .from("products")
      .select("parent_product_id, reference, product_channel_prices(sale_price), product_channel_links!inner(channel)")
      .eq("status", "active")
      .eq("product_role", "variant")
      .in("parent_product_id", items.slice(i, i + VARIANT_PRICE_ID_CHUNK).map((item) => item.id))
      .eq("product_channel_links.channel", channel)
      .eq("product_channel_prices.channel", channel);

    if (error || !data) {
      if (error) console.error("[catalog] erro ao buscar preços das variações:", error.message);
      continue;
    }
    variants.push(...(data as unknown as RawCatalogVariantPriceRow[]));
  }

  const lowestPriceByParent = new Map<string, number>();
  const parentsWithVariants = new Set<string>();

  for (const variant of variants) {
    if (!variant.parent_product_id) continue;
    parentsWithVariants.add(variant.parent_product_id);
    const raw = variant.product_channel_prices?.find((price) => price.sale_price != null)?.sale_price;
    const rawPrice = raw == null ? null : Number(raw);
    if (rawPrice == null || !Number.isFinite(rawPrice)) continue;

    const currentLowest = lowestPriceByParent.get(variant.parent_product_id);
    if (currentLowest == null || rawPrice < currentLowest) {
      lowestPriceByParent.set(variant.parent_product_id, rawPrice);
    }
  }

  return items.map((item) => {
    const flagged = parentsWithVariants.has(item.id) ? { ...item, hasVariants: true as const } : item;
    const lowestPrice = lowestPriceByParent.get(item.id);
    return lowestPrice == null
      ? flagged
      : { ...flagged, salePrice: lowestPrice, priceLabel: `A partir de ${formatPrice(lowestPrice)}` };
  });
}

export async function queryCatalog(params: {
  q?: string;
  brand?: string;
  categoryId?: string | string[];
  page: number;
  channel: string;
  photo?: PhotoFilter;
  pageSize?: number;
  alsoInChannel?: string;
}): Promise<CatalogResult> {
  const { q, brand, categoryId, page, channel, photo, pageSize, alsoInChannel } = params;
  const supabase = getCatalogClient();
  const { from, to } = pageRange(page, pageSize);

  const links = channelLinkEmbeds(channel, alsoInChannel);

  let query = supabase
    .from("products")
    .select(`${catalogSelect(photo)}, ${links.embed}`, { count: "exact" })
    .eq("status", "active")
    .neq("product_role", "variant")
    .eq("product_channel_prices.channel", channel)
    .order("name", { ascending: true });

  for (const [column, value] of links.filters) query = query.eq(column, value);
  if (photo === "without") query = query.is("product_assets", null);
  if (q) query = query.or(buildSearchOrFilter(q));
  if (brand) query = query.eq("brand", brand);
  if (Array.isArray(categoryId)) {
    if (categoryId.length > 0) query = query.in("category_id", categoryId);
  } else if (categoryId) {
    query = query.eq("category_id", categoryId);
  }

  const { data, count, error } = await query.range(from, to);

  if (error) {
    console.error("[catalog] erro ao consultar produtos:", error.message);
    return { items: [], total: 0, page, totalPages: 1 };
  }

  let items = ((data as unknown as RawProductRow[]) ?? []).map((row) => mapProduct(row));

  items = await applyStartingVariantPrices(items, channel);

  const total = count ?? 0;
  return { items, total, page, totalPages: totalPages(total, pageSize) };
}

export async function getCatalog(params: {
  q?: string;
  brand?: string;
  categoryId?: string | string[];
  page: number;
  channel: string;
  photo?: PhotoFilter;
  pageSize?: number;
  alsoInChannel?: string;
}): Promise<CatalogResult> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  return queryCatalog(params);
}

export async function getBrands(channel: string, alsoInChannel?: string): Promise<string[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const supabase = getCatalogClient();
  const links = channelLinkEmbeds(channel, alsoInChannel);
  let query = supabase
    .from("products")
    .select(`brand, ${links.embed}`)
    .eq("status", "active")
    .neq("product_role", "variant")
    .not("brand", "is", null);
  for (const [column, value] of links.filters) query = query.eq(column, value);
  const { data, error } = await query;
  if (error) {
    console.error("[catalog] erro ao consultar marcas:", error.message);
    return [];
  }
  const set = new Set<string>();
  for (const r of (data as unknown as { brand: string | null }[]) ?? []) {
    if (r.brand) set.add(r.brand);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export async function getProductCount(channel: string, alsoInChannel?: string): Promise<number> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const supabase = getCatalogClient();
  const links = channelLinkEmbeds(channel, alsoInChannel);
  let query = supabase
    .from("products")
    .select(`id, ${links.embed}`, { count: "exact", head: true })
    .eq("status", "active")
    .neq("product_role", "variant");
  for (const [column, value] of links.filters) query = query.eq(column, value);
  const { count, error } = await query;
  if (error) {
    console.error("[catalog] erro ao contar produtos:", error.message);
    return 0;
  }
  return count ?? 0;
}

export async function getProductCategoryIds(channel: string, alsoInChannel?: string): Promise<string[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const supabase = getCatalogClient();
  const links = channelLinkEmbeds(channel, alsoInChannel);
  let query = supabase
    .from("products")
    .select(`category_id, product_channel_prices!inner(channel), ${links.embed}`)
    .eq("status", "active")
    .neq("product_role", "variant")
    .eq("product_channel_prices.channel", channel)
    .not("category_id", "is", null);
  for (const [column, value] of links.filters) query = query.eq(column, value);
  const { data, error } = await query;

  if (error) {
    console.error("[catalog] erro ao consultar categorias com produtos:", error.message);
    return [];
  }

  return [...new Set(
    ((data as unknown as { category_id: string | null }[]) ?? [])
      .map((row) => row.category_id)
      .filter((categoryId): categoryId is string => Boolean(categoryId)),
  )];
}

export async function getCategoriesWithProducts(channel: string, alsoInChannel?: string): Promise<CategoryNode[]> {
  const [categories, productCategoryIds] = await Promise.all([
    getCategories(),
    getProductCategoryIds(channel, alsoInChannel),
  ]);
  return filterCategoriesWithProducts(categories, productCategoryIds);
}

export async function isProductInChannel(id: string, channel: string): Promise<boolean> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const { data, error } = await getCatalogClient()
    .from("product_channel_links")
    .select("product_id")
    .eq("product_id", id)
    .eq("channel", channel)
    .maybeSingle();
  if (error) {
    console.error("[catalog] erro ao conferir canal do produto:", error.message);
    return false;
  }
  return Boolean(data);
}

export async function getProductById(id: string, channel: string) {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const supabase = getCatalogClient();
  const { data, error } = await supabase
    .from("v_produtos_resolvidos")
    .select(
      "id, name, reference, brand, description, barcode, weight_kg, width_cm, height_cm, length_cm, product_role, parent_product_id, variant_axis, category_id, categories(id, name, slug), product_assets(url, type, sort_order), product_bullets(text, sort_order), product_attribute_values(value, attributes(name)), product_badges(code, label, kind, priority, starts_at, ends_at), product_channel_prices(channel, sale_price, sale_updated_at), product_channel_links!inner(channel, description, meta_description, keywords, title, slug)"
    )
    .eq("id", id)
    .eq("status", "active")
    .eq("product_channel_links.channel", channel)
    .eq("product_channel_prices.channel", channel)
    .single();

  if (error || !data) {
    console.error("[catalog] erro ao buscar produto por id:", error?.message);
    return null;
  }

  const [variants, stockRes] = await Promise.all([
    data.product_role === "parent" ? getVariantsByParentId(id, channel) : Promise.resolve([]),
    supabase.from("products").select("stock_qty").eq("id", id).maybeSingle(),
  ]);
  if (stockRes.error) console.error("[catalog] erro ao buscar estoque:", stockRes.error.message);
  const stockQty = (stockRes.data?.stock_qty as number | null) ?? null;

  const images = productImages(data.product_assets as { url: string; type: string; sort_order?: number | null }[] | null);
  const attributes = attributesFrom(
    data.product_attribute_values as unknown as
      | { value: string | null; attributes: { name: string } | { name: string }[] | null }[]
      | null,
  );
  // Variação sem foto própria herda as do pai (mesma regra do Hub).
  const variantsComHeranca = variants.map((v) =>
    v.images && v.images.length > 0 ? v : { ...v, images, img: images[0] ?? v.img },
  );

  const channelSalePrice = salePriceFromChannelPrices(data.product_channel_prices);
  const link = Array.isArray(data.product_channel_links)
    ? data.product_channel_links[0]
    : (data.product_channel_links as
        | { description: string | null; meta_description: string | null; keywords: string | null; title: string | null; slug: string | null }
        | null);
  const product = {
    id: data.id,
    name: data.name,
    sku: data.reference ?? "",
    brand: data.brand,
    description: data.description,
    barcode: data.barcode,
    weight_kg: data.weight_kg,
    width_cm: data.width_cm,
    height_cm: data.height_cm,
    length_cm: data.length_cm,
    img: images[0] ?? mainImage(data.product_assets),
    images: images.length > 0 ? images : [mainImage(data.product_assets)],
    bullets: bulletsFrom(data.product_bullets as { text: string | null; sort_order: number | null }[] | null),
    attributes,
    unidadesPorKit: unidadesPorKitFrom(attributes, data.name),
    badge: pickActiveBadge(data.product_badges),
    salePrice: channelSalePrice,
    priceLabel: formatPrice(channelSalePrice),
    productRole: data.product_role as "simple" | "parent" | "variant",
    parentProductId: data.parent_product_id,
    categoryId: data.category_id as string | null,
    category: (data.categories as unknown as RawCategory | null) ?? null,
    variantAxis: (data.variant_axis as VariantAxisEntry[] | null) ?? [],
    variants: variantsComHeranca,
    channelDescription: (link?.description as string | null) ?? null,
    channelMetaDescription: (link?.meta_description as string | null) ?? null,
    channelKeywords: (link?.keywords as string | null) ?? null,
    channelTitle: (link?.title as string | null) ?? null,
    channelSlug: (link?.slug as string | null) ?? null,
    stockQty,
  };

  return product;
}

/** "Combina com": mesma categoria, com preço, disponível, sem o próprio produto. */
export async function getRelatedProducts(
  categoryId: string | null,
  channel: string,
  excludeId: string,
  limit = 8,
): Promise<CatalogProduct[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  if (!categoryId) return [];
  const { items } = await queryCatalog({ categoryId, page: 1, channel, photo: "with", pageSize: limit * 3 });
  return items
    .filter((p) => p.id !== excludeId && hasSellablePrice(p.salePrice))
    // Pai com variações não tem estoque próprio: o estoque fica nas variações.
    .filter((p) => p.hasVariants || inStockFromQty(p.stockQty) !== false)
    .slice(0, limit);
}

/** id do produto pelo slug da URL no canal; null se não existir. */
export async function getProductIdBySlug(slug: string, channel: string): Promise<string | null> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const { data, error } = await getCatalogClient()
    .from("product_channel_links")
    .select("product_id")
    .eq("channel", channel)
    .eq("slug", slug)
    .maybeSingle();
  if (error) console.error("[catalog] erro ao buscar produto por slug:", error.message);
  return (data?.product_id as string | undefined) ?? null;
}

async function getVariantsByParentId(parentId: string, channel: string): Promise<ProductVariant[]> {
  const supabase = getCatalogClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, reference, barcode, variant_axis, stock_qty, product_assets(url, type, sort_order), product_attribute_values(value, attributes(name)), product_channel_prices(channel, sale_price, sale_updated_at), product_channel_links!inner(channel)"
    )
    .eq("parent_product_id", parentId)
    .eq("status", "active")
    .eq("product_channel_links.channel", channel)
    .eq("product_channel_prices.channel", channel)
    .order("name", { ascending: true });

  if (error) {
    console.error("[catalog] erro ao buscar variantes:", error.message);
    return [];
  }

  return ((data as unknown as RawVariantRow[]) ?? []).map(mapVariant);
}

export async function getSitemapProducts(
  channel: string,
): Promise<{ id: string; updatedAt: string; slug: string | null }[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const supabase = getCatalogClient();
  const pageSize = 1000;
  const all: { id: string; updatedAt: string; slug: string | null }[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("products")
      .select("id, updated_at, product_channel_links!inner(channel, slug)")
      .eq("status", "active")
      .neq("product_role", "variant")
      .eq("product_channel_links.channel", channel)
      .range(from, from + pageSize - 1);

    if (error) {
      console.error("[catalog] erro ao consultar produtos para sitemap:", error.message);
      break;
    }

    const rows =
      (data as unknown as { id: string; updated_at: string; product_channel_links: { slug: string | null }[] | null }[]) ?? [];
    all.push(
      ...rows.map((r) => ({ id: r.id, updatedAt: r.updated_at, slug: r.product_channel_links?.[0]?.slug ?? null })),
    );
    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export async function getCategories(): Promise<CategoryNode[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const supabase = getCatalogClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, parent_id, slug, name, level, sort_order")
    .order("level", { ascending: true })
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("[catalog] erro ao consultar categorias:", error.message);
    return [];
  }

  return (
    (data as { id: string; parent_id: string | null; slug: string; name: string; level: number | null; sort_order: number }[]) ?? []
  ).map((row) => ({
    id: row.id,
    parentId: row.parent_id,
    slug: row.slug,
    name: row.name,
    level: row.level,
    sortOrder: row.sort_order,
  }));
}

/** Categorias de navegaÃ§Ã£o exclusivas de um canal, sem afetar a taxonomia global. */
export async function getChannelCategories(channel: string): Promise<CategoryNode[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const supabase = getCatalogClient();
  const { data, error } = await supabase
    .from("channel_categories")
    .select("id, name, slug, sort_order")
    .eq("channel", channel)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("[catalog] erro ao consultar categorias do canal:", error.message);
    return [];
  }

  return ((data as { id: string; name: string; slug: string; sort_order: number }[]) ?? []).map((row) => ({
    id: row.id,
    parentId: null,
    name: row.name,
    slug: row.slug,
    level: 1,
    sortOrder: row.sort_order,
  }));
}

export async function queryCatalogByChannelCategory(params: {
  channel: string;
  categoryId: string;
  page: number;
  photo?: PhotoFilter;
  pageSize?: number;
}): Promise<CatalogResult> {
  const { channel, categoryId, page, photo, pageSize } = params;
  const supabase = getCatalogClient();
  const { from, to } = pageRange(page, pageSize);
  let query = supabase
    .from("products")
    .select(`${catalogSelect(photo)}, product_channel_links!inner(channel), product_channel_categories!inner(channel, category_id)`, { count: "exact" })
    .eq("status", "active")
    .neq("product_role", "variant")
    .eq("product_channel_links.channel", channel)
    .eq("product_channel_prices.channel", channel)
    .eq("product_channel_categories.channel", channel)
    .eq("product_channel_categories.category_id", categoryId)
    .order("name", { ascending: true });
  if (photo === "without") query = query.is("product_assets", null);
  const { data, count, error } = await query.range(from, to);

  if (error) {
    console.error("[catalog] erro ao consultar categoria do canal:", error.message);
    return { items: [], total: 0, page, totalPages: 1 };
  }
  const items = ((data as unknown as RawProductRow[]) ?? []).map((row) => mapProduct(row));
  return { items, total: count ?? 0, page, totalPages: totalPages(count ?? 0, pageSize) };
}
