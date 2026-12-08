import type { CategoryNode } from "@mypet/core/catalog-utils";
import type { ItemVitrine } from "./vitrine";

export type NoLoja = { id: string; slug: string; nome: string; nivel: number; paiId: string | null; qtd: number; filhos: NoLoja[] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Árvore da taxonomia do hub, só com os ramos que têm produto da loja. */
export function montarArvore(categorias: CategoryNode[], itens: ItemVitrine[]): NoLoja[] {
  const diretos = new Map<string, number>();
  for (const i of itens) if (i.categoriaId) diretos.set(i.categoriaId, (diretos.get(i.categoriaId) ?? 0) + 1);

  const filhosDe = new Map<string | null, CategoryNode[]>();
  for (const c of categorias) {
    const lista = filhosDe.get(c.parentId) ?? [];
    lista.push(c);
    filhosDe.set(c.parentId, lista);
  }

  const montar = (paiId: string | null): NoLoja[] =>
    (filhosDe.get(paiId) ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt-BR"))
      .map((c) => {
        const filhos = montar(c.id);
        const qtd = (diretos.get(c.id) ?? 0) + filhos.reduce((t, f) => t + f.qtd, 0);
        return { id: c.id, slug: c.slug, nome: c.name, nivel: c.level ?? 1, paiId: c.parentId, qtd, filhos };
      })
      .filter((n) => n.qtd > 0);

  return montar(null);
}

export function achatar(arvore: NoLoja[]): NoLoja[] {
  return arvore.flatMap((n) => [n, ...achatar(n.filhos)]);
}

export function noPorSlug(arvore: NoLoja[], slug: string): NoLoja | null {
  return achatar(arvore).find((n) => n.slug === slug) ?? null;
}

export function idsDaSubarvore(no: NoLoja): string[] {
  return [no.id, ...no.filhos.flatMap(idsDaSubarvore)];
}

export function caminhoAte(arvore: NoLoja[], slug: string): NoLoja[] {
  for (const n of arvore) {
    if (n.slug === slug) return [n];
    const resto = caminhoAte(n.filhos, slug);
    if (resto.length > 0) return [n, ...resto];
  }
  return [];
}

export type Rota = { tipo: "categoria"; slug: string } | { tipo: "produto"; slug: string } | { tipo: "nada" };

/** Rota coringa da raiz: /{slug}/p é produto (padrão VTEX), /{slug} é categoria. */
export function resolverCaminho(segmentos: string[]): Rota {
  if (segmentos.length === 2 && segmentos[1] === "p" && SLUG.test(segmentos[0])) return { tipo: "produto", slug: segmentos[0] };
  if (segmentos.length === 1 && SLUG.test(segmentos[0])) return { tipo: "categoria", slug: segmentos[0] };
  return { tipo: "nada" };
}
