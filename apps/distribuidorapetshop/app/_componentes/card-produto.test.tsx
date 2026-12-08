import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CartProvider } from "@mypet/core/components/cart-provider";
import type { ItemVitrine } from "@/lib/vitrine";
import { CardProduto } from "./card-produto";

const item = (over: Partial<ItemVitrine> = {}): ItemVitrine => ({
  id: "11111111-1111-4111-8111-111111111111", nome: "Kit Peitoral Premium 12 unid.", marca: "Distribuidora", slug: "kit-peitoral-premium-12",
  img: "https://imagedelivery.net/x/k/public", categoriaId: "c1", preco: 299, precoDe: 399, descontoPct: 25, emEstoque: true, temVariacoes: false, ...over,
});
const renderizar = (i: ItemVitrine) => render(<CartProvider storageKey="teste_card"><CardProduto item={i} /></CartProvider>);

describe("CardProduto", () => {
  it("mostra selo, preço de/por com %, parcela e link para /{slug}/p", () => {
    renderizar(item());
    expect(screen.getByText("Oferta -25%")).toBeInTheDocument();
    expect(screen.getByText(/R\$\s399,00/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s299,00/)).toBeInTheDocument();
    expect(screen.getByText(/até 3x de R\$\s99,67 sem juros/)).toBeInTheDocument();
    for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("href", "/kit-peitoral-premium-12/p");
  });

  it("sem promoção não mostra selo nem preço riscado", () => {
    renderizar(item({ precoDe: null, descontoPct: null }));
    expect(screen.queryByText(/Oferta/)).toBeNull();
    expect(screen.queryByText(/399/)).toBeNull();
  });

  it("produto com variações mostra 'a partir de'", () => {
    renderizar(item({ temVariacoes: true, precoDe: null, descontoPct: null }));
    expect(screen.getByText("a partir de")).toBeInTheDocument();
  });

  it("sem estoque mostra Indisponível e não mostra parcela", () => {
    renderizar(item({ emEstoque: false }));
    expect(screen.getByText("Indisponível")).toBeInTheDocument();
    expect(screen.queryByText(/sem juros/)).toBeNull();
  });
});
