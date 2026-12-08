import { achatar, idsDaSubarvore, noPorSlug, type NoLoja } from "./categorias";
import type { PrateleiraConfig } from "./config-loja";
import { facetas, ordenar } from "./listagem";
import { urlCategoria } from "./seo-loja";
import type { ItemVitrine } from "./vitrine";

export function itensDaPrateleira(p: PrateleiraConfig, itens: ItemVitrine[], arvore: NoLoja[]): ItemVitrine[] {
  if ("emOferta" in p.filtro) {
    return ordenar(itens.filter((i) => i.precoDe !== null && i.emEstoque), "maior-desconto").slice(0, p.limite);
  }
  const no = noPorSlug(arvore, p.filtro.categoria);
  if (!no) return [];
  const ids = new Set(idsDaSubarvore(no));
  return ordenar(itens.filter((i) => i.categoriaId !== null && ids.has(i.categoriaId)), "relevancia").slice(0, p.limite);
}

export function hrefDaPrateleira(p: PrateleiraConfig): string {
  return "emOferta" in p.filtro ? "/busca?oferta=1" : urlCategoria(p.filtro.categoria);
}

export function cardsDeDepartamento(arvore: NoLoja[], itens: ItemVitrine[], limite = 12) {
  return achatar(arvore)
    .filter((n) => n.filhos.length === 0)
    .map((n) => {
      const ids = new Set(idsDaSubarvore(n));
      const daCategoria = ordenar(itens.filter((i) => i.categoriaId !== null && ids.has(i.categoriaId)), "relevancia");
      return { nome: n.nome, href: urlCategoria(n.slug), img: daCategoria[0]?.img ?? "/placeholder-produto.svg" };
    })
    .slice(0, limite);
}

const GENERICAS = new Set(["marca propria", "sem marca", "generico", "generica", "diversos", "outros"]);
const chave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function marcasEmDestaque(itens: ItemVitrine[], limite = 12) {
  return facetas(itens)
    .marcas.filter((m) => !GENERICAS.has(chave(m.nome)))
    .sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, limite);
}
