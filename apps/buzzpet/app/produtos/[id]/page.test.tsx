import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { formatBRL } from "@mypet/core/catalog-utils";
import { precosVarejo } from "@mypet/core/retail-pricing";
import { RETAIL } from "@/lib/empresa";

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

import { ProductDetail, Relacionados } from "./product-detail";
import { getRelatedProducts } from "@mypet/core/catalog";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { ClientConfigProvider } from "@mypet/core/theme";
import { clientConfig } from "@/client.config";

const comLoja = (ui: React.ReactNode) =>
  render(<ClientConfigProvider config={clientConfig}><CartProvider>{ui}</CartProvider></ClientConfigProvider>);

afterEach(cleanup);

async function renderPagina() {
  comLoja(await ProductDetail({ params: Promise.resolve({ id: "gravata-28-m" }) }));
}

const areia = {
  ...completo, name: "AREIA SANITÁRIA 4KG", channelTitle: null, unidadesPorKit: null, salePrice: 30,
  category: { id: "c2", name: "Banheiros e areias", slug: "gatos-banheiros-e-areias" }, categoryId: "c2",
};
const porKg = /o kg no Pix · pacote de 4 kg/;

const relacionado = (id: string, name: string) => ({ ...completo, id, name, channelSlug: id, hasVariants: false });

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

  it("JSON-LD presente e o preço publicado aparece na página, mesmo com parcelamento", async () => {
    produto = { ...completo, salePrice: 180 };
    const { container } = comLoja(await ProductDetail({ params: Promise.resolve({ id: "gravata-28-m" }) }));
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    const preco = Number(JSON.parse(script!.textContent!).offers.price);
    const visivel = container.cloneNode(true) as HTMLElement;
    visivel.querySelectorAll("script, style").forEach((n) => n.remove());
    const norm = (s: string) => s.replace(/\s+/g, " ");
    expect(norm(visivel.textContent!)).toContain(norm(formatBRL(preco)));
  });

  it("produto mínimo: sem destaques e sem abas", async () => {
    produto = { ...completo, bullets: [], description: null, channelDescription: null, sku: "", barcode: null, unidadesPorKit: null };
    await renderPagina();
    expect(screen.queryByRole("tab")).toBeNull();
    // Só sobra a lista do breadcrumb.
    expect(screen.getAllByRole("list")).toHaveLength(1);
  });

  it("areia: mostra o preço do quilo no Pix e o tamanho do pacote", async () => {
    produto = areia;
    await renderPagina();
    // 30 - 5% de Pix = 28,50; dividido por 4 kg = 7,125.
    const esperado = `${formatBRL(precosVarejo(30, RETAIL, null)!.pix / 4)} o kg no Pix · pacote de 4 kg`;
    expect(screen.getByText(porKg).textContent?.replace(/\s+/g, " ")).toBe(esperado.replace(/\s+/g, " "));
  });

  it("categoria por unidade ou areia com variações: sem linha de preço por kg", async () => {
    produto = completo;
    await renderPagina();
    expect(screen.queryByText(porKg)).toBeNull();
    cleanup();
    produto = {
      ...areia,
      variants: [{ id: "v1", name: "AREIA SANITÁRIA 4KG", sku: "1", barcode: null, img: "m.jpg", axis: [{ eixo: "Peso", valor: "4 kg" }], salePrice: 30, priceLabel: null, stockQty: 2 }],
    };
    await renderPagina();
    expect(screen.queryByText(porKg)).toBeNull();
  });

  it("relacionados: título e um item por produto", async () => {
    vi.mocked(getRelatedProducts).mockResolvedValueOnce([relacionado("r1", "Laço A"), relacionado("r2", "Laço B")] as never);
    comLoja(await Relacionados({ categoryId: "c1", productId: "p1" }));
    expect(screen.getByRole("heading", { name: "Combina com" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("relacionados com erro: registra no log, a página segue sem a prateleira", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getRelatedProducts).mockRejectedValueOnce(new Error("fora do ar"));
    comLoja(await Relacionados({ categoryId: "c1", productId: "p1" }));
    expect(screen.queryByText("Combina com")).toBeNull();
    expect(log).toHaveBeenCalledWith("[buzzpet] relacionados falharam:", "fora do ar");
    produto = completo;
    await renderPagina();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    log.mockRestore();
  });
});
