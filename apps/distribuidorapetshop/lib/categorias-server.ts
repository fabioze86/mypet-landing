import { getCategories } from "@mypet/core/catalog";
import { montarArvore, type NoLoja } from "./categorias";
import { getVitrine } from "./vitrine-server";

/** Árvore da loja (cache herdado de getCategories e getVitrine, tag "catalog"). */
export async function getArvoreLoja(): Promise<NoLoja[]> {
  const [categorias, itens] = await Promise.all([getCategories(), getVitrine()]);
  return montarArvore(categorias, itens);
}
