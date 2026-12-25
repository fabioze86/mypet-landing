import { unidadesDoNome } from "./kit-units";

export const PAGE_SIZE = 24;
export const PLACEHOLDER_IMAGE = "/placeholder-produto.svg";

export type Badge = { code: string; label: string };

export type RawBadge = {
  code: string;
  label: string;
  kind: string;
  priority: number;
  starts_at: string | null;
  ends_at: string | null;
};

export type RawCategory = { id: string; name: string; slug: string };

export type RawChannelPrice = {
  channel: string | null;
  sale_price: number | string | null;
  sale_updated_at?: string | null;
};

export type CategoryNode = {
  id: string;
  parentId: string | null;
  slug: string;
  name: string;
  level: number | null;
  sortOrder: number;
};

export type CategoryTreeNode = CategoryNode & { children: CategoryTreeNode[] };

export type RawProductRow = {
  id: string;
  name: string;
  reference: string | null;
  brand: string | null;
  category_id: string | null;
  categories: RawCategory | null;
  product_assets: RawAsset[] | null;
  product_badges: RawBadge[] | null;
  product_channel_prices?: RawChannelPrice[] | null;
  stock_qty?: number | null;
  /** Vínculo com o canal (embed de channelLinkEmbeds): traz o slug da URL. */
  product_channel_links?: RawChannelLink[] | RawChannelLink | null;
  ch?: RawChannelLink[] | RawChannelLink | null;
};

type RawChannelLink = { channel?: string; slug?: string | null };

function slugDoVinculo(row: RawProductRow): string | null {
  const raw = row.ch ?? row.product_channel_links;
  const link = Array.isArray(raw) ? raw[0] : raw;
  return link?.slug ?? null;
}

export type CatalogProduct = {
  id: string;
  name: string;
  sku: string;
  brand: string | null;
  img: string;
  badge: Badge | null;
  category: RawCategory | null;
  salePrice: number | null;
  priceLabel: string | null;
  /** Produto-pai com variações no canal: escolha de variação acontece na página do produto. */
  hasVariants?: true;
  /** Ausente quando a consulta não trouxe estoque. */
  stockQty?: number | null;
  /** Slug da URL no canal (product_channel_links.slug); o link só usa com features.productUrl "slug". */
  slug?: string | null;
};

export type CatalogResult = {
  items: CatalogProduct[];
  total: number;
  page: number;
  totalPages: number;
};

export type VariantAxisEntry = { eixo: string; valor: string; ordem?: number };

export type ProductVariant = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  img: string;
  axis: VariantAxisEntry[];
  salePrice: number | null;
  priceLabel: string | null;
  /** Ausente quando a consulta não trouxe estoque. */
  stockQty?: number | null;
  /** Fotos da variação (principal + galeria); vazio = herda as do pai (getProductById). */
  images?: string[];
  unidadesPorKit?: number | null;
};

export type RawVariantRow = {
  id: string;
  name: string;
  reference: string | null;
  barcode: string | null;
  variant_axis: VariantAxisEntry[] | null;
  product_assets: RawAsset[] | null;
  product_channel_prices?: RawChannelPrice[] | null;
  stock_qty?: number | null;
  product_attribute_values?: { value: string | null; attributes: { name: string } | { name: string }[] | null }[] | null;
};

export function mapVariant(row: RawVariantRow): ProductVariant {
  const axis = (row.variant_axis ?? []).slice().sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  const salePrice = salePriceFromChannelPrices(row.product_channel_prices);
  const images = productImages(row.product_assets);
  return {
    id: row.id,
    name: row.name,
    sku: row.reference ?? "",
    barcode: row.barcode,
    img: images[0] ?? mainImage(row.product_assets),
    images,
    unidadesPorKit: unidadesPorKitFrom(attributesFrom(row.product_attribute_values), row.name),
    axis,
    salePrice,
    priceLabel: formatPrice(salePrice),
    ...(row.stock_qty !== undefined ? { stockQty: row.stock_qty } : {}),
  };
}

