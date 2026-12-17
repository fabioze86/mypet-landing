import type { CatalogProduct } from "@mypet/core/catalog-utils";
import { emTemporada, filhos, noPorSlug, produtosDoNo } from "./arvore";
import { esgotado } from "./card";

export type Prateleira = { id: string; titulo: string; no: string; limite: number };

export const PRATELEIRAS = {
  potes: { id: "potes", titulo: "Potes de laços", no: "potes-de-lacos", limite: 12 },
  bandanas: { id: "bandanas", titulo: "Bandanas", no: "bandanas", limite: 12 },
  lacos: { id: "lacos", titulo: "Laços", no: "lacos", limite: 12 },
  gravatas: { id: "gravatas", titulo: "Gravatas e gargantilhas", no: "gravatas-e-gargantilhas", limite: 4 },
  ofertas: { id: "ofertas", titulo: "Ofertas", no: "ofertas", limite: 4 },
} satisfies Record<string, Prateleira>;

/** Nós de sempre que aparecem na prateleira "Dia a dia", nesta ordem. */
export const DIA_A_DIA = ["tapete-higienico", "areia-para-gato", "passeio", "camas"];

const ordenar = (a: CatalogProduct, b: CatalogProduct) =>
  Number(esgotado(a)) - Number(esgotado(b)) ||
  Number(!a.badge) - Number(!b.badge) ||
  a.name.localeCompare(b.name, "pt-BR");

export function itensDaPrateleira(p: Prateleira, produtos: CatalogProduct[]): CatalogProduct[] {
  const no = noPorSlug(p.no);
  if (!no) return [];
  return [...produtosDoNo(no, produtos)].sort(ordenar).slice(0, p.limite);
}

/** A primeira data (filha de "datas") em temporada hoje vira a prateleira da data. */
export function prateleiraDaData(hoje: Date): Prateleira | null {
  const no = filhos("datas").find((n) => n.temporada && emTemporada(n, hoje)); // data sem temporada nunca vira prateleira
  return no ? { id: "data", titulo: no.nome, no: no.slug, limite: 12 } : null;
}

/** Até 3 por nó de sempre, intercalando categorias; esgotados ficam de fora. */
export function itensDoDiaADia(produtos: CatalogProduct[], limite = 12): CatalogProduct[] {
  const listas = DIA_A_DIA.map((slug) => {
    const no = noPorSlug(slug);
    return no ? produtosDoNo(no, produtos).filter((p) => !esgotado(p)).slice(0, 3) : [];
  });
  const out: CatalogProduct[] = [];
  for (let i = 0; i < 3; i++) for (const l of listas) if (l[i] && !out.includes(l[i])) out.push(l[i]);
  return out.slice(0, limite);
}
