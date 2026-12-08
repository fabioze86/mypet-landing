import { cacheLife, cacheTag } from "next/cache";
import { getProductById, getProductIdBySlug } from "@mypet/core/catalog";
import { getCatalogClient } from "@mypet/core/supabase";
import { clientConfig } from "@/client.config";
import { montarProdutoLoja, type LinhaPrecoProduto } from "./produto";

const CANAL = clientConfig.catalogChannel;

async function getPrecosCanal(ids: string[]): Promise<LinhaPrecoProduto[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const { data, error } = await getCatalogClient()
    .from("product_channel_prices")
    .select("product_id, sale_price, promo_price")
    .eq("channel", CANAL)
    .in("product_id", ids);
  if (error) throw new Error(`[produto] preços: ${error.message}`);
  return (data ?? []) as LinhaPrecoProduto[];
}

export async function getSlugDoProduto(id: string): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const { data } = await getCatalogClient().from("product_channel_links").select("slug").eq("channel", CANAL).eq("product_id", id).maybeSingle();
  return (data?.slug as string | null | undefined) ?? null;
}

export async function getProdutoLoja(slug: string) {
  const id = await getProductIdBySlug(slug, CANAL);
  if (!id) return null;
  const produto = await getProductById(id, CANAL);
  if (!produto) return null;
  const precos = await getPrecosCanal([produto.id, ...produto.variants.map((v) => v.id)]);
  return montarProdutoLoja(produto, precos);
}

export type ProdutoLoja = NonNullable<Awaited<ReturnType<typeof getProdutoLoja>>>;
