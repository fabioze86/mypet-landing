import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CatalogProduct } from "@mypet/core/catalog-utils";
import { CardProduto } from "./card-produto";

vi.mock("@mypet/core/components/cart-provider", () => ({ useCart: () => ({ addItem: vi.fn() }) }));

const base: CatalogProduct = {
  id: "p1", name: "Laço (20) Fuxico - 30 UN", sku: "L20", brand: null, img: "/x.webp",
  badge: null, category: null, salePrice: 36, priceLabel: null, stockQty: 10, slug: "laco-fuxico-30",
};

describe("CardProduto", () => {
  it("liga ao produto pelo slug e traz as duas linhas de preço", () => {
    render(<CardProduto produto={base} />);
    expect(screen.getByRole("link", { name: /Laço \(20\) Fuxico/ })).toHaveAttribute("href", "/produtos/laco-fuxico-30");
    expect(screen.getByText(/a peça no pacote de 30/)).toHaveClass("so-pet");
    expect(screen.getByRole("button", { name: "Compra rápida: Laço (20) Fuxico - 30 UN" })).toBeInTheDocument();
  });

  it("com variações, o botão vira link Escolher opções", () => {
    render(<CardProduto produto={{ ...base, hasVariants: true }} />);
    expect(screen.queryByRole("button", { name: /Compra rápida/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Escolher opções: Laço (20) Fuxico - 30 UN" })).toBeInTheDocument();
  });

  it("esgotado não tem botão e mostra o aviso", () => {
    render(<CardProduto produto={{ ...base, stockQty: 0 }} />);
    expect(screen.getByText("Esgotado")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("mostra o selo do produto", () => {
    render(<CardProduto produto={{ ...base, badge: { code: "promo", label: "-41%" } }} />);
    expect(screen.getByText("-41%")).toBeInTheDocument();
  });
});