export function salePriceFromChannelPrices(prices: RawChannelPrice[] | null | undefined): number | null {
  const raw = prices?.find((price) => price.sale_price !== null && price.sale_price !== undefined)?.sale_price;
  if (raw === null || raw === undefined) return null;
  const value = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(value) ? value : null;
}

const BRL_FORMAT = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Valor em reais no padrão pt-BR (ex.: "R$ 1.234,50"). */
export function formatBRL(value: number): string {
  return BRL_FORMAT.format(value);
}

export function formatPrice(value: number | null): string | null {
  if (value === null) return null;
  return formatBRL(value);
}

export function parsePage(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

export function pageRange(page: number, pageSize: number = PAGE_SIZE): { from: number; to: number } {
  const from = (page - 1) * pageSize;
  return { from, to: from + pageSize - 1 };
}

export function totalPages(total: number, pageSize: number = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function pickActiveBadge(
  badges: RawBadge[] | null | undefined,
  now: Date = new Date(),
): Badge | null {
  if (!badges || badges.length === 0) return null;
  const vigentes = badges.filter((b) => {
    const startOk = !b.starts_at || new Date(b.starts_at) <= now;
    const endOk = !b.ends_at || new Date(b.ends_at) >= now;
    return startOk && endOk;
  });
  if (vigentes.length === 0) return null;
  vigentes.sort((a, b) => b.priority - a.priority);
  const top = vigentes[0];
  return { code: top.code, label: top.label };
}

export function mainImage(assets: RawProductRow["product_assets"]): string {
  const main = assets?.find((a) => a.type === "main_image");
  return main?.url ?? PLACEHOLDER_IMAGE;
}

type RawAsset = { url: string; type: string; sort_order?: number | null };

/** Fotos para galeria: a principal primeiro, depois as de galeria na ordem do Hub. */
export function productImages(assets: RawAsset[] | null | undefined): string[] {
  const list = assets ?? [];
  const main = list.filter((a) => a.type === "main_image");
  const gallery = list
    .filter((a) => a.type === "gallery_image")
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return [...main, ...gallery].map((a) => a.url);
}

/** Destaques do produto na ordem do Hub, sem linhas vazias, no máximo 5. */
export function bulletsFrom(rows: { text: string | null; sort_order: number | null }[] | null | undefined): string[] {
  return (rows ?? [])
    .filter((r) => r.text && r.text.trim())
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .slice(0, 5)
    .map((r) => (r.text as string).trim());
}

export function attributesFrom(
  rows: { value: string | null; attributes: { name: string } | { name: string }[] | null }[] | null | undefined,
): { name: string; value: string }[] {
  const out: { name: string; value: string }[] = [];
  for (const r of rows ?? []) {
    const attr = Array.isArray(r.attributes) ? r.attributes[0] : r.attributes;
    const value = r.value?.trim();
    if (attr?.name && value) out.push({ name: attr.name, value });
  }
  return out;
}

/** Nome exato do atributo no Hub. */
export const UNIDADES_POR_KIT = "Unidades por kit";

/** Atributo do Hub vence; sem valor válido, extrai do nome do produto. */
export function unidadesPorKitFrom(attributes: { name: string; value: string }[], nome: string): number | null {
  const raw = attributes.find((a) => a.name === UNIDADES_POR_KIT)?.value;
  const n = raw ? Number(raw) : NaN;
  if (Number.isInteger(n) && n > 0) return n;
  return unidadesDoNome(nome);
}

export function mapProduct(row: RawProductRow, now: Date = new Date()): CatalogProduct {
  const salePrice = salePriceFromChannelPrices(row.product_channel_prices);
  return {
    id: row.id,
    name: row.name,
    sku: row.reference ?? "",
    brand: row.brand,
    img: mainImage(row.product_assets),
    badge: pickActiveBadge(row.product_badges, now),
    category: row.categories ?? null,
    salePrice,
    priceLabel: formatPrice(salePrice),
    ...(row.stock_qty !== undefined ? { stockQty: row.stock_qty } : {}),
    slug: slugDoVinculo(row),
  };
}

export function buildCategoryTree(categories: CategoryNode[]): CategoryTreeNode[] {
  const nodesById = new Map<string, CategoryTreeNode>();
  for (const c of categories) {
    nodesById.set(c.id, { ...c, children: [] });
  }
  const roots: CategoryTreeNode[] = [];
  for (const c of categories) {
    const node = nodesById.get(c.id)!;
    if (c.parentId && nodesById.has(c.parentId)) {
      nodesById.get(c.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export function topLevelCategories(categories: CategoryNode[]): CategoryNode[] {
  return categories.filter((c) => c.parentId === null);
}

/**
 * Achata a árvore de categorias em profundidade (pai, depois seus filhos,
 * depois o próximo pai), preservando a ordem de `sortOrder` em cada nível.
 * Usado em listas/selects onde a categoria precisa aparecer junto das suas
 * subcategorias, e não agrupada globalmente por nível.
 */
export function flattenCategoryTree(tree: CategoryTreeNode[]): CategoryNode[] {
  const out: CategoryNode[] = [];
  const visit = (nodes: CategoryTreeNode[]) => {
    for (const { children, ...node } of nodes) {
      out.push(node);
      visit(children);
    }
  };
  visit(tree);
  return out;
}

export function collectCategorySubtreeIds(categories: CategoryNode[], rootId: string): string[] {
  const childrenByParent = new Map<string, string[]>();
  for (const c of categories) {
    if (!c.parentId) continue;
    const siblings = childrenByParent.get(c.parentId) ?? [];
    siblings.push(c.id);
    childrenByParent.set(c.parentId, siblings);
  }
  const ids: string[] = [];
  const visit = (id: string) => {
    ids.push(id);
    for (const childId of childrenByParent.get(id) ?? []) visit(childId);
  };
  visit(rootId);
  return ids;
}

export function getCategoryPath(categories: CategoryNode[], nodeId: string): CategoryNode[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const path: CategoryNode[] = [];
  let current = byId.get(nodeId);
  while (current) {
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}

/**
 * Mantém as categorias que têm produtos e todos os seus ancestrais, para que
 * a navegação continue exibindo uma árvore válida.
 */
export function filterCategoriesWithProducts(
  categories: CategoryNode[],
  productCategoryIds: Iterable<string>,
): CategoryNode[] {
  const categoriesById = new Map(categories.map((category) => [category.id, category]));
  const visibleIds = new Set<string>();

  for (const categoryId of productCategoryIds) {
    let category = categoriesById.get(categoryId);
    while (category && !visibleIds.has(category.id)) {
      visibleIds.add(category.id);
      category = category.parentId ? categoriesById.get(category.parentId) : undefined;
    }
  }

  return categories.filter((category) => visibleIds.has(category.id));
}

/** Monta o filtro PostgREST `or` para busca textual por nome, marca e referência. */
export function buildSearchOrFilter(term: string): string {
  const safe = term.replace(/[,()*:]/g, " ").replace(/\s+/g, " ").trim();
  return `name.ilike.*${safe}*,brand.ilike.*${safe}*,reference.ilike.*${safe}*`;
}

/**
 * Embeds de product_channel_links e os filtros correspondentes.
 * Recorte (`alsoInChannel`, ex.: linha de fábrica): o produto também precisa estar ligado
 * a um segundo canal. Aí os DOIS embeds precisam de alias ("ch" e "fab"): com o principal
 * sem alias, o PostgREST aplica "product_channel_links.channel" também ao embed "fab", e
 * como nenhum vínculo é dos dois canais ao mesmo tempo a consulta volta vazia.
 */
export function channelLinkEmbeds(
  channel: string,
  alsoInChannel?: string,
): { embed: string; filters: [column: string, value: string][] } {
  if (!alsoInChannel) {
    return { embed: "product_channel_links!inner(channel, slug)", filters: [["product_channel_links.channel", channel]] };
  }
  return {
    embed: "ch:product_channel_links!inner(channel, slug), fab:product_channel_links!inner(channel)",
    filters: [
      ["ch.channel", channel],
      ["fab.channel", alsoInChannel],
    ],
  };
}
