import type { NoLoja } from "./arvore";

export type ItemMenu = { slug: string; nome: string; href: string; filhos?: ItemMenu[] };

/** Linha de laços e bandanas, na ordem do menu. O resto da árvore vai para "Dia a dia". */
export const NOVOS = ["bandanas", "lacos", "potes-de-lacos", "gravatas-e-gargantilhas", "datas"] as const;
const FILHOS_DE_NOVOS = new Set<string>(["datas"]);

type No = Pick<NoLoja, "slug" | "nome" | "pai">;
const item = (n: No): ItemMenu => ({ slug: n.slug, nome: n.nome, href: `/categoria/${n.slug}` });

/** Recebe só os nós visíveis (com produto e na temporada) e monta o menu do cabeçalho. */
export function montarMenu(visiveis: No[]): ItemMenu[] {
  const raiz = visiveis.filter((n) => !n.pai);
  const filhosDe = (slug: string) => visiveis.filter((n) => n.pai === slug).map(item);

  const novos = NOVOS.flatMap((slug) => {
    const n = raiz.find((x) => x.slug === slug);
    if (!n) return [];
    const it = item(n);
    if (FILHOS_DE_NOVOS.has(slug)) {
      it.filhos = filhosDe(slug);
      if (it.filhos.length === 0) return []; // pai só de filhos de temporada: sem filho visível, não aparece
    }
    return [it];
  });
  const ofertas = raiz.filter((n) => n.slug === "ofertas").map(item);
  const diaADia = raiz.filter((n) => !(NOVOS as readonly string[]).includes(n.slug) && n.slug !== "ofertas").map(item);

  const menu = [...novos, ...ofertas];
  if (diaADia.length > 0) menu.push({ slug: "dia-a-dia", nome: "Dia a dia", href: "#dia-a-dia", filhos: diaADia });
  return menu;
}
