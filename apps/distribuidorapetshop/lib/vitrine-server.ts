import { cacheLife, cacheTag } from "next/cache";
import { getCatalogClient } from "@mypet/core/supabase";
import { clientConfig } from "@/client.config";
import { montarItens, type ItemVitrine, type LinhaProduto, type LinhaVariante } from "./vitrine";

const CANAL = clientConfig.catalogChannel;
const SELECT_PRODUTOS =
  "id, name, brand, category_id, stock_qty, product_role, product_assets(url, type), product_channel_prices(channel, sale_price, promo_price), product_channel_links!inner(channel, slug, title)";
const SELECT_VARIANTES =
  "parent_product_id, stock_qty, product_channel_prices(channel, sale_price, promo_price), product_channel_links!inner(channel)";
const PAGINA = 1000;
const LOTE_PAIS = 100;

/**
 * Todos os produtos vendáveis da loja, carregados de uma vez (páginas de 1000 linhas;
 * hoje são centenas, mas a paginação cobre o crescimento).
 * Erro de banco lança exceção: assim o resultado ruim não fica no cache.
 */
export async function getVitrine(): Promise<ItemVitrine[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const supabase = getCatalogClient();

  const linhas: LinhaProduto[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await supabase
      .from("products")
      .select(SELECT_PRODUTOS)
      .eq("status", "active")
      .neq("product_role", "variant")
      .eq("product_channel_links.channel", CANAL)
      .eq("product_channel_prices.channel", CANAL)
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(de, de + PAGINA - 1);
    if (error) throw new Error(`[vitrine] produtos: ${error.message}`);
    const lote = (data ?? []) as unknown as LinhaProduto[];
    linhas.push(...lote);
    if (lote.length < PAGINA) break;
  }

  const pais = linhas.filter((l) => l.product_role === "parent").map((l) => l.id);
  const variantes: LinhaVariante[] = [];
  for (let i = 0; i < pais.length; i += LOTE_PAIS) {
    const idsPais = pais.slice(i, i + LOTE_PAIS);
    for (let de = 0; ; de += PAGINA) {
      const { data, error } = await supabase
        .from("products")
        .select(SELECT_VARIANTES)
        .eq("status", "active")
        .eq("product_role", "variant")
        .in("parent_product_id", idsPais)
        .eq("product_channel_links.channel", CANAL)
        .eq("product_channel_prices.channel", CANAL)
        .order("id", { ascending: true })
        .range(de, de + PAGINA - 1);
      if (error) throw new Error(`[vitrine] variações: ${error.message}`);
      const lote = (data ?? []) as unknown as LinhaVariante[];
      variantes.push(...lote);
      if (lote.length < PAGINA) break;
    }
  }

  return montarItens(linhas, variantes);
}
