import { listCases, listGuides } from "./content";
import { buildSiteIndex, type IndexEntry } from "./site-index";

export type RelatedLink = Pick<IndexEntry, "path" | "title" | "description">;

// Resolve caminhos internos em links com título e descrição. Caminho que não está
// publicado (guia em rascunho, case não autorizado) é ignorado, para nunca gerar
// link quebrado.
export function resolveRelated(paths: string[], index: IndexEntry[] = buildSiteIndex(listGuides(), listCases())): RelatedLink[] {
  return paths.flatMap((path) => {
    const entry = index.find((item) => item.path === path);
    return entry ? [{ path: entry.path, title: entry.title, description: entry.description }] : [];
  });
}
