import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  permanentRedirect: vi.fn((url: string) => { throw new Error(`REDIRECT:${url}`); }),
  notFound: vi.fn(() => { throw new Error("NOT_FOUND"); }),
  getProdutoLoja: vi.fn(),
  getSlugDoProduto: vi.fn(),
}));
vi.mock("next/navigation", () => ({ permanentRedirect: mocks.permanentRedirect, notFound: mocks.notFound }));
vi.mock("@/lib/produto-server", () => ({ getProdutoLoja: mocks.getProdutoLoja, getSlugDoProduto: mocks.getSlugDoProduto }));
vi.mock("@/lib/categorias-server", () => ({ getArvoreLoja: vi.fn() }));
vi.mock("@/lib/vitrine-server", () => ({ getVitrine: vi.fn() }));

import { metadataProduto } from "./pagina-produto";

const base = { id: "v-1", name: "Coleira P", channelTitle: null, salePrice: 10, variants: [], img: "/a.jpg", description: "d" };

beforeEach(() => vi.clearAllMocks());

describe("metadataProduto", () => {
  it("slug de variação chama permanentRedirect para o pai com ?variante=", async () => {
    mocks.getProdutoLoja.mockResolvedValue({ ...base, productRole: "variant", parentProductId: "pai-1" });
    mocks.getSlugDoProduto.mockResolvedValue("coleira-pai");
    await expect(metadataProduto("coleira-p")).rejects.toThrow("REDIRECT:/coleira-pai/p?variante=v-1");
    expect(mocks.permanentRedirect).toHaveBeenCalledWith("/coleira-pai/p?variante=v-1");
  });

  it("produto simples não redireciona e publica o canonical do próprio slug", async () => {
    mocks.getProdutoLoja.mockResolvedValue({ ...base, productRole: "simple", parentProductId: null });
    const m = await metadataProduto("coleira");
    expect(mocks.permanentRedirect).not.toHaveBeenCalled();
    expect(String(m.alternates?.canonical)).toContain("/coleira/p");
  });
});
