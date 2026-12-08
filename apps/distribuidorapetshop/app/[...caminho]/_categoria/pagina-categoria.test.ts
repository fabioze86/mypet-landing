import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NoLoja } from "@/lib/categorias";
import { lerFiltros } from "@/lib/listagem";
import type { ItemVitrine } from "@/lib/vitrine";

const mocks = vi.hoisted(() => ({ arvore: [] as NoLoja[], itens: [] as ItemVitrine[] }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/categorias-server", () => ({ getArvoreLoja: async () => mocks.arvore }));
vi.mock("@/lib/vitrine-server", () => ({ getVitrine: async () => mocks.itens }));
vi.mock("@mypet/core/banners", () => ({ getBanners: async () => [] }));

import { metadataCategoria } from "./pagina-categoria";

const no: NoLoja = { id: "c1", slug: "peitorais", nome: "Peitorais", nivel: 1, paiId: null, qtd: 30, filhos: [] };
const item = (n: number): ItemVitrine => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, nome: `Peitoral ${n}`, marca: "Marca A", slug: `peitoral-${n}`, img: "/p.jpg",
  categoriaId: "c1", preco: 10 + n, precoDe: null, descontoPct: null, emEstoque: true, temVariacoes: false,
});

beforeEach(() => {
  mocks.arvore = [no];
  mocks.itens = Array.from({ length: 30 }, (_, i) => item(i + 1));
});

describe("metadataCategoria", () => {
  it("slug inexistente chama notFound", async () => {
    await expect(metadataCategoria("nao-existe", lerFiltros({}))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("canonical usa a página real quando ?page está acima do total", async () => {
    const meta = await metadataCategoria("peitorais", lerFiltros({ page: "99" }));
    expect(String(meta.alternates?.canonical)).toMatch(/\/peitorais\?page=2$/);
  });

  it("página 1 tem canonical sem parâmetro", async () => {
    const meta = await metadataCategoria("peitorais", lerFiltros({}));
    expect(String(meta.alternates?.canonical)).toMatch(/\/peitorais$/);
  });
});
