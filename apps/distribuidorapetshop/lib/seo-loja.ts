import { canonicalUrl } from "@mypet/core/seo";
import { temFiltro, type Filtros } from "./listagem";
import type { ItemVitrine } from "./vitrine";

export const urlProduto = (slug: string) => `/${slug}/p`;
export const urlCategoria = (slug: string) => `/${slug}`;

export function itemListJsonLd(itens: ItemVitrine[], dominio: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: itens.map((i, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      url: canonicalUrl(dominio, urlProduto(i.slug)),
      name: i.nome,
    })),
  };
}

/** Combinações de filtro geram páginas quase iguais: ficam fora do índice, mas os links seguem. */
export function robotsDaListagem(f: Filtros): { index: boolean; follow: true } {
  return { index: !temFiltro(f), follow: true };
}

/** Canonical relativo da listagem: filtros apontam para a base; páginas > 1 são canônicas de si mesmas. */
export function canonicalDaListagem(caminho: string, f: Filtros): string {
  if (temFiltro(f) || f.pagina <= 1) return caminho;
  return `${caminho}?page=${f.pagina}`;
}
