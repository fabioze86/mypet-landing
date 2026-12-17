import { cacheLife, cacheTag } from "next/cache";
import { getCatalog } from "@mypet/core/catalog";
import { PLACEHOLDER_IMAGE, type CatalogProduct, type CategoryNode } from "@mypet/core/catalog-utils";
import { clientConfig } from "@/client.config";
import { montarMenu, type ItemMenu } from "./menu";
import { ARVORE, contarProdutos, nosVisiveis, nosVazios, type NoLoja } from "./arvore";

const LOTE = 1000;

/**
 * Todos os produtos do canal (sem as variações soltas; o pai as representa).
 * São ~500: cabe em memória e evita uma consulta por categoria.
 * Ordem: com foto primeiro, depois por nome.
 */
export async function getProdutosLoja(): Promise<CatalogProduct[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const todos: CatalogProduct[] = [];
  for (let page = 1; ; page++) {
    const r = await getCatalog({ page, pageSize: LOTE, channel: clientConfig.catalogChannel });
    todos.push(...r.items);
    if (page >= r.totalPages) break;
  }
  const semFoto = (p: CatalogProduct) => (p.img === PLACEHOLDER_IMAGE ? 1 : 0);
  return todos.sort((a, b) => semFoto(a) - semFoto(b) || a.name.localeCompare(b.name, "pt-BR"));
}

export async function getContagem(): Promise<Map<string, number>> {
  return contarProdutos(await getProdutosLoja());
}

/** Menu do site no formato que o SiteNav do core espera. */
export async function getMenuCategorias(): Promise<CategoryNode[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  const visiveis = nosVisiveis(await getContagem(), new Date());
  return visiveis.map((n, i) => ({
    id: n.slug,
    parentId: n.pai ?? null,
    slug: n.slug,
    name: n.nome,
    level: n.pai ? 2 : 1,
    sortOrder: i,
  }));
}

/** Menu do cabeçalho novo: linha de laços e bandanas, Ofertas e "Dia a dia". */
export async function getMenuLoja(): Promise<ItemMenu[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  return montarMenu(nosVisiveis(await getContagem(), new Date()));
}

/** Slugs visíveis no menu (só texto: RegExp não atravessa o cache). */
export async function getSlugsVisiveis(): Promise<string[]> {
  "use cache";
  cacheLife("days");
  cacheTag("catalog");
  return nosVisiveis(await getContagem(), new Date()).map((n) => n.slug);
}

export async function getNosVazios(): Promise<NoLoja[]> {
  return nosVazios(await getContagem());
}

export { ARVORE };
