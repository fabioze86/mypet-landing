import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ClientConfigProvider } from "@mypet/core/theme";
import { CartProvider } from "@mypet/core/components/cart-provider";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { clientConfig } from "@/client.config";
import type { ProdutoCompra } from "@/lib/produto";
import { BuyBox } from "./buy-box";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), busca: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.busca),
}));

const ID = "11111111-1111-4111-8111-111111111111";
const simples = (over: Partial<ProdutoCompra> = {}): ProdutoCompra => ({
  id: ID, nome: "Kit Peitoral Premium", marca: "Distribuidora", sku: "KPP12", barcode: null, img: "/k.jpg",
  salePrice: 96, priceLabel: "R$ 96,00", precoDe: 120, descontoPct: 20, stockQty: 10, variants: [], ...over,
});
const renderizar = (p: ProdutoCompra) =>
  render(
    <ClientConfigProvider config={clientConfig}>
      <CartProvider storageKey="teste_pdp">
        <BuyBox produto={p} online={false} />
      </CartProvider>
    </ClientConfigProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  nav.push.mockReset();
  nav.busca = "";
});

describe("BuyBox", () => {
  it("mostra marca, nome, selo, de/por e parcela", () => {
    renderizar(simples());
    expect(screen.getByRole("heading", { level: 1, name: "Kit Peitoral Premium" })).toBeInTheDocument();
    expect(screen.getByText("Oferta -20%")).toBeInTheDocument();
    expect(screen.getByText(/R\$\s120,00/)).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s96,00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/até 2x de R\$\s48,00 sem juros/)).toBeInTheDocument();
  });

  it("adiciona a quantidade escolhida com o preço promocional", () => {
    renderizar(simples());
    fireEvent.click(screen.getByRole("button", { name: "Aumentar quantidade" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar à cesta" }));
    const cesta = JSON.parse(localStorage.getItem("teste_pdp") ?? "{}");
    expect(cesta.items[0]).toMatchObject({ id: ID, qty: 2, unitPrice: 96, listPrice: 120 });
    expect(screen.getByRole("status")).toHaveTextContent("2 unidades adicionadas à cesta.");
  });

  it("Comprar agora adiciona e vai para a cesta", () => {
    renderizar(simples());
    fireEvent.click(screen.getByRole("button", { name: "Comprar agora" }));
    expect(nav.push).toHaveBeenCalledWith("/carrinho");
  });

  it("sem estoque troca a compra pela consulta no WhatsApp", () => {
    renderizar(simples({ stockQty: 0 }));
    expect(screen.queryByRole("button", { name: "Adicionar à cesta" })).toBeNull();
    expect(screen.getByRole("link", { name: "Consultar no WhatsApp" })).toHaveAttribute("href", expect.stringContaining("https://wa.me/"));
  });

  it("trocar a variação troca o preço", () => {
    renderizar(
      simples({
        salePrice: null, priceLabel: null, precoDe: null, descontoPct: null,
        variants: [
          { id: "22222222-2222-4222-8222-222222222222", name: "Peitoral P", sku: "PP", barcode: null, img: "/p.jpg", axis: [{ eixo: "Tamanho", valor: "P" }], salePrice: 30, priceLabel: "R$ 30,00", stockQty: 5, precoDe: null, descontoPct: null },
          { id: "33333333-3333-4333-8333-333333333333", name: "Peitoral G", sku: "PG", barcode: null, img: "/g.jpg", axis: [{ eixo: "Tamanho", valor: "G" }], salePrice: 40, priceLabel: "R$ 40,00", stockQty: 5, precoDe: null, descontoPct: null },
        ],
      }),
    );
    expect(screen.getAllByText(/R\$\s30,00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "G" }));
    expect(screen.getAllByText(/R\$\s40,00/).length).toBeGreaterThan(0);
  });

  it("barra fixa do mobile tem a classe de reserva e área segura; o CSS reserva o espaço no fim do body", () => {
    const { container } = renderizar(simples());
    const barra = container.querySelector(".barra-compra-mobile");
    expect(barra).not.toBeNull();
    expect(barra?.className).toContain("env(safe-area-inset-bottom)");
    const css = readFileSync(resolve(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toMatch(/body:has\(\.barra-compra-mobile\)\s*\{[^}]*padding-bottom:\s*calc\(5rem \+ env\(safe-area-inset-bottom\)\)/);
  });

  it("sem preço vendável não há barra fixa", () => {
    const { container } = renderizar(simples({ salePrice: null, priceLabel: null, precoDe: null, descontoPct: null }));
    expect(container.querySelector(".barra-compra-mobile")).toBeNull();
  });
});
