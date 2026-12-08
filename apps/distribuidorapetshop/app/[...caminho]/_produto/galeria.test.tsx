import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ClientConfigProvider } from "@mypet/core/theme";
import { clientConfig } from "@/client.config";
import type { ProdutoCompra } from "@/lib/produto";
import { Galeria } from "./galeria";

const nav = vi.hoisted(() => ({ busca: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(nav.busca),
}));

const produto: ProdutoCompra = {
  id: "p1", nome: "Coleira", marca: null, sku: "C1", barcode: null, img: "/a.jpg",
  salePrice: 10, priceLabel: "R$ 10,00", precoDe: null, descontoPct: null, stockQty: 5, variants: [],
};

function layout(desktop: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: desktop, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
}
const renderizar = () =>
  render(
    <ClientConfigProvider config={clientConfig}>
      <Galeria produto={produto} nome="Coleira" />
    </ClientConfigProvider>,
  );

beforeEach(() => { nav.busca = ""; });
afterEach(() => vi.unstubAllGlobals());

describe("Galeria: LCP", () => {
  it.each([[false], [true]])("desktop=%s: só uma imagem com fetchPriority high e a outra lazy", (desktop) => {
    layout(desktop);
    renderizar();
    const imgs = screen.getAllByAltText("Coleira") as HTMLImageElement[];
    expect(imgs).toHaveLength(2);
    const altas = imgs.filter((i) => i.getAttribute("fetchpriority") === "high");
    const lazy = imgs.filter((i) => i.getAttribute("loading") === "lazy");
    expect(altas).toHaveLength(1);
    expect(altas[0].getAttribute("loading")).toBe("eager");
    expect(lazy).toHaveLength(1);
    // A imagem de alta prioridade é a do layout visível (a do desktop fica dentro de div.hidden).
    expect(Boolean(altas[0].closest("div.hidden"))).toBe(desktop);
  });

  it("não usa preload/priority (sem link de preload no head)", () => {
    layout(false);
    renderizar();
    expect(document.head.querySelector('link[rel="preload"]')).toBeNull();
  });
});
