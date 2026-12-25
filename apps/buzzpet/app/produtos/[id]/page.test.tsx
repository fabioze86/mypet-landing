import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("404"); },
  permanentRedirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/produtos/kit",
}));
vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
// O cabeçalho busca o menu no servidor; aqui só interessa o miolo da página.
vi.mock("@/app/_componentes/cabecalho", () => ({ Cabecalho: () => null }));

const completo = {
  id: "p1", name: "GRAVATA 28  M - 15 UN", channelTitle: "Gravata 28 M (kit com 15)", channelSlug: "gravata-28-m", sku: "22836",
  brand: null, barcode: "789", description: "Desc", channelDescription: "Descrição do kit", img: "m.jpg", images: ["m.jpg", "g.jpg"],
  salePrice: 20.9, stockQty: 5, unidadesPorKit: 15, bullets: ["Tecido macio"], attributes: [], variants: [],
  category: { id: "c1", name: "Gravatas", slug: "gravatas" }, categoryId: "c1", badge: null, priceLabel: null,
  weight_kg: null, width_cm: null, height_cm: null, length_cm: null,
};
let produto: Record<string, unknown> = completo;

vi.mock("@mypet/core/catalog", () => ({
  getProductById: vi.fn(async () => produto),
  getProductIdBySlug: vi.fn(async () => "p1"),
  getRelatedProducts: vi.fn(async () => []),
}));

import { ProductDetail } from "./page";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { ClientConfigProvider } from "@mypet/core/theme";
import { clientConfig } from "@/client.config";

async function renderPagina() {
  const ui = await ProductDetail({ params: Promise.resolve({ id: "gravata-28-m" }) });
  render(<ClientConfigProvider config={clientConfig}><CartProvider>{ui}</CartProvider></ClientConfigProvider>);
}

describe("página de produto da BuzzPet", () => {
  it("produto completo: título do canal, preço, abas e destaques", async () => {
    produto = completo;
    await renderPagina();
    expect(screen.getByRole("heading", { level: 1, name: "Gravata 28 M (kit com 15)" })).toBeInTheDocument();
    expect(screen.getByText("Tecido macio")).toBeInTheDocument();
    expect(screen.getByText("Código: 22836")).toBeInTheDocument();
    expect(screen.getByText(/a unidade no Pix · kit com 15/)).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Descrição", "Especificações"]);
    // Breadcrumb + destaques.
    expect(screen.getAllByRole("list")).toHaveLength(2);
  });

  it("produto mínimo: sem destaques e sem abas", async () => {
    produto = { ...completo, bullets: [], description: null, channelDescription: null, sku: "", barcode: null, unidadesPorKit: null };
    await renderPagina();
    expect(screen.queryByRole("tab")).toBeNull();
    // Só sobra a lista do breadcrumb.
    expect(screen.getAllByRole("list")).toHaveLength(1);
  });
});
