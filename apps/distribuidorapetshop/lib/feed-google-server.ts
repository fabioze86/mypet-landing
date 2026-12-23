import { cacheLife, cacheTag } from "next/cache";
import { toPrice } from "@mypet/core/channel-price";
import { feedXml } from "@mypet/core/google-feed";
import { getCatalogClient } from "@mypet/core/supabase";
import { clientConfig } from "@/client.config";
import { getArvoreLoja } from "./categorias-server";
import { montarItensDoFeed, type LinhaCatalogo } from "./feed-google";

const LOTE = 1000;
const CANAL = clientConfig.catalogChannel;

type Vinculo = { title: string | null; description: string | null; slug: string | null };

type LinhaBruta = {
  id: string;
  name: string;
  reference: string | null;
  brand: string | null;
  description: string | null;
  barcode: string | null;
  product_role: "simple" | "parent" | "variant";
  parent_product_id: string | null;
  stock_qty: number | null;
  categories: { slug: string; name: string } | null;
  product_assets: { url: string; type: string; sort_order: number | null }[] | null;
  product_channel_prices: { sale_price: number | string | null; promo_price: number | string | null }[] | null;
  product_channel_links: Vinculo[] | Vinculo | null;
};

function imagens(assets: LinhaBruta["product_assets"]): string[] {
  return (assets ?? [])
    .filter((a) => a.url && (a.type === "main_image" || a.type.includes("image")))
    .sort(
      (a, b) =>
        Number(b.type === "main_image") - Number(a.type === "main_image") ||
        (a.sort_order ?? 0) - (b.sort_order ?? 0),
    )
    .map((a) => a.url);
}

function paraLinha(r: LinhaBruta): LinhaCatalogo {
  const link = Array.isArray(r.product_channel_links) ? r.product_channel_links[0] : r.product_channel_links;
  const preco = r.product_channel_prices?.[0];
  return {
    id: r.id,
    name: r.name,
    reference: r.reference,
    brand: r.brand,
    description: r.description,
    barcode: r.barcode,
    productRole: r.product_role,
    parentId: r.parent_product_id,
    stockQty: r.stock_qty,
    category: r.categories,
    images: imagens(r.product_assets),
    salePrice: toPrice(preco?.sale_price),
    promoPrice: toPrice(preco?.promo_price),
    channelTitle: link?.title ?? null,
    channelDescription: link?.description ?? null,
    channelSlug: link?.slug ?? null,
  };
}

/** Todos os produtos ativos do canal (simples, pais e variações), com preço e vínculo do canal. */
async function linhasDoCanal(): Promise<LinhaCatalogo[]> {
  const supabase = getCatalogClient();
  const linhas: LinhaCatalogo[] = [];
  for (let from = 0; ; from += LOTE) {
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, name, reference, brand, description, barcode, product_role, parent_product_id, stock_qty, categories(slug, name), product_assets(url, type, sort_order), product_channel_prices(channel, sale_price, promo_price), product_channel_links!inner(channel, title, description, slug)",
      )
      .eq("status", "active")
      .eq("product_channel_links.channel", CANAL)
      .eq("product_channel_prices.channel", CANAL)
      .order("id", { ascending: true })
      .range(from, from + LOTE - 1);
    // Falha no meio não pode publicar um feed pela metade: o Google tiraria do ar
    // os produtos que faltassem. A rota responde erro e o Google mantém o anterior.
    if (error) throw new Error(`[feed-google] erro ao consultar produtos: ${error.message}`);
    const lote = (data as unknown as LinhaBruta[]) ?? [];
    linhas.push(...lote.map(paraLinha));
    if (lote.length < LOTE) break;
  }
  return linhas;
}

/** XML do feed, em cache por algumas horas e invalidado junto com o catálogo (tag "catalog"). */
export async function getFeedGoogleXml(): Promise<string> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const [linhas, arvore] = await Promise.all([linhasDoCanal(), getArvoreLoja()]);
  const itens = montarItensDoFeed(linhas, { dominio: clientConfig.domain, arvore });
  if (itens.length === 0) throw new Error("[feed-google] nenhum produto com preço; feed não publicado");
  return feedXml(itens, { name: clientConfig.name, domain: clientConfig.domain });
}
