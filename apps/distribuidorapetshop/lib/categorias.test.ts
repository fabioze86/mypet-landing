import { describe, expect, it } from "vitest";
import type { CategoryNode } from "@mypet/core/catalog-utils";
import type { ItemVitrine } from "./vitrine";
import { achatar, caminhoAte, idsDaSubarvore, montarArvore, noPorSlug, resolverCaminho } from "./categorias";

const cat = (id: string, slug: string, name: string, parentId: string | null, level: number, sortOrder = 0): CategoryNode => ({
  id, slug, name, parentId, level, sortOrder,
});
const CATS = [
  cat("caes", "caes", "Cães", null, 1, 1),
  cat("gatos", "gatos", "Gatos", null, 1, 2),
  cat("passeio", "caes-passeio", "Passeio", "caes", 2, 1),
  cat("peitorais", "caes-passeio-peitorais", "Peitorais", "passeio", 3, 2),
  cat("coleiras", "caes-passeio-coleiras", "Coleiras", "passeio", 3, 1),
  cat("roupas", "caes-roupas", "Roupas", "caes", 2, 2),
];
const item = (id: string, categoriaId: string): ItemVitrine => ({
  id, nome: id, marca: null, slug: id, img: "", categoriaId, preco: 10, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false,
});
const ITENS = [item("a", "peitorais"), item("b", "peitorais"), item("c", "coleiras"), item("d", "passeio")];

describe("montarArvore", () => {
  it("só nós com produto, contando a subárvore, na ordem do cadastro", () => {
    const arvore = montarArvore(CATS, ITENS);
    expect(arvore.map((n) => [n.slug, n.qtd])).toEqual([["caes", 4]]);
    const passeio = arvore[0].filhos[0];
    expect(passeio).toMatchObject({ slug: "caes-passeio", qtd: 4 });
    expect(passeio.filhos.map((n) => [n.slug, n.qtd])).toEqual([["caes-passeio-coleiras", 1], ["caes-passeio-peitorais", 2]]);
  });

  it("achatar, buscar por slug, ids da subárvore e caminho", () => {
    const arvore = montarArvore(CATS, ITENS);
    expect(achatar(arvore).map((n) => n.slug)).toEqual(["caes", "caes-passeio", "caes-passeio-coleiras", "caes-passeio-peitorais"]);
    expect(noPorSlug(arvore, "caes-roupas")).toBeNull();
    expect(idsDaSubarvore(noPorSlug(arvore, "caes-passeio")!).sort()).toEqual(["coleiras", "passeio", "peitorais"]);
    expect(caminhoAte(arvore, "caes-passeio-peitorais").map((n) => n.nome)).toEqual(["Cães", "Passeio", "Peitorais"]);
    expect(caminhoAte(arvore, "nao-existe")).toEqual([]);
  });
});

describe("resolverCaminho", () => {
  it("/{slug}/p é produto; /{slug} é categoria; o resto não existe", () => {
    expect(resolverCaminho(["peitoral-seda", "p"])).toEqual({ tipo: "produto", slug: "peitoral-seda" });
    expect(resolverCaminho(["caes-passeio"])).toEqual({ tipo: "categoria", slug: "caes-passeio" });
    expect(resolverCaminho(["a", "b"])).toEqual({ tipo: "nada" });
    expect(resolverCaminho(["a", "b", "p"])).toEqual({ tipo: "nada" });
    expect(resolverCaminho([])).toEqual({ tipo: "nada" });
    expect(resolverCaminho(["Peitoral Seda", "p"])).toEqual({ tipo: "nada" });
  });
});
