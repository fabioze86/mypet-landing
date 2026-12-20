import type { SupabaseClient } from "@supabase/supabase-js";
import { caminho, noDoProduto, type ProdutoArvore } from "./arvore";

// Nós da árvore da loja cujos produtos podem entrar em compra programada (consumíveis de recompra).
// Quando a loja ganhar ração, petiscos ou antipulgas, acrescente o slug do nó aqui.
// BuzzPet: compra programada desligada (RETAIL.programada ausente); nenhum nó é programável.
export const NOS_PROGRAMADA: string[] = [];

export function ehProgramavel(p: ProdutoArvore): boolean {
  const no = noDoProduto(p);
  return Boolean(no && caminho(no).some((n) => NOS_PROGRAMADA.includes(n.slug)));
}

type Linha = { id: string; name: string; parent_product_id?: string | null; categories: { slug: string } | null };

/** Servidor: dos ids informados, quais podem ser programados (variação sem categoria herda a do pai). */
export async function idsProgramaveis(supabase: SupabaseClient, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data, error } = await supabase.from("products").select("id, name, parent_product_id, categories(slug)").in("id", ids);
  if (error || !data) {
    console.error("[programada] elegibilidade não consultada:", error?.message);
    return new Set();
  }
  const linhas = data as unknown as Linha[];
  const paiIds = [...new Set(linhas.filter((l) => !l.categories && l.parent_product_id).map((l) => l.parent_product_id as string))];
  const pais = new Map<string, Linha>();
  if (paiIds.length > 0) {
    const { data: rows } = await supabase.from("products").select("id, name, categories(slug)").in("id", paiIds);
    for (const p of (rows as unknown as Linha[] | null) ?? []) pais.set(p.id, p);
  }
  const out = new Set<string>();
  for (const l of linhas) {
    const pai = l.parent_product_id ? pais.get(l.parent_product_id) : undefined;
    const category = l.categories ?? pai?.categories ?? null;
    if (ehProgramavel({ name: l.name, category }) || (pai && ehProgramavel({ name: pai.name, category }))) out.add(l.id);
  }
  return out;
}
